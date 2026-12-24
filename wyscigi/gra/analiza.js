// Analiza wyścigu dla trenera: gdzie łódka straciła, a gdzie zyskała czas. Same obliczenia, bez ekranu.
// W każdej chwili liczy, o ile sekund dobrego pływania łódka zbliżyła się do boi przy wietrze, który wtedy wiał.
// Kto w sekundę zrobił mniej niż sekundę takiego postępu, ten tracił. Dzięki temu halsowanie pod wiatr nie wygląda jak strata.
(function (root) {
  const { D, norm, clamp, SHEET_MIN, SHEET_RANGE } = Sim, KROK = .5, PROG = .12;

  // Najszybszy możliwy ruch w każdym kierunku względem wiatru (m/s), także zygzakiem. Policzony z fizyki gry.
  const bieguny = {};
  function biegun(W) {
    if (bieguny[W]) return bieguny[W];
    const v = [], rho = new Array(360).fill(0), pred = [];
    for (let a = 30; a <= 180; a += 5) {
      const b = Sim.create({ h: a * D, u: 1, autoSheet: true, windSpeed: W, air: { t: 0, gust: 1, shift: 0, wGoal: 0, plamy: 0 } });
      for (let i = 0; i < 1800; i++) { b.h = a * D; b.r = 0; Sim.step(b, 1 / 60); }
      const x = b.u * Math.sin(a * D) + b.v * Math.cos(a * D), y = b.u * Math.cos(a * D) - b.v * Math.sin(a * D); v.push([x, y], [-x, y]); pred.push([a, Math.max(.1, b.u)]);
    }
    for (let f = 0; f < 360; f++) {
      const ex = Math.sin(f * D), ey = Math.cos(f * D);
      for (let i = 0; i < v.length; i++) for (let j = i + 1; j < v.length; j++) {        // promień przez odcinek między dwoma kursami = zygzak
        const ax = v[i][0] * ey - v[i][1] * ex, bx = v[j][0] * ey - v[j][1] * ex; if (ax * bx > 0 || ax === bx) continue;
        const k = ax / (ax - bx), r = (v[i][0] + (v[j][0] - v[i][0]) * k) * ex + (v[i][1] + (v[j][1] - v[i][1]) * k) * ey; if (r > rho[f]) rho[f] = r;
      }
    }
    const predkosc = kat => { kat = Math.abs(kat) / D; const i = clamp(Math.floor((kat - 30) / 5), 0, pred.length - 2), k = clamp((kat - pred[i][0]) / 5, 0, 1); return pred[i][1] + (pred[i + 1][1] - pred[i][1]) * k; };
    const tempo = kat => { const a = (kat / D % 360 + 360) % 360, i = Math.floor(a); return Math.max(.1, rho[i % 360] + (rho[(i + 1) % 360] - rho[i % 360]) * (a - i)); };
    return bieguny[W] = { czas: (dx, dy, skad = 0) => Math.hypot(dx, dy) / tempo(Math.atan2(dx, dy) - skad), predkosc };
  }
  // ile sekund zostało do mety z tego miejsca, gdy celem jest boja nr „boja” (od zera)
  function licznik(marks, wiatr) {
    const b = biegun(Lacze.WIATRY[wiatr]), reszta = marks.map(() => 0);
    for (let i = marks.length - 2; i >= 0; i--) reszta[i] = reszta[i + 1] + b.czas(marks[i + 1][0] - marks[i][0], marks[i + 1][1] - marks[i][1]);
    return { reszta, zostalo: (x, y, boja) => { const i = clamp(boja, 0, marks.length - 1); return b.czas(marks[i][0] - x, marks[i][1] - y) + reszta[i]; } };
  }

  // Z rzadkich wiadomości [czas, ...pozycja] robi pozycję w dowolnej chwili, bez skoków.
  function gdzie(l, t, od = 0) {
    let i = od; while (i + 1 < l.length && l[i + 1][0] <= t) i++;
    const a = l[i], b = l[i + 1], p = Lacze.przewidz(a.slice(1), Math.max(0, t - a[0]));
    if (b && t > a[0]) { const q = Lacze.przewidz(a.slice(1), b[0] - a[0]), k = (t - a[0]) / Math.max(.01, b[0] - a[0]); p.x += (b[1] - q.x) * k; p.y += (b[2] - q.y) * k; p.h = norm(p.h + norm(b[3] - q.h) * k); }
    return { i, x: p.x, y: p.y, h: p.h, vx: a[4], vy: a[5], boom: a[7], hals: a[9], boja: a[10] };
  }

  const mediana = l => { l = [...l].sort((a, b) => a - b); const n = l.length; return n % 2 ? l[n >> 1] : (l[n / 2 - 1] + l[n / 2]) / 2; };

  const POWODY = {
    dziob: 'Dziób stał pod wiatr.', lopot: 'Żagiel łopotał. Pomoże wybranie szota.', ciasno: 'Żagiel był za ciasno. Pomoże poluzowanie szota.', kurs: 'Łódka płynęła okrężną drogą.',
    zwroty: 'Dużo zwrotów, każdy kosztuje prędkość.', boja: 'Długie opływanie boi.', wolno: 'Łódka płynęła wolniej niż mogła.',
    szkwal: 'Łódka złapała szkwał.', predko: 'Dobra prędkość.', droga: 'Dobra droga do boi.'
  };

  function policz(z) {
    const { marks } = z, b = biegun(Lacze.WIATRY[z.wiatr]), W = Lacze.WIATRY[z.wiatr], meta = Object.fromEntries(z.wyniki.map(([nr, ms]) => [nr, ms / 1000]));
    const lodki = {}; let koniec = 0;
    for (const nr in z.l) {
      const l = z.l[nr]; if (l.length < 3) continue;
      const T = meta[nr] ?? l[l.length - 1][0], s = []; koniec = Math.max(koniec, T); let i = 0, boja = 0;
      for (let t = 0; t <= T; t += KROK) { const p = gdzie(l, Math.max(t, l[0][0]), i); i = p.i; p.t = t; boja = p.boja = Math.max(boja, p.boja); s.push(p); }
      if (s.length > 4) lodki[nr] = { nr: +nr, s, T, meta: meta[nr] !== undefined, bot: z.kto[nr] == null };
    }
    // wiatr w każdej chwili odtworzony z ziarna, tak samo jak u graczy
    const air = Lacze.wiatr(z.ziarno, z.kreci, z.szkwaly), wiatr = []; for (let t = 0; t <= koniec; t += KROK) { air.doCzasu(t); wiatr.push([air.shift, air.gust]); }

    const lista = Object.values(lodki);
    for (const o of lista) {
      o.strefy = {}; let bylo = null;                          // strefa = rozpędzanie po starcie, okolica boi albo droga między bojami; łódki porównujemy w tej samej strefie
      o.s.forEach((p, i) => {
        const q = o.s[i + 1], m = marks[p.boja], n = marks[p.boja - 1], skad = wiatr[i][0];
        p.postep = q ? b.czas(m[0] - p.x, m[1] - p.y, skad) - b.czas(m[0] - q.x, m[1] - q.y, skad) : KROK;
        p.strefa = p.t < 8 ? 's0' : Math.hypot(p.x - m[0], p.y - m[1]) < 14 ? 'b' + p.boja : n && bylo === 'b' + (p.boja - 1) && Math.hypot(p.x - n[0], p.y - n[1]) < 14 ? bylo : 'd' + p.boja; bylo = p.strefa;
        const f = o.strefy[p.strefa] ||= { strata: 0, czas: 0 }; f.strata += KROK - p.postep; f.czas += KROK;
      });
      o.odc = marks.map((_, i) => { const q = o.s.find(p => p.boja > i); return i === marks.length - 1 ? (o.meta ? o.T : null) : q ? q.t : null; });      // kiedy zaliczyła każdą boję
    }
    const odcinek = (o, i) => o.odc[i] == null ? null : o.odc[i] - (i ? o.odc[i - 1] : 0), nr = f => +f.slice(1), przeplynal = (o, f) => o.strefy[f] && o.odc[nr(f)] != null;
    for (const o of lista) {
      const inne = lista.filter(q => q !== o), dzieci = inne.filter(q => !q.bot), grupa = dzieci.length >= 2 ? dzieci : inne.length >= 2 ? inne : [];
      o.wobec = grupa.length ? (grupa === dzieci ? 'grupa' : 'wszyscy') : 'siebie';
      const srednio = Object.values(o.strefy).reduce((a, f) => a + f.strata, 0) / (o.s.length * KROK);
      for (const f in o.strefy) { const g = grupa.filter(q => przeplynal(q, f)).map(q => q.strefy[f].strata), q = o.strefy[f]; q.zwykle = (!grupa.length ? srednio * q.czas : g.length > 1 ? mediana(g) : q.strata) / q.czas; }
      const d = o.s.map(p => 1 - p.postep / KROK - o.strefy[p.strefa].zwykle);      // sekundy straty na sekundę ponad to, co zwykle traci grupa
      o.roznica = d.map((_, i) => { let a = 0, n = 0; for (let k = -5; k <= 5; k++) if (i + k in d) { const w = 6 - Math.abs(k); a += d[i + k] * w; n += w; } return a / n; });
      o.odcinki = marks.map((_, i) => { const t = odcinek(o, i), g = grupa.map(q => odcinek(q, i)).filter(x => x != null); return { t, roznica: t != null && g.length >= 2 ? t - mediana(g) : null }; });
      o.miejsca = miejsca(o);
    }
    return { lodki, koniec };

    // chwile straty (albo zysku), które następują po sobie, to jedno miejsce
    function miejsca(o) {
      const grupy = [];
      o.roznica.forEach((d, i) => { if (Math.abs(d) < PROG) return; const g = grupy[grupy.length - 1]; if (g && i - g.do <= 6 && Math.sign(g.s) === Math.sign(d)) { g.s += d * KROK; g.do = i; } else grupy.push({ s: d * KROK, od: i, do: i }); });
      const duze = grupy.filter(g => Math.abs(g.s) >= 2.5).sort((a, c) => Math.abs(c.s) - Math.abs(a.s));
      return [...duze.filter(g => g.s > 0).slice(0, 3), ...duze.filter(g => g.s < 0).slice(0, 3)].sort((a, c) => a.od - c.od).map(g => { const t0 = o.s[g.od].t, t1 = o.s[g.do].t; return { s: g.s, t0, t1, powod: POWODY[powod(o, t0, t1, g.s)] }; });
    }
    function powod(o, t0, t1, strata) {
      const q = o.s.filter(p => p.t >= t0 && p.t <= t1), ile = { dziob: 0, lopot: 0, ciasno: 0, kurs: 0, boja: 0 }; let szkwal = 0, szybko = 0, zwroty = 0, strona = 0;
      for (const p of q) {
        const [shift, g] = wiatr[Math.round(p.t / KROK)] || wiatr[wiatr.length - 1], sz = z.szkwaly ? Sim.szkwal(z.ziarno, p.x, p.y, p.t) : 0, w = W * (z.szkwaly ? (1 + (g - 1) * .4) * (.93 + .47 * sz) : g), rel = norm(p.h - shift), a = Math.abs(rel);
        const sh = Math.sin(p.h), ch = Math.cos(p.h), u = p.vx * sh + p.vy * ch, v = p.vx * ch - p.vy * sh, wx = -w * Math.sin(shift), wy = -w * Math.cos(shift);
        const fa = Math.abs(Math.atan2(wx * ch - wy * sh - v, -(wx * sh + wy * ch - u))), idealny = SHEET_MIN + clamp((fa - 21 * D - SHEET_MIN) / SHEET_RANGE, 0, 1) * SHEET_RANGE, bom = Math.abs(p.boom), wzgl = u / b.predkosc(rel);
        szkwal += sz; szybko += clamp(wzgl, 0, 1.3);
        if (a < 75 * D) { if (strona && Math.sign(rel) !== strona) zwroty++; strona = Math.sign(rel); }
        const m = marks[p.boja], blisko = Math.hypot(p.x - m[0], p.y - m[1]) < 11, ruch = Math.hypot(p.vx, p.vy);
        if (a < 40 * D && u < .7) ile.dziob++;
        else if (a > 42 * D && fa - bom < 6 * D && u < 1.6) ile.lopot++;
        else if (idealny - bom > 20 * D && wzgl < .85) ile.ciasno++;
        else if (blisko) ile.boja++;
        else if (ruch > .6 && p.postep / KROK < .55 * wzgl) ile.kurs++;
      }
      const n = q.length || 1;
      if (strata < 0) return szkwal / n > .35 ? 'szkwal' : szybko / n > .85 ? 'predko' : 'droga';
      const [co, sek] = Object.entries(ile).sort((a, c) => c[1] - a[1])[0]; if (zwroty >= 3 && co !== 'lopot') return 'zwroty';
      return sek * KROK >= Math.max(1.5, Math.min(4, strata * .3)) ? co : 'wolno';
    }
  }
  root.Analiza = { policz, licznik, PROG };
})(typeof window === 'undefined' ? globalThis : window);
