// Wspólne części wyścigu online: połączenie z pokojem, miejsca na starcie, wspólny wiatr i przewidywanie ruchu łódek.
// Bez grafiki, używane przez gracza, trenera, łódki programu i testy.
(function (root) {
  const { D, norm } = Sim, WIATRY = [3.5, 5, 7];
  // Pseudonimy do wyboru: dziecko nie wpisuje niczego samo. Serwer zna tylko numer na liście, więc nowe dopisuj na końcu i zmień PSEUDONIMY w serwer.js.
  const PSEUDONIMY = ['Albatros', 'Bosman', 'Bóbr', 'Bryza', 'Czapla', 'Delfin', 'Fala', 'Foka', 'Grom', 'Kapitan', 'Kompas', 'Kormoran', 'Kotwica', 'Krab', 'Kraken', 'Latarnik', 'Mewa', 'Mors', 'Morświn', 'Neptun', 'Orka', 'Ośmiornica', 'Pelikan', 'Perła', 'Pingwin', 'Pirat', 'Płetwal', 'Rekin', 'Rybitwa', 'Sokół', 'Sternik', 'Syrena', 'Szkwał', 'Sztorm', 'Szczupak', 'Tajfun', 'Wicher', 'Wydra', 'Zefir', 'Żółw'];
  const poziom = id => Sim.levels.find(l => l.id === id);

  // Trasa ułożona przez trenera przychodzi z serwera i zastępuje pustą „Własną trasę” z listy.
  function ustawWlasna(w) {
    const l = poziom('wlasna'), [x, y] = w.boat, m = w.marks[0]; let h = Math.atan2(m[0] - x, m[1] - y) / D;
    if (Math.abs(h) < 50) h = h < 0 ? -50 : 50;               // nie zaczynaj dziobem pod wiatr
    l.boat = w.boat; l.marks = w.marks; l.start = [x, y, h];
  }

  // i-te miejsce na starcie: rzędy po 10 łódek w poprzek kursu
  function miejsce(id, i) {
    const [x, y, k] = poziom(id).start, h = k * D, bok = (i % 10 - 4.5) * 3.2, tyl = Math.floor(i / 10) * 5;
    return { x: x + Math.cos(h) * bok - Math.sin(h) * tyl, y: y - Math.sin(h) * bok - Math.cos(h) * tyl, h };
  }
  // wiatr i szkwały zależą tylko od ziarna i czasu wyścigu, więc u wszystkich są takie same
  function wiatr(ziarno, kreci, szkwaly) {
    let s = ziarno, krok = 0; const air = Sim.create({ wild: kreci, plamy: szkwaly ? ziarno : 0, rnd: () => (s = s * 16807 % 2147483647) / 2147483647 });
    air.doCzasu = sek => { const n = Math.floor(sek * 60); while (krok < n) { krok++; Sim.air(air, 1 / 60); } };
    return air;
  }

  // Pozycja w wiadomości: [x, y, kurs, vx, vy, obrót, bom, przechył, strona żagla, która boja]
  const z = (x, n) => +x.toFixed(n);
  const spakuj = (b, boja) => { const s = Math.sin(b.h), c = Math.cos(b.h); return [z(b.x, 2), z(b.y, 2), z(b.h, 3), z(b.u * s + b.v * c, 2), z(b.u * c - b.v * s, 2), z(b.r, 3), z(b.boom, 2), z(b.heel, 2), b.side, boja]; };
  function przewidz(p, dt) {
    dt = Math.min(dt, 3); const a = p[5] * 1.5 * (1 - Math.exp(-dt / 1.5)), s = Math.sin(a / 2), c = Math.cos(a / 2);
    return { x: p[0] + (p[3] * c + p[4] * s) * dt, y: p[1] + (p[4] * c - p[3] * s) * dt, h: p[2] + a };
  }
  // Wysyła pozycję tylko wtedy, gdy inni nie zgadną jej sami z poprzedniej. To oszczędza darmowy limit serwera.
  function nadajnik(wyslij) {
    let p = null, kiedy = 0;
    return (b, boja, teraz) => {
      const dt = (teraz - kiedy) / 1000;
      if (p) {
        if (dt < .25) return;
        const q = przewidz(p, dt), zle = Math.hypot(q.x - b.x, q.y - b.y) > .35 || Math.abs(norm(q.h - b.h)) > 8 * D || Math.abs(p[6] - b.boom) > .35 || p[8] !== b.side || p[9] !== boja;
        if (!zle && dt < 2.5) return;
      }
      p = spakuj(b, boja); kiedy = teraz; wyslij({ k: 'p', p });
    };
  }

  // Połączenie, które samo wraca po zerwaniu. on: { stan, p, jestes, blad, zerwane, koniec }
  function polacz(adres, kod, powitanie, on) {
    let ws, proba = 0, stop = false, puls, zegar;
    const t0 = { nr: 0, ms: 0 };                              // chwila startu według zegara tego urządzenia
    const lacz = () => {
      ws = new WebSocket(`${adres.replace(/^http/, 'ws')}/api/pokoj/${kod}`);
      ws.onopen = () => { const w = powitanie(); if (w) wyslij(w); clearInterval(puls); puls = setInterval(() => ws.readyState === 1 && ws.send('ping'), 40000); };
      ws.onmessage = e => {
        if (e.data === 'pong') return; const m = JSON.parse(e.data);
        if (m.k === 'stan') {
          proba = 0; if (m.wlasna) ustawWlasna(m.wlasna);
          if (m.faza === 'wyscig') { const ms = performance.now() + m.za; if (t0.nr !== m.nrStartu) { t0.nr = m.nrStartu; t0.ms = ms; } else t0.ms = Math.min(t0.ms, ms); }   // najszybsza wiadomość jest najdokładniejsza
        }
        if (m.k === 'zamknij') { stop = true; clearInterval(puls); ws.close(); on.koniec?.(m.kod); return; }
        on[m.k]?.(m);
      };
      ws.onclose = e => {
        clearInterval(puls); if (stop) return;
        if (e.code >= 4000) { stop = true; on.koniec?.(e.code); return; }
        on.zerwane?.(); zegar = setTimeout(lacz, Math.min(8000, 700 * 2 ** proba++) * (.7 + Math.random() * .6));
      };
    };
    const wyslij = m => { if (ws.readyState !== 1) return false; ws.send(JSON.stringify(m)); return true; };
    lacz();
    return { wyslij, czas: () => (performance.now() - t0.ms) / 1000, zamknij() { stop = true; clearTimeout(zegar); clearInterval(puls); ws.close(); } };
  }
  root.Lacze = { WIATRY, PSEUDONIMY, poziom, ustawWlasna, miejsce, wiatr, przewidz, nadajnik, polacz };
})(typeof window === 'undefined' ? globalThis : window);
