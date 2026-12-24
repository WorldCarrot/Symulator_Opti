// Zapis wyścigów w przeglądarce trenera i ekran analizy. Serwer niczego nie przechowuje, a zapis ma tylko numery łódek i pseudonimy.
window.Zapisy = (function () {
  const $ = id => document.getElementById(id), ILE = 5, KLUCZ = 'trener-zapisy';
  const czasNa = s => { s = Math.round(s); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const imie = (z, nr) => z.kto[nr] == null ? 'Łódka ' + nr : `${nr} ${Lacze.PSEUDONIMY[z.kto[nr]]}`;
  let lista = [], biezacy = null, kiedy = 0; try { lista = JSON.parse(localStorage.getItem(KLUCZ)) || []; } catch {}
  function zapisz() { kiedy = performance.now(); for (let l = lista.slice(-ILE); l.length; l = l.slice(1)) try { localStorage.setItem(KLUCZ, JSON.stringify(l)); return; } catch {} }

  // ---------- nagrywanie ----------
  function stan(s, kod) {
    const id = kod + s.nrStartu;
    if (s.faza === 'wyscig') {
      if (biezacy?.id !== id) {
        biezacy = lista.find(z => z.id === id); const l = Lacze.poziom(s.trasa);
        if (!biezacy) { biezacy = { id, kiedy: Date.now(), trasa: l.name, start: l.start, marks: l.marks, wiatr: s.wiatr, kreci: s.kreci, szkwaly: s.szkwaly, ziarno: s.ziarno, miejsca: s.miejsca, kto: s.kto, wyniki: [], l: {} }; lista.push(biezacy); lista = lista.slice(-ILE); }
      }
      const nowe = s.wyniki.length !== biezacy.wyniki.length; biezacy.wyniki = s.wyniki;
      const wszyscy = s.wyniki.length >= Object.keys(s.miejsca).length; if (nowe && wszyscy || !nowe && biezacy.koniec !== wszyscy) { biezacy.koniec = wszyscy; if (wszyscy) { zapisz(); pokaz(biezacy.id); } }
    } else if (biezacy) { const z = biezacy; biezacy = null; const juz = z.koniec; z.koniec = true; zapisz(); if (!juz) pokaz(z.id); }
  }
  function pozycja(nr, p, t) { if (!biezacy || t < 0) return; (biezacy.l[nr] ||= []).push([+t.toFixed(2), ...p]); if (performance.now() - kiedy > 15000) zapisz(); }

  // ---------- ekran ----------
  let z = null, w = null, nr = null, teraz = null, gra = 0; const m = Mapa.mapa($('slad')), KOLOR = { strata: '#ff4b33', zysk: '#7dff7a', rowno: '#ffffff' };
  const gotowe = () => lista.filter(q => q.koniec && Object.values(q.l).some(l => l.length > 4));
  function pokaz(id) {
    const g = gotowe(); $('analiza').hidden = !g.length; if (!g.length) return;
    $('ktory').replaceChildren(...[...g].reverse().map(q => new Option(`${new Date(q.kiedy).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' })}, ${q.trasa}`, q.id))); $('ktory').parentElement.hidden = g.length < 2;
    z = g.find(q => q.id === id) || g[g.length - 1]; $('ktory').value = z.id; w = Analiza.policz(z); stop();
    const kol = Object.values(w.lodki).sort((a, b) => a.bot - b.bot || a.T - b.T || a.nr - b.nr);
    $('kto').replaceChildren(...kol.map(o => { const b = document.createElement('button'); b.textContent = imie(z, o.nr); b.dataset.nr = o.nr; b.onclick = () => wybierz(o.nr); return b; }));
    if (kol.length) wybierz(kol[0].nr);
  }
  function wybierz(n) {
    nr = n; const o = w.lodki[n], poz = z.wyniki.findIndex(q => q[0] === n) + 1; teraz = null; stop();
    $('kto').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.nr === n));
    $('atytul').textContent = imie(z, n) + (poz ? `: miejsce ${poz}, czas ${czasNa(o.T)}` : ': bez mety');
    $('awobec').textContent = { grupa: 'Porównanie z resztą dzieci w tym wyścigu.', wszyscy: 'Porównanie z pozostałymi łódkami, także tymi, którymi steruje program.', siebie: 'Do porównania z grupą trzeba co najmniej trzech łódek. Tu widać, gdzie łódka płynęła szybciej albo wolniej niż jej własne średnie tempo.' }[o.wobec];
    const wiersz = (...t) => { const r = document.createElement('tr'); t.forEach(x => { const d = document.createElement('td'); d.textContent = x; r.append(d); }); return r; };
    const roz = d => d == null ? '' : Math.abs(d) < 1 ? 'tak samo' : (d > 0 ? 'wolniej o ' : 'szybciej o ') + Math.round(Math.abs(d)) + ' s';
    $('odcinki').replaceChildren(...o.odcinki.map((q, i) => wiersz((i ? 'Boja ' + i : 'Start') + ' do boi ' + (i + 1), q.t == null ? 'nie dopłynęła' : czasNa(q.t), roz(q.roznica))));
    $('miejsca').replaceChildren(...o.miejsca.map((q, i) => { const li = document.createElement('li'), b = document.createElement('button'), t = document.createElement('b'); li.className = q.s > 0 ? 'strata' : 'zysk'; t.textContent = `${i + 1}. ${q.s > 0 ? 'Strata' : 'Zysk'} ${Math.round(Math.abs(q.s))} s`; b.append(t, ` ${q.powod}`); b.onclick = () => { stop(); ustaw((q.t0 + q.t1) / 2); }; li.append(b); return li; }));
    if (!o.miejsca.length) $('miejsca').textContent = 'Równe tempo na całej trasie, bez dużych strat i zysków.';
    $('czas').max = w.koniec; ustaw(o.T);
  }
  function ustaw(t) { teraz = Math.max(0, Math.min(w.koniec, t)); $('czas').value = teraz; $('ktora').textContent = czasNa(teraz); rysuj(); }
  function rysuj() {
    const o = w?.lodki[nr]; if (!o || $('analiza').hidden) return; const { c, P } = m, s = o.s;
    m.kadr([z.start, ...z.marks, ...s.map(p => [p.x, p.y])]); m.woda(z.szkwaly ? Sim.szkwaly(z.ziarno, teraz) : []); m.trasa(null, z.marks);
    const xy = s.map(p => P(p.x, p.y)); c.strokeStyle = '#12343f'; c.lineWidth = 14; c.beginPath(); xy.forEach(p => c.lineTo(...p)); c.stroke();
    c.lineWidth = 8;                                         // kolor: czy w tej chwili łódka traciła, czy zyskiwała
    for (let i = 1; i < xy.length; i++) { const d = o.roznica[i]; c.strokeStyle = d > Analiza.PROG ? KOLOR.strata : d < -Analiza.PROG ? KOLOR.zysk : KOLOR.rowno; c.beginPath(); c.moveTo(...xy[i - 1]); c.lineTo(...xy[i]); c.stroke(); }
    const [sx, sy] = xy[0]; m.kolo(sx, sy, 11, '#fff', '#12343f'); m.napis('Start', sx, sy + 34, 28);
    m.lodki(Object.values(w.lodki).filter(q => q.nr === nr || q.T > teraz).map(q => { const p = q.s[Math.min(q.s.length - 1, Math.round(teraz * 2))]; return { nr: q.nr, x: p.x, y: p.y, h: p.h }; }), nr);
    // podpis tam, gdzie nie zasłoni boi, śladu ani innego podpisu
    const zajete = [...z.marks.flatMap(([x, y]) => { const [a, b] = P(x, y); return [[a, b], [a, b - 40]]; }), [sx, sy + 34], ...xy.filter((_, i) => i % 4 === 0)];
    o.miejsca.forEach((q, i) => {
      const [x, y] = xy[Math.min(xy.length - 1, Math.round(q.t0 + q.t1))]; let naj = null;
      for (let k = 0; k < 24; k++) { const r = k < 12 ? 95 : 150, a = x + Math.cos(k * Math.PI / 6) * r, b = y + Math.sin(k * Math.PI / 6) * r * .8; if (a < 80 || a > c.canvas.width - 80 || b < 26 || b > c.canvas.height - 26) continue; const luz = Math.min(100, ...zajete.map(p => Math.hypot((p[0] - a) * .55, p[1] - b))) - r * .1; if (!naj || luz > naj.luz) naj = { luz, a, b }; }
      const { a, b } = naj || { a: x, b: y }; zajete.push([a - 45, b], [a, b], [a + 45, b]); c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.moveTo(x, y); c.lineTo(a, b); c.stroke(); m.napis(`${i + 1}. ${q.s > 0 ? '−' : '+'}${Math.round(Math.abs(q.s))} s`, a, b, 34, q.s > 0 ? '#ffb3a8' : KOLOR.zysk);
    });
  }
  function stop() { cancelAnimationFrame(gra); gra = 0; $('odtworz').textContent = 'Odtwórz'; }
  $('odtworz').onclick = () => {                             // osiem razy szybciej niż naprawdę
    if (gra) return stop(); $('odtworz').textContent = 'Zatrzymaj'; if (teraz >= w.koniec - 1 || teraz >= w.lodki[nr].T) teraz = 0; let bylo = performance.now();
    const krok = n => { const d = (n - bylo) / 1000 * 8; bylo = n; ustaw(teraz + d); if (teraz >= w.koniec) return stop(); gra = requestAnimationFrame(krok); }; gra = requestAnimationFrame(krok);
  };
  $('czas').oninput = () => { stop(); ustaw(+$('czas').value); };
  $('ktory').onchange = () => pokaz($('ktory').value);
  Mapa.gotowe(() => rysuj()); pokaz();
  return { stan, pozycja };
})();
