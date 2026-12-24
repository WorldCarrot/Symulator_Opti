// Łódki sterowane przez program, do prób bez grupy. Każda ma własne połączenie, tak jak prawdziwy gracz.
(function (root) {
  // Autopilot z gry plus ratunek: łódka, która utknęła dziobem pod wiatr, odpada, nabiera prędkości i próbuje jeszcze raz.
  function steruj(b, boja) {
    Sim.pilot(b, boja);
    const { D, norm } = Sim, wd = b.windDir + b.shift, rel = norm(b.h - wd);
    if (!b.ratunek) {
      b.utyka = Math.abs(rel) < 65 * D && b.u < .9 ? (b.utyka || 0) + 1 : 0;
      if (b.utyka > 240) { b.ratunek = Math.sign(rel) || 1; b.utyka = 0; }
    }
    if (b.ratunek) {
      const e = norm(wd + b.ratunek * 100 * D - b.h); if (Math.abs(e) < 20 * D && b.u > 1.5) { b.ratunek = 0; return; }
      b.hand = Math.max(-.8, Math.min(.8, -1.5 * e)) * (b.u < -.05 ? -1 : 1);            // przy cofaniu ster działa odwrotnie
    }
  }
  function bot(adres, kod, nr) {
    let stan = null, wyscig = null, zeton, jest = false; const licz = { wyslane: 0, odebrane: 0, meta: 0, przerwy: 0 };
    const lacze = Lacze.polacz(adres, kod, () => ({ k: 'wejdz', nr, zeton, bot: true }), {
      jestes(m) { zeton = m.zeton; jest = true; },
      stan(m) { stan = m; if (m.faza !== 'wyscig') wyscig = null; else if (wyscig?.nr !== m.nrStartu && m.miejsca[nr] !== undefined) ruszaj(m); },
      p() { licz.odebrane++; }, zerwane() { licz.przerwy++; }, koniec() { jest = false; koniec(); }
    });
    function ruszaj(m) {
      const l = Lacze.poziom(m.trasa), b = Sim.create({ ...Lacze.miejsce(m.trasa, m.miejsca[nr]), u: 0, autoSheet: true, windSpeed: Lacze.WIATRY[m.wiatr] * (.9 + Math.random() * .1), air: Lacze.wiatr(m.ziarno, m.kreci, m.szkwaly) });
      wyscig = { nr: m.nrStartu, b, marks: l.marks.map(([x, y]) => ({ x, y })), cur: 0, krok: 0, nadaj: Lacze.nadajnik(w => { if (lacze.wyslij(w)) licz.wyslane++; }) };
    }
    const zegar = setInterval(() => {
      const w = wyscig; if (!w) return; const t = lacze.czas(); if (t < 0) return;
      if (w.koniec) { if (t > w.zglos && !stan.wyniki.some(x => x[0] === nr)) { w.zglos = t + 3; lacze.wyslij({ k: 'meta', nrStartu: w.nr }); } return; }   // zgłoszenie mety mogło przepaść
      for (const n = Math.floor(t * 60); w.krok < n && !w.koniec; w.krok++) {
        w.b.air.doCzasu(w.krok / 60); steruj(w.b, w.marks[w.cur]); Sim.step(w.b, 1 / 60);
        if (Sim.round(w.marks[w.cur], w.b) >= 1 && ++w.cur >= w.marks.length) w.koniec = true;
      }
      if (w.koniec) { w.b.u = w.b.v = w.b.r = 0; w.cur--; w.zglos = t + 3; if (lacze.wyslij({ k: 'meta', nrStartu: w.nr })) licz.meta++; }
      w.nadaj(w.b, w.cur, performance.now());
    }, 100);
    function koniec() { clearInterval(zegar); lacze.zamknij(); }
    return { nr, licz, koniec, get jest() { return jest; }, get stan() { return stan; } };
  }
  root.Boty = { bot, steruj };
})(typeof window === 'undefined' ? globalThis : window);
