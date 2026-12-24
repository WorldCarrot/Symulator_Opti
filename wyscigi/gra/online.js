// Gracz we wspólnym wyścigu: kod, numer łódki, lobby, odliczanie, inne łódki i kolejność na mecie.
{
  const $ = id => document.getElementById(id), ekran = $('online'), KOD = /^[A-Z]{5}$/;
  const sesja = { get: () => { try { return JSON.parse(sessionStorage.getItem('wyscig')) || {}; } catch { return {}; } }, set: v => { try { sessionStorage.setItem('wyscig', JSON.stringify(v)); } catch {} } };
  const czasNa = ms => { const s = Math.floor(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const el = (tag, tekst, o) => Object.assign(document.createElement(tag), { textContent: tekst ?? '' }, o);
  let kod = '', nr = 0, wybrany = 0, lacze = null, stan = null, wyscig = null, uwaga = '', mapaMety = '';

  const pamiec = { get: () => { try { return JSON.parse(localStorage.getItem('moja-lodka')) || {}; } catch { return {}; } }, set: v => { try { localStorage.setItem('moja-lodka', JSON.stringify(v)); } catch {} } };   // ostatnio wybrana łódka i pseudonim
  const imie = ps => Lacze.PSEUDONIMY[ps] || 'program';

  // ---------- ekrany przed wyścigiem ----------
  function pokaz(...co) { ekran.replaceChildren(...co); if (uwaga) ekran.append(el('p', uwaga, { className: 'uwaga' })); }
  function ekranKodu() {
    const f = el('form'), pole = el('input', '', { id: 'kod', maxLength: 5, autocomplete: 'off', autocapitalize: 'characters', spellcheck: false });
    f.append(el('label', 'Wpisz kod od trenera', { htmlFor: 'kod' }), pole, el('button', 'Dalej', { className: 'glowny' }));
    f.onsubmit = e => { e.preventDefault(); const k = pole.value.trim().toUpperCase(); if (!KOD.test(k)) { uwaga = 'Kod ma 5 liter.'; return ekranKodu(); } uwaga = ''; history.replaceState(null, '', '?w=' + k); wejdz(k); };
    pokaz(el('p', 'Wspólny wyścig Optimistów.', { className: 'wstep' }), f, el('a', 'Jestem trenerem', { href: 'trener.html' }));
  }
  function ekranNumeru() {
    const siatka = el('div', '', { className: 'numery' }), zajete = new Set(stan.gracze.filter(g => g.tu && (!g.bot || stan.faza !== 'lobby')).map(g => g.nr)), znane = new Set(stan.gracze.map(g => g.nr));
    const pelno = stan.gracze.length >= stan.max;
    for (let i = 1; i <= 24; i++) { const b = el('button', i, { className: pamiec.get().nr === i ? 'moja' : '', disabled: zajete.has(i) || stan.zamkniete || stan.faza !== 'lobby' || !znane.has(i) && pelno }); b.setAttribute('aria-label', 'Łódka ' + i + (zajete.has(i) ? ', zajęta' : '')); b.onclick = () => { uwaga = ''; wybrany = i; ekranPseudonimu(); }; siatka.append(b); }
    pokaz(el('h2', 'Który numer ma twoja łódka?'), siatka, el('p', stan.zamkniete ? 'Trener zamknął wejście do wyścigu.' : stan.faza !== 'lobby' ? 'Wyścig już trwa. Poczekaj na następny.' : pelno ? 'W wyścigu jest już 20 łódek.' : zajete.size ? 'Szare numery są zajęte.' : ''));
  }
  function ekranPseudonimu() {
    const siatka = el('div', '', { className: 'pseudonimy' }), zajete = new Set(stan.gracze.filter(g => g.nr !== wybrany).map(g => g.ps)), moj = pamiec.get().ps, inny = el('button', 'Zmień numer');
    Lacze.PSEUDONIMY.forEach((n, i) => { const b = el('button', n, { disabled: zajete.has(i), className: i === moj ? 'moja' : '' }); b.onclick = () => { uwaga = ''; opti.full(); pamiec.set({ nr: wybrany, ps: i }); lacze.wyslij({ k: 'wejdz', nr: wybrany, ps: i }); }; siatka.append(b); });
    inny.onclick = () => { wybrany = 0; uwaga = ''; ekranNumeru(); };
    pokaz(el('h2', `Łódka ${wybrany}. Jak się nazywasz na wodzie?`), siatka, inny);
  }
  function ekranLobby() {
    const l = Lacze.poziom(stan.trasa), lista = el('ul', '', { className: 'gracze' });
    for (const g of stan.gracze) lista.append(el('li', g.bot ? g.nr : `${g.nr} ${imie(g.ps)}`, { className: (g.nr === nr ? 'ja ' : '') + (g.tu ? '' : 'brak'), title: g.nr === nr ? 'To ty' : g.tu ? '' : 'Rozłączona' }));
    const inny = el('button', 'Zmień numer'); inny.onclick = () => { lacze.wyslij({ k: 'wyjdz' }); nr = 0; sesja.set({}); ekranNumeru(); };
    const jade = stan.faza === 'wyscig';
    pokaz(el('h2', jade ? 'Ten wyścig już trwa' : 'Czekamy na start'), el('p', jade ? 'Popłyniesz w następnym.' : 'Wyścig zaczyna trener. Nie zamykaj tej strony.'), el('p', `Twoja łódka: ${nr}. Trasa: ${l.own ? 'ułożona przez trenera' : l.name}. Wiatr: ${['słaby', 'średni', 'mocny'][stan.wiatr]}${stan.kreci ? ', kręci' : ''}${stan.szkwaly ? ', ze szkwałami' : ''}.`), el('b', `Łódki w wyścigu: ${stan.gracze.length}`), lista, inny);
  }

  // ---------- połączenie ----------
  function wejdz(k) {
    kod = k; pokaz(el('p', 'Łączę z wyścigiem ' + k + '…'));
    const s = sesja.get(); if (s.kod === k && s.nr) nr = s.nr;
    lacze = Lacze.polacz(location.origin, k, () => { const q = sesja.get(); return q.kod === k && q.nr ? { k: 'wejdz', nr: q.nr, zeton: q.zeton } : null; }, {
      jestes(m) { nr = m.nr; wybrany = 0; sesja.set({ kod: k, nr, zeton: m.zeton }); opti.number(nr); },
      stan(m) { stan = m; $('polaczenie').hidden = true; odswiez(); },
      p(m) { if (wyscig) for (const [n, ...p] of m.l) wyscig.inne.get(n)?.userData.pozycja(p); },
      blad(m) { nr = 0; sesja.set({}); if (m.b !== 'zajety-ps') wybrany = 0; uwaga = { 'zajety-ps': 'Ten pseudonim właśnie wybrał ktoś inny. Wybierz drugi.', zamkniete: 'Trener zamknął wejście do wyścigu.', zajety: 'Ten numer właśnie zajął ktoś inny. Wybierz swój.', pelno: 'W wyścigu jest już 20 łódek.', trwa: 'Wyścig już trwa. Poczekaj na następny.' }[m.b] || 'Coś poszło nie tak. Spróbuj jeszcze raz.'; if (stan) odswiez(); },
      zerwane() { $('polaczenie').hidden = false; },
      koniec(powod) {
        if (wyscig) zejdz(); nr = wybrany = 0; if (powod !== 4001) sesja.set({}); $('polaczenie').hidden = true;
        uwaga = { 4001: 'Ta łódka jest otwarta w innym oknie.', 4003: 'Trener usunął tę łódkę z wyścigu.', 4004: 'Nie ma wyścigu z tym kodem. Zapytaj trenera o nowy.' }[powod] || 'Połączenie zostało zamknięte.'; ekranKodu();
      }
    });
  }
  function odswiez() {
    const plyne = stan.faza === 'wyscig' && nr && stan.miejsca[nr] !== undefined && stan.gracze.some(g => g.nr === nr);
    if (wyscig && (!plyne || wyscig.nrStartu !== stan.nrStartu)) zejdz();
    if (plyne) { if (!wyscig) ruszaj(); if (wyscig.naMecie) wyniki(); return; }
    if (nr) ekranLobby(); else if (wybrany && stan.faza === 'lobby' && !stan.zamkniete) ekranPseudonimu(); else { wybrany = 0; ekranNumeru(); }
  }

  // ---------- wyścig ----------
  const tuJest = n => stan.gracze.some(g => g.nr === n && g.tu);
  function ruszaj() {
    const s = stan, inne = new Map(), air = Lacze.wiatr(s.ziarno, s.kreci, s.szkwaly), nadaj = Lacze.nadajnik(lacze.wyslij); uwaga = ''; mapaMety = '';
    for (const n in s.miejsca) if (+n !== nr) { const l = Flota.lodka(+n, Lacze.miejsce(s.trasa, s.miejsca[n]), Lacze.PSEUDONIMY[s.kto[n]]); opti.scene.add(l); inne.set(+n, l); }
    const juz = s.wyniki.some(w => w[0] === nr);
    wyscig = {
      nrStartu: s.nrStartu, inne, naMecie: juz, wiatr: s.wiatr, kreci: s.kreci, air, poczatek: Lacze.miejsce(s.trasa, s.miejsca[nr]), get lodki() { return [...inne.values()]; },
      czas() { const t = lacze.czas(); if (t > 0) air.doCzasu(t); return t; },
      rysuj(t, dt, kamera) { inne.forEach((l, n) => { l.userData.rysuj(t, dt, kamera); l.visible = tuJest(n) && l.position.distanceTo(kamera) > 4; }); },   // łódka tuż przed kamerą zasłaniałaby cały widok
      meta(slad) { mapaMety = slad; wyscig.naMecie = true; opti.boat.u = opti.boat.v = opti.boat.r = 0; zglos(); wyniki(); },
      przerwa() { opti.panel('Wyścig trwa', '<p>Inne łódki płyną dalej. Chcesz wyjść z wyścigu?</p>', [['Płynę dalej', opti.go], ['Wychodzę', () => { lacze.wyslij({ k: 'wyjdz' }); nr = 0; sesja.set({}); zejdz(); ekranNumeru(); }]]); opti.paused = false; }
    };
    const zglos = () => { if (wyscig?.naMecie && !stan.wyniki.some(w => w[0] === nr)) lacze.wyslij({ k: 'meta', nrStartu: wyscig.nrStartu }); };
    opti.start(Sim.levels.indexOf(Lacze.poziom(s.trasa)), null, wyscig);
    wyscig.zegar = setInterval(() => {
      const t = lacze.czas(), o = $('odliczanie'); o.hidden = t > 1.2 || juz; if (!o.hidden) { const w = t >= 0 ? 'Start!' : String(Math.ceil(-t)); if (o.textContent !== w) o.textContent = w; }
      if (t > 0 && !juz) nadaj(opti.boat, Math.min(opti.cur, opti.marks.length - 1), performance.now());
      if (wyscig.naMecie && (wyscig.ile = (wyscig.ile || 0) + 1) % 30 === 0) zglos();                 // meta mogła przepaść przy zerwanym łączu
    }, 100);
    if (juz) wyniki();
  }
  function wyniki() {
    const poz = stan.wyniki.findIndex(w => w[0] === nr) + 1, plynie = Object.keys(stan.miejsca).length - stan.wyniki.length;
    const body = `${mapaMety}<ol class="wyniki">${stan.wyniki.map(([n, ms]) => `<li class="${n === nr ? 'ja' : ''}"><b>${n} ${imie(stan.kto[n])}</b> <span>${czasNa(ms)}</span></li>`).join('')}</ol><p>${plynie > 0 ? 'Jeszcze na wodzie: ' + plynie + '.' : 'Wszyscy są na mecie.'} Następny wyścig zacznie trener.</p>`;
    if (!$('panel').hidden && wyscig.panel) { $('ptitle').textContent = poz ? `Meta! Miejsce ${poz}` : 'Meta!'; const g = $('pbody').querySelector('.wyniki'); const t = document.createElement('div'); t.innerHTML = body; g.replaceWith(t.querySelector('.wyniki')); $('pbody').lastElementChild.replaceWith(t.lastElementChild); return; }
    wyscig.panel = true; opti.panel(poz ? `Meta! Miejsce ${poz}` : 'Meta!', body, [['Zobacz wyścig', () => { $('panel').hidden = true; wyscig.panel = false; }]]);
  }
  function zejdz() { clearInterval(wyscig.zegar); wyscig.inne.forEach(l => l.userData.usun()); wyscig = null; $('odliczanie').hidden = true; opti.toMenu(); }

  addEventListener('opti-gotowe', () => { const k = (new URLSearchParams(location.search).get('w') || '').toUpperCase(); if (KOD.test(k)) wejdz(k); else ekranKodu(); });
}
