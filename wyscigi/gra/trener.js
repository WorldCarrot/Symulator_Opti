// Panel trenera: zakłada wyścig, widzi lobby, startuje i ogląda łódki na mapie.
{
  const $ = id => document.getElementById(id), BOX = { x: -290, y: -128, w: 490, h: 246 };       // ten sam wycinek akwenu co w editor.js
  const pamiec = { get: () => { try { return JSON.parse(localStorage.getItem('trener')); } catch { return null; } }, set: v => { try { v ? localStorage.setItem('trener', JSON.stringify(v)) : localStorage.removeItem('trener'); } catch {} } };
  const czasNa = ms => { const s = Math.floor(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const ILE_BOTOW = 20;
  let lacze = null, stan = null, pokoj = null, boty = [], lodki = new Map(), nrStartu = 0;

  const wybor = (id, opcje, zmien) => opcje.forEach(([nazwa, v]) => { const l = document.createElement('label'); l.innerHTML = `<input type="radio" name="${id}"><span>${nazwa}</span>`; l.firstChild.setAttribute('aria-label', nazwa); l.firstChild.dataset.v = v; l.firstChild.onchange = () => lacze.wyslij({ k: 'ust', ...zmien(v) }); $(id).append(l); });
  wybor('utrasa', ['regaty', 'halsy', 'zagiel', 'rumpel'].map(id => [Lacze.poziom(id).name, id]), trasa => ({ trasa }));
  wybor('uwiatr', [['Słaby', 0], ['Średni', 1], ['Mocny', 2]], wiatr => ({ wiatr }));
  wybor('ukreci', [['Równy', false], ['Kręci', true]], kreci => ({ kreci }));
  wybor('uzamkniete', [['Otwarte', false], ['Zamknięte', true]], zamkniete => ({ zamkniete }));
  const imie = ps => Lacze.PSEUDONIMY[ps] || 'program';
  const zaznacz = (id, v) => $(id).querySelectorAll('input').forEach(i => i.checked = i.dataset.v === String(v));

  function polacz(p) {
    pokoj = p; pamiec.set(p); $('info').textContent = 'Łączę…';
    lacze = Lacze.polacz(location.origin, p.kod, () => ({ k: 'trener', klucz: p.klucz }), {
      stan(m) { stan = m; $('info').textContent = ''; rysuj(); },
      p(m) { for (const [nr, ...q] of m.l) lodki.set(nr, { p: q, t: performance.now() }); },
      blad(m) { $('info').textContent = m.b === 'pusto' ? 'W lobby nie ma jeszcze żadnej łódki.' : 'Ten wyścig należy do innego trenera. Załóż nowy.'; },
      zerwane() { $('info').textContent = 'Połączenie zerwane. Łączę ponownie…'; },
      koniec() { bezPokoju('Ten wyścig wygasł. Załóż nowy.'); }
    });
  }
  function bezPokoju(info) { boty.forEach(b => b.koniec()); boty = []; lacze?.zamknij(); lacze = stan = null; pamiec.set(null); $('info').textContent = info; for (const id of ['zaproszenie', 'lobby', 'wyscig']) $(id).hidden = true; $('zaloz').hidden = false; }

  function rysuj() {
    const w = stan.faza === 'wyscig', tu = stan.gracze.filter(g => g.tu).length;
    $('zaloz').hidden = true; $('zaproszenie').hidden = false; $('lobby').hidden = w; $('wyscig').hidden = !w;
    $('tkod').textContent = pokoj.kod; $('tlink').textContent = link();
    zaznacz('utrasa', stan.trasa); zaznacz('uwiatr', stan.wiatr); zaznacz('ukreci', stan.kreci); zaznacz('uzamkniete', stan.zamkniete);
    $('ile').textContent = `W lobby: ${tu} z ${stan.max}`; $('bstart').disabled = !tu;
    boty = boty.filter(b => b.jest || !b.stan); $('bboty').textContent = boty.length ? 'Zabierz łódki programu' : 'Dodaj łódki programu'; $('bboty').disabled = !boty.length && stan.gracze.length >= stan.max;
    $('lista').replaceChildren(...stan.gracze.map(g => {
      const li = document.createElement('li'), n = document.createElement('span'), b = document.createElement('button'); li.className = g.tu ? '' : 'brak'; n.textContent = g.bot ? 'Łódka ' + g.nr : `${g.nr} ${imie(g.ps)}`;
      if (!g.tu || g.bot) { const s = document.createElement('small'); s.textContent = g.tu ? 'steruje program' : 'rozłączona'; n.append(s); }
      b.textContent = 'Usuń'; b.setAttribute('aria-label', 'Usuń łódkę ' + g.nr); b.onclick = () => lacze.wyslij({ k: 'usun', nr: g.nr }); li.append(n, b); return li;
    }));
    if (w) {
      if (nrStartu !== stan.nrStartu) { nrStartu = stan.nrStartu; lodki = new Map(Object.entries(stan.miejsca).map(([nr, i]) => { const m = Lacze.miejsce(stan.trasa, i); return [+nr, { p: [m.x, m.y, m.h, 0, 0, 0, 0, 0, 1, 0], t: performance.now() }]; })); }
      $('wyniki').replaceChildren(...stan.wyniki.map(([nr, ms]) => { const li = document.createElement('li'), b = document.createElement('b'), s = document.createElement('span'); b.textContent = `${nr} ${imie(stan.kto[nr])}`; s.textContent = czasNa(ms); li.append(b, ' ', s); return li; }));
      $('nawodzie').textContent = `Na wodzie: ${Object.keys(stan.miejsca).length - stan.wyniki.length}`;
    }
  }
  const link = () => new URL('./?w=' + pokoj.kod, location.href).href;

  // ---------- mapa ----------
  const cv = $('plansza'), c = cv.getContext('2d'), tlo = new Image(), S = cv.width / BOX.w, P = (x, y) => [(x - BOX.x) * S, (-y - BOX.y) * S]; tlo.src = 'mapa.jpg';
  function mapa() {
    requestAnimationFrame(mapa); if (stan?.faza !== 'wyscig') return;
    const t = lacze.czas(); $('zegar').textContent = t < 0 ? 'Start za ' + Math.ceil(-t) : czasNa(t * 1000);
    if (tlo.complete && tlo.naturalWidth) c.drawImage(tlo, 0, 0, cv.width, cv.height); else { c.fillStyle = '#0f8397'; c.fillRect(0, 0, cv.width, cv.height); }
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    const boje = {}; Lacze.poziom(stan.trasa).marks.forEach(([x, y], i) => (boje[x + ',' + y] ||= { x, y, n: [] }).n.push(i + 1));
    for (const b of Object.values(boje)) { const [x, y] = P(b.x, b.y); c.fillStyle = '#ff6a1a'; c.strokeStyle = '#fff'; c.lineWidth = 4; c.beginPath(); c.arc(x, y, 13, 0, 7); c.fill(); c.stroke(); c.font = '800 22px "Baloo 2",sans-serif'; c.lineWidth = 6; c.strokeStyle = '#12343f'; c.strokeText('Boja ' + b.n.join(' i '), x, y - 28); c.fillStyle = '#fff'; c.fillText('Boja ' + b.n.join(' i '), x, y - 28); }
    const naMecie = new Set(stan.wyniki.map(w => w[0]));
    for (const g of stan.gracze) {
      const l = lodki.get(g.nr); if (!l || !g.tu || naMecie.has(g.nr)) continue; const q = Lacze.przewidz(l.p, (performance.now() - l.t) / 1000), [x, y] = P(q.x, q.y);
      c.save(); c.translate(x, y); c.rotate(q.h); c.fillStyle = '#ffc928'; c.strokeStyle = '#12343f'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, -15); c.lineTo(9, 11); c.lineTo(-9, 11); c.closePath(); c.fill(); c.stroke(); c.restore();
      c.font = '800 20px "Baloo 2",sans-serif'; c.lineWidth = 5; c.strokeStyle = '#12343f'; c.strokeText(g.nr, x + 20, y); c.fillStyle = '#fff'; c.fillText(g.nr, x + 20, y);
    }
  }
  requestAnimationFrame(mapa);

  // ---------- przyciski ----------
  $('fzaloz').onsubmit = async e => {
    e.preventDefault(); $('bzaloz').disabled = true; $('info').textContent = 'Zakładam wyścig…';
    const BLAD = { haslo: 'To hasło jest niepoprawne.', 'za-duzo-prob': 'Za dużo pomyłek. Spróbuj ponownie za 15 minut.', 'brak-hasla': 'Hasło trenera nie jest jeszcze ustawione w Cloudflare. Tutorial pokazuje, jak to zrobić.' };
    try { const r = await fetch('/api/pokoj', { method: 'POST', body: JSON.stringify({ haslo: $('haslo').value }) }), o = await r.json(); if (r.ok) polacz(o); else $('info').textContent = BLAD[o.blad] || o.blad; } catch { $('info').textContent = 'Serwer wyścigu nie odpowiada. Spróbuj za chwilę.'; }
    $('bzaloz').disabled = false;
  };
  $('bkopia').onclick = async () => { try { await navigator.clipboard.writeText(link()); $('bkopia').textContent = 'Skopiowano'; } catch { $('bkopia').textContent = 'Zaznacz i skopiuj ręcznie'; } setTimeout(() => $('bkopia').textContent = 'Kopiuj link', 2500); };
  $('bstart').onclick = () => lacze.wyslij({ k: 'start' });
  $('bkoniec').onclick = () => lacze.wyslij({ k: 'koniec' });
  $('bnowy').onclick = () => bezPokoju('Poprzedni kod już nie jest używany. Załóż nowy wyścig.');
  $('bboty').onclick = () => {                              // zostaw jedno miejsce dla siebie
    if (boty.length) { boty.forEach(b => { b.koniec(); lacze.wyslij({ k: 'usun', nr: b.nr }); }); boty = []; return; }
    const zajete = new Set(stan.gracze.map(g => g.nr)); let ile = Math.min(ILE_BOTOW - 1, stan.max) - stan.gracze.length;
    for (let nr = 24; nr > 0 && ile > 0; nr--) if (!zajete.has(nr)) { boty.push(Boty.bot(location.origin, pokoj.kod, nr)); ile--; }
  };
  const p = pamiec.get(); if (p?.kod && p?.klucz) polacz(p);
}
