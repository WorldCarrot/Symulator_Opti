// Gra: menu, sterowanie, podpowiedzi, kamera i pętla.
{
  const { D, clamp, norm } = Sim, $ = id => document.getElementById(id), T = window.THREE;
  const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('opti-' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('opti-' + k, JSON.stringify(v)); } catch {} } };
  const winds = [['Słaby', 3.5], ['Średni', 5], ['Mocny', 7]];
  const compass = ['północny', 'północno-wschodni', 'wschodni', 'południowo-wschodni', 'południowy', 'południowo-zachodni', 'zachodni', 'północno-zachodni'];
  const compassShort = ['płn.', 'płn.-wsch.', 'wsch.', 'płd.-wsch.', 'płd.', 'płd.-zach.', 'zach.', 'płn.-zach.'];
  const par = { rumpel: 60, zagiel: 95, halsy: 170, regaty: 390 };     // czas na 3 gwiazdki przy średnim wietrze
  const stars = store.get('stars', {}), best = store.get('best', {});
  let wind = store.get('wind', 1), top = store.get('top', false);
  // co widać w czasie pływania; gracz wybiera to przed startem
  const parts = [['hint', 'Podpowiedzi', 'Mówią, co teraz zrobić'], ['dial', 'Tarcza wiatru', 'Wiatr, boja i prędkość'], ['task', 'Trasa i czas', 'Która boja i ile minęło'], ['tillerBox', 'Duży rumpel', 'Do sterowania palcem']];
  const show = Object.assign({ hint: true, dial: true, task: true, tillerBox: true }, store.get('show', {}));
  const ways = [['Równy', 'Wieje prawie cały czas z tej samej strony.'], ['Kręci', 'Często zmienia kierunek i siłę, jak na rzece. Patrz na czerwoną strzałkę!']];
  let wild = store.get('wild', false) === true;
  if (!winds[wind]) wind = 1;
  let nr = store.get('nr', 10); if (!Number.isInteger(nr) || nr < 1 || nr > 24) nr = 10;       // numer łódki na burcie i żaglu
  const recKey = () => lvl.id + wind + (wild ? 'k' : ''), WHEN = () => wild ? 'przy kręcącym wietrze' : 'przy tym wietrze';

  const starSvg = n => `<svg class="stars" viewBox="0 0 72 24" role="img" aria-label="Gwiazdki: ${n} z 3">${[0, 1, 2].map(i => `<path transform="translate(${i * 24},0)" d="M12 2l3 6.6 7.2.8-5.4 4.8 1.6 7.1L12 17.6l-6.4 3.7 1.6-7.1L1.8 9.4 9 8.6Z" fill="${i < n ? '#ff9d0a' : '#cfe0e3'}"/>`).join('')}</svg>`;
  function menu() {
    const next = Sim.levels.findIndex(l => l.marks.length && !l.own && !stars[l.id]);
    $('levels').innerHTML = Sim.levels.map((l, i) => `<button data-i="${i}" class="${i === next ? 'next' : ''}" ${ready ? '' : 'disabled'}><b>${l.name}</b><span>${l.about}</span>${l.marks.length && !l.own ? starSvg(stars[l.id] || 0) : ''}</button>`).join('');
  }
  // własna trasa: zapisana w przeglądarce, edytowana na zdjęciu akwenu z góry
  const own = Sim.levels.find(l => l.own);
  function useOwn(c) {
    if (!c || !Array.isArray(c.marks) || !c.marks.length || !Array.isArray(c.boat)) return;
    own.marks = c.marks; own.boat = c.boat; const [x, y] = c.boat, m = c.marks[0]; let h = Math.atan2(m[0] - x, m[1] - y) / D;
    if (Math.abs(h) < 50) h = h < 0 ? -50 : 50;               // nie zaczynaj dziobem pod wiatr
    own.start = [x, y, h];
  }
  // zdjęcie wycinka akwenu z góry (metry, y w dół), w w x h pikseli
  function aerial(x, y, w, h, pw, ph) {
    const o = new T.OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, 1, 400), fog = scene.fog, c = document.createElement('canvas');
    o.position.set(x + w / 2, 130, y + h / 2); o.up.set(0, 0, -1); o.lookAt(x + w / 2, 0, y + h / 2);
    const hide = [view, ...buoys, ...(net ? net.lodki : [])], was = hide.map(q => q.visible); hide.forEach(q => q.visible = false); world.still(true); scene.fog = null;
    gl.setPixelRatio(1); gl.setSize(pw, ph, false); gl.render(scene, o); c.width = pw; c.height = ph; c.getContext('2d').drawImage(cvs, 0, 0);
    hide.forEach((q, i) => q.visible = was[i]); world.still(false); scene.fog = fog; W0 = 0;
    return c;
  }
  let photo = null;
  function edit() {
    const B = Editor.BOX; photo = photo || aerial(B.x, B.y, B.w, B.h, 1470, 738).toDataURL('image/jpeg', .9);
    Editor.open(world, photo, own.marks.length ? { boat: own.boat, marks: own.marks } : null, c => {
      if (!c) return;
      if (JSON.stringify(c.marks) !== JSON.stringify(own.marks)) { for (const k in best) if (k.startsWith('wlasna')) delete best[k]; store.set('best', best); }
      useOwn(c); store.set('course', c); setup(Sim.levels.indexOf(own));
    });
  }
  let chosen = 0;
  function setup(i) {                                       // drugi krok menu: co ma być widoczne
    const on = i !== null; $('pick').hidden = on; $('setup').hidden = !on; $('lead').hidden = on; $('menu').scrollTop = 0;
    if (on) { chosen = i; $('sname').textContent = 'Trasa: ' + Sim.levels[i].name; $('bgo').focus({ preventScroll: true }); }
  }
  const radios = (box, name, list, cur, face, set) => {
    list.forEach((o, i) => { const l = document.createElement('label'); l.innerHTML = `<input type="radio" name="${name}" id="${name}${i}" aria-label="${o[0]}" ${i === cur ? 'checked' : ''}>${face(o)}`; l.firstChild.onchange = () => set(i); box.append(l); });
  };

  // ---------- stan ----------
  let ready = false, playing = false, paused = false, lvl = null, boat, marks = [], cur = 0, time = 0, t = 0, demo, scene, cam, gl, view, world, buoys = [];
  let net = null;                                           // wspólny wyścig (online.js); null = gra solo
  const freshDemo = () => { const b = Sim.create({ x: 10, y: -30, h: 1, autoSheet: true, windSpeed: 5 }); demo = Sim.levels[3].marks.map(([x, y]) => ({ x, y })); return b; };

  function setMarks(list) {
    buoys.forEach(b => scene.remove(b)); marks = list; cur = 0;
    buoys = list.map((m, i) => { const b = World.makeBuoy(i + 1, i === list.length - 1); b.position.set(m.x, 0, -m.y); scene.add(b); return b; });
    paintBuoys();
  }
  function paintBuoys() {
    // ta sama boja może wystąpić na trasie dwa razy: widać tylko najbliższe zadanie
    marks.forEach((m, i) => {
      const twin = marks.some((o, j) => j !== i && o.x === m.x && o.y === m.y && (i < cur ? true : j >= cur && j < i));
      buoys[i].visible = !twin; buoys[i].userData.set(i < cur ? 2 : i === cur && playing ? 1 : 0, 0);
    });
  }
  // Pełny ekran: przeglądarka pozwala go włączyć tylko po kliknięciu, więc włącza go Start i „Płyniemy dalej”.
  const root = document.documentElement, fullOk = () => !!(document.fullscreenEnabled || document.webkitFullscreenEnabled), isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  let wantFull = true;
  function full() {
    if (!wantFull || !fullOk() || isFull()) return;
    try { const p = root.requestFullscreen ? root.requestFullscreen({ navigationUI: 'hide' }) : root.webkitRequestFullscreen(); p?.catch?.(() => {}); } catch {}
  }
  function unfull() { try { const p = document.exitFullscreen ? document.exitFullscreen() : document.webkitExitFullscreen(); p?.catch?.(() => {}); } catch {} }
  const fullBtn = () => fullOk() ? [isFull() ? ['Wyłącz pełny ekran', () => { wantFull = false; unfull(); go(); }] : ['Włącz pełny ekran', () => { wantFull = true; go(); }]] : [];
  // klawisz Esc wyłącza pełny ekran, więc od razu robi też przerwę; na dotyku nie, bo tam łatwo o przypadkowy gest
  for (const n of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(n, () => { keys.clear(); if (!isFull() && wantFull && matchMedia('(pointer: fine)').matches && !net) pause(); });

  function start(i, saved, online) {
    if (!saved && !online) full();
    net = online || null;
    lvl = Sim.levels[i]; playing = true; paused = false; time = 0; quiet = 0; said = ''; tack = null; stuck = '';
    boat = Sim.create({ x: lvl.start[0], y: lvl.start[1], h: lvl.start[2] * D, u: 1, autoSheet: !!lvl.auto, windSpeed: winds[wind][1], sheet: .5, wild });
    if (net) Object.assign(boat, net.poczatek, { u: 0, windSpeed: winds[net.wiatr][1], wild: net.kreci, air: net.air, plamy: net.air.plamy });
    setMarks(lvl.marks.map(([x, y]) => ({ x, y })));
    if (saved) { Object.assign(boat, saved.boat, { hand: null }); cur = Math.min(saved.cur, Math.max(0, marks.length - 1)); time = saved.time; paintBuoys(); }
    world.resetWake(); Track.reset(); felt = 0; poznany = false; look = null; bx = null; held = 0; push = null;
    document.body.classList.remove('menu'); document.body.classList.toggle('auto', !!lvl.auto);
    $('hud').hidden = false; $('panel').hidden = true; $('hint').textContent = '';
    parts.forEach(([id]) => $(id).hidden = !show[id]); $('good').hidden = !show.hint; $('sheetBox').hidden = !!lvl.auto;
    $('tname').textContent = lvl.name;
    if (!saved && !net && (i === 0 || i === 1 || i === 2) && !stars[lvl.id]) brief(i);
  }
  function toMenu() { net = null; playing = false; paused = false; boat = freshDemo(); setMarks(demo); world.resetWake(); look = null; menu(); setup(null); document.body.classList.add('menu'); $('hud').hidden = true; $('panel').hidden = true; keys.clear(); }

  let back = null;
  function panel(title, body, btns) {
    paused = true; keys.clear(); boat.hand = null; $('ptitle').textContent = title; $('pbody').innerHTML = body; $('pbtns').innerHTML = ''; back = btns[0][1];
    $('panel').classList.toggle('wide', body.includes('class="trace"')); $('panel').scrollTop = 0;
    btns.forEach(([n, f]) => { const b = document.createElement('button'); b.textContent = n; b.onclick = f; $('pbtns').append(b); });
    $('panel').hidden = false; $('pbtns').firstChild.focus();
  }
  const trace = done => Track.picture(aerial, marks, boat.windDir + boat.shift, done);
  const go = () => { $('panel').hidden = true; paused = false; full(); };
  const mini = (til, turn) => `<svg viewBox="-60 -62 120 116"><g transform="rotate(${turn})"><path d="M-17-34Q0-42 17-34Q30 0 23 30H-23Q-30 0-17-34Z" fill="#fff" stroke="#12343f" stroke-width="3"/></g><g transform="rotate(${turn}) translate(0,30) rotate(${til})"><path d="M0 0V18" stroke="#c8401f" stroke-width="6"/><path d="M0 0V-28" stroke="#9a5f2a" stroke-width="6" stroke-linecap="round"/><circle cy="-28" r="7" fill="#ffc928" stroke="#12343f" stroke-width="2.5"/></g><path d="M${turn > 0 ? '8-50Q30-50 40-34' : '-8-50Q-30-50-40-34'}" fill="none" stroke="#e8402a" stroke-width="5"/><path d="M${turn > 0 ? '46-27L31-32L43-43Z' : '-46-27L-31-32L-43-43Z'}" fill="#e8402a"/></svg>`;
  function brief(i) {
    const B = [
      ['Rumpel działa na odwrót', `<div class="how"><div>${mini(-32, 14)}<p>Rumpel w lewo: dziób idzie w <b>prawo</b>.</p></div><div>${mini(32, -14)}<p>Rumpel w prawo: dziób idzie w <b>lewo</b>.</p></div></div><p>Złap żółtą gałkę i przesuń ją palcem albo myszką. Możesz też przeciągać po wodzie. Czerwona strzałka pokazuje, skąd wieje wiatr. Na klawiaturze użyj strzałek ← →. Stojąca łódka prawie nie skręca, więc najpierw nabierz prędkości.</p>`],
      ['Ustaw żagiel szotem', '<p>Szot to lina, która trzyma żagiel. <b>Luzuj</b>, gdy wiatr wieje z tyłu. <b>Wybierz</b>, gdy płyniesz bliżej wiatru.</p><p>Gdy żagiel łopocze, wybieraj szot, aż przestanie. Zielone pole pokazuje dobre ustawienie.</p><p>Przesuwaj żółty uchwyt po prawej, kręć kółkiem myszki albo użyj strzałek ↑ ↓.</p>'],
      ['Pod wiatr płynie się zygzakiem', '<p>Prosto pod wiatr żaglówka nie popłynie. Na tarczy to <b>czerwone pole</b>: trzymaj dziób tuż obok niego.</p><p>Żeby zrobić zwrot, nabierz prędkości i pchnij rumpel <b>w stronę żagla</b>. Dziób przejdzie przez linię wiatru, a żagiel przeskoczy na drugą burtę. Wtedy rumpel prosto.</p>']][i];
    panel(B[0], B[1], [['Płyniemy!', go]]);
  }
  const clock = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  function finish() {
    if (net) return net.meta(trace(true));
    if (lvl.own) {
      const key = recKey(), rec = !best[key] || time < best[key]; if (rec) { best[key] = Math.floor(time); store.set('best', best); }
      return panel('Brawo, trasa ukończona!', `<p>Twój czas: <b>${clock(time)}</b>. ${rec ? `To rekord twojej trasy ${WHEN()}.` : 'Rekord tej trasy: ' + clock(best[key]) + '.'}</p>${trace(true)}`, [['Jeszcze raz', () => start(Sim.levels.indexOf(lvl))], ['Zmień trasę', () => { toMenu(); edit(); }], ['Menu', toMenu]]);
    }
    const p = par[lvl.id] * 5 / winds[wind][1] * (wild ? 1.25 : 1), n = time <= p ? 3 : time <= p * 1.6 ? 2 : 1, key = recKey(), rec = !best[key] || time < best[key], i = Sim.levels.indexOf(lvl);
    stars[lvl.id] = Math.max(stars[lvl.id] || 0, n); if (rec) best[key] = Math.floor(time); store.set('stars', stars); store.set('best', best);
    panel('Brawo, trasa ukończona!', `${starSvg(n)}<p>Twój czas: <b>${clock(time)}</b>. ${rec ? `To twój rekord ${WHEN()}.` : `Rekord ${WHEN()}: ` + clock(best[key]) + '.'}${n < 3 ? ' Trzy gwiazdki są za czas do ' + clock(p) + '.' : ''}</p>${trace(true)}`,
      [[i < 3 ? 'Dalej: ' + Sim.levels[i + 1].name : 'Pływaj swobodnie', () => start(i + 1)], ['Jeszcze raz', () => start(i)], ['Menu', toMenu]]);
  }

  // ---------- sterowanie ----------
  const keys = new Set(); let grab = null, sgrab = null;
  const box = $('tillerBox'), sheet = $('sheet'), cvs = $('scene');
  const tillerAt = e => { const r = box.querySelector('svg').getBoundingClientRect(), k = r.width / 220, x = (e.clientX - r.left) / k - 110, y = 14 - ((e.clientY - r.top) / k - 128); return clamp(Math.atan2(x, Math.max(y, 45)), -Sim.TILLER_MAX, Sim.TILLER_MAX); };
  const hold = (el, down, move) => {
    el.addEventListener('pointerdown', e => { if (!playing || paused || grab || e.button) return; e.preventDefault(); el.focus?.({ preventScroll: true }); try { el.setPointerCapture(e.pointerId); } catch {} grab = { id: e.pointerId }; box.classList.add('held'); down(e); });
    el.addEventListener('pointermove', e => { if (grab?.id === e.pointerId && !paused) move(e); });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, e => { if (grab?.id === e.pointerId) { grab = null; boat.hand = null; box.classList.remove('held'); } });
  };
  hold(box, e => boat.hand = tillerAt(e), e => boat.hand = tillerAt(e));
  // przeciąganie w dowolnym miejscu wody też porusza rumplem
  hold(cvs, e => { grab.x = e.clientX; grab.a = boat.tiller; boat.hand = boat.tiller; }, e => boat.hand = clamp(grab.a + (e.clientX - grab.x) * .0075, -Sim.TILLER_MAX, Sim.TILLER_MAX));
  const sheetAt = e => { const r = sheet.getBoundingClientRect(); boat.sheet = clamp(1 - (e.clientY - r.top) / r.height, 0, 1); };
  sheet.addEventListener('pointerdown', e => { if (lvl?.auto || paused) return; e.preventDefault(); sheet.setPointerCapture(e.pointerId); sgrab = e.pointerId; sheetAt(e); });
  sheet.addEventListener('pointermove', e => { if (sgrab === e.pointerId) sheetAt(e); });
  for (const n of ['pointerup', 'pointercancel']) sheet.addEventListener(n, () => sgrab = null);
  addEventListener('wheel', e => { if (playing && !paused && !lvl.auto) { e.preventDefault(); boat.sheet = clamp(boat.sheet - Math.sign(e.deltaY) * .04, 0, 1); } }, { passive: false });
  const map = { ArrowLeft: 'L', KeyA: 'L', ArrowRight: 'R', KeyD: 'R', ArrowUp: 'U', KeyW: 'U', ArrowDown: 'S', KeyS: 'S' };
  addEventListener('keydown', e => {
    if (e.code === 'Escape' && playing) { if (!$('panel').hidden) back(); else pause(); return; }
    if (!playing || paused || !map[e.code] || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault(); keys.add(map[e.code]);
  });
  addEventListener('keyup', e => { if (map[e.code]) { keys.delete(map[e.code]); if (!grab && boat) boat.hand = null; } });
  // koniec pływania swobodnego: trasa z góry
  const review = () => panel('Tak płynęła twoja łódka', trace(false) || '<p>Łódka jeszcze nigdzie nie popłynęła.</p>', [['Płyniemy dalej', go], ['Od nowa', () => start(Sim.levels.indexOf(lvl))], ['Menu', toMenu]]);
  const pause = () => { if (net) { if (playing && !paused) net.przerwa(); return; } if (playing && !paused) panel('Przerwa', '<p>Łódka czeka na ciebie.</p>', [['Płyniemy dalej', go], ...(marks.length ? [] : [['Zakończ i pokaż trasę', review]]), ['Od nowa', () => start(Sim.levels.indexOf(lvl))], ['Menu', toMenu], ...fullBtn()]); };
  addEventListener('blur', () => keys.clear());
  document.addEventListener('visibilitychange', () => { if (document.hidden && !net) { pause(); } });
  function steer(dt) {
    if (!grab) {
      const k = (keys.has('R') ? 1 : 0) - (keys.has('L') ? 1 : 0);
      if (k) boat.hand = clamp((boat.hand ?? boat.tiller) + k * 1.5 * dt * (k * boat.tiller < 0 ? 2 : 1), -Sim.TILLER_MAX, Sim.TILLER_MAX);
      else boat.hand = null;
    }
    if (!lvl.auto) boat.sheet = clamp(boat.sheet + ((keys.has('U') ? 1 : 0) - (keys.has('S') ? 1 : 0)) * .55 * dt, 0, 1);
  }
  $('bpause').onclick = () => pause();

  // ---------- podpowiedzi ----------
  let said = '', quiet = 0, tack = null, stuck = '', flash = '', flashT = 0;
  const note = (s, sec) => { flash = s; flashT = sec; };
  function advice() {
    const wd = boat.windDir + boat.shift, rel = norm(wd - boat.h), a = Math.abs(rel) / D, m = marks[cur];
    const side = boat.side > 0 ? 'w prawo' : 'w lewo';
    if (tack && (t - tack.t > 9 || boat.u < .1)) tack = null;
    if (tack) {                                             // zwrot trwa: prowadź do końca, zanim padnie inna rada
      if (Math.sign(rel) === tack.s || a < 40) return `Zwrot! Trzymaj rumpel ${tack.side}, aż żagiel przeskoczy.`;
      tack = null;
    }
    if (a < 32 && boat.u < .25) {                           // kąt martwy: łódka się cofa, więc ster działa odwrotnie
      stuck = stuck || (rel > 0 ? 'w lewo' : 'w prawo');
      return `Dziób stoi pod wiatr. Trzymaj rumpel ${stuck} i poczekaj, łódka cofnie się i obróci.`;
    }
    stuck = '';
    const far = m && Math.abs(norm(Math.atan2(m.x - boat.x, m.y - boat.y) - wd)) > 40 * D && Math.abs(norm(Math.atan2(m.x - boat.x, m.y - boat.y) - boat.h)) > 35 * D;
    if (!lvl.auto && a > 38 && !(far && boat.u > .8)) {     // przy dużym błędzie kursu najpierw rumpel, potem szot
      if (boat.luff > .45) return 'Żagiel łopocze. Wybierz szot, aż przestanie.';
      if (boat.sheet < boat.ideal - .2) return 'Żagiel jest za ciasno. Poluzuj szot do zielonego pola.';
    }
    if (!m) return '';
    const brg = Math.atan2(m.x - boat.x, m.y - boat.y), off = norm(brg - wd), e = norm(brg - boat.h), d = Math.hypot(m.x - boat.x, m.y - boat.y);
    if (d < Sim.ROUND) return 'Opływaj boję, aż żółty łuk się zapełni.';
    const up = Math.abs(off) < 40 * D;
    // boja po drugiej stronie wiatru: potrzebny zwrot przez sztag
    if (e * rel > 0 && Math.abs(e) > Math.abs(rel) && (!up || Math.abs(e) > 72 * D) && a >= 40 && a < 120) {
      if (a > 65) return `Najpierw podpłyń bliżej wiatru: rumpel lekko ${side}.`;
      if (boat.u < 1) {
        if (a < 52) return `Za wolno na zwrot. Rumpel lekko ${rel > 0 ? 'w prawo' : 'w lewo'}, żeby nabrać prędkości.`;
        return !lvl.auto && boat.luff > .05 ? 'Wybierz szot, żeby nabrać prędkości przed zwrotem.' : 'Rumpel prosto. Nabierz prędkości przed zwrotem.';
      }
      tack = { s: Math.sign(rel), side, t }; return `Czas na zwrot! Pchnij rumpel ${side}, w stronę żagla.`;
    }
    if (up) {
      if (a < 40) return 'Za ostro do wiatru. Pchnij rumpel ' + (rel > 0 ? 'w prawo' : 'w lewo') + ', żeby odpaść.';
      if (a > 65) return `Boja leży pod wiatr. Rumpel lekko ${side}, aż dziób będzie przy czerwonym polu.`;
      return 'Dobrze! Płyń tak dalej, a potem zrób zwrot.';
    }
    if (Math.abs(e) > 22 * D) return e > 0 ? 'Boja jest po prawej. Rumpel w lewo.' : 'Boja jest po lewej. Rumpel w prawo.';
    return '';
  }
  // kręcący wiatr: powiedz, że się zmienił, zanim padnie rada, co zrobić
  let felt = 0, poznany = false;
  function turned() {
    if (!boat.wild || !show.hint) return; const d = norm(boat.wGoal - felt); if (Math.abs(d) < 12 * D) return; felt = boat.wGoal;
    if (flashT <= 0 && Math.abs(d) > 18 * D) note(lvl.auto ? 'Wiatr skręcił! Sprawdź czerwoną strzałkę.' : 'Wiatr skręcił! Popraw żagiel albo kurs.', 2.2);
  }
  function hint(dt) {
    turned(); if (boat.szkwal > .5 && !poznany && show.hint && flashT <= 0) { poznany = true; note('Szkwał! Ciemna plama na wodzie: tu wieje mocniej.', 3.5); }
    flashT -= dt; quiet -= dt;
    let s = flashT > 0 ? flash : show.hint ? advice() : '';
    if (s !== said && (quiet <= 0 || flashT > 0)) { $('hint').textContent = said = s; quiet = 1.3; }
  }

  // ---------- przyrządy ----------
  const pol = (r, a) => (r * Math.sin(a)).toFixed(1) + ' ' + (-r * Math.cos(a)).toFixed(1);
  $('nogo').setAttribute('d', `M0 0L${pol(50, -40 * D)}A50 50 0 0 1 ${pol(50, 40 * D)}Z`);
  // Czerwona strzałka wiatru: stoi z tej strony łódki, z której wieje, i pokazuje dokąd.
  let bx = null, by = 0, rear = 1;
  function blow(dt) {
    const W = innerWidth, H = innerHeight, tall = W < H, a = norm(boat.windDir + boat.shift - camH), d = Math.abs(a) / D;
    if (d < 170) rear = Math.sign(a) || 1;                   // z tyłu staje obok łódki, żeby jej nie zasłaniać
    const T5 = tall ? [[0, -.15], [.24, -.14], [.37, -.07], [.37, -.02], [.37, 0]] : H <= 520 ? [[0, -.34], [.22, -.26], [.27, -.12], [.25, .04], [.2, .1]] : [[0, -.29], [.25, -.27], [.34, -.02], [.25, .2], [.21, .28]];
    const i = Math.min(3, Math.floor(d / 45)), f = d / 45 - i, X = rear * (T5[i][0] + (T5[i + 1][0] - T5[i][0]) * f), Y = T5[i][1] + (T5[i + 1][1] - T5[i][1]) * f;
    const x = W * (.5 + X), y = H * (.55 + Y), k = bx === null ? 1 : 1 - Math.exp(-dt * 5);
    bx = bx === null ? x : bx + (x - bx) * k; by += (y - by) * k;
    $('blow').style.transform = `translate(${bx.toFixed(1)}px,${by.toFixed(1)}px)`; $('blow').classList.toggle('low', d > 110);
    const word = boat.plamy ? (boat.szkwal > .4 ? 'Szkwał!' : 'Wiatr') : !boat.wild ? 'Wiatr' : boat.gust > 1.2 ? 'Szkwał!' : boat.gust < .76 ? 'Słabnie' : 'Wiatr'; if ($('bword').textContent !== word) { $('bword').textContent = word; $('blow').classList.toggle('squall', word === 'Szkwał!'); }
    $('barrow').style.transform = `rotate(${(a / D + 90).toFixed(1)}deg)`;
  }
  let slowT = 0;
  function hud(dt) {
    const wd = boat.windDir + boat.shift, rot = (id, a) => $(id).setAttribute('transform', `rotate(${(a / D).toFixed(1)})`), dg = Math.round(boat.tiller / D);
    rot('world', wd - boat.h); rot('stick', boat.tiller);
    $('dboom').setAttribute('transform', `translate(0,-10) rotate(${(-boat.boom / D).toFixed(1)})`); $('dtill').setAttribute('transform', `translate(0,13) rotate(${dg})`);
    const kn = (1 - boat.sheet) * 100; $('knob').style.top = kn + '%'; $('rope').style.height = kn + '%'; $('good').style.top = clamp(100 - boat.ideal * 100, 13, 87) + '%';
    if ((slowT -= dt) > 0) return; slowT = .12;
    const m = marks[cur]; let s = '';
    if (m) { const d = Math.hypot(m.x - boat.x, m.y - boat.y), a = Math.atan2(m.x - boat.x, m.y - boat.y) - wd, r = clamp(d * .75, 14, 43), [x, y] = pol(r, a).split(' '); s = `<circle cx="${x}" cy="${y}" r="6.5" fill="#ff7a1a" stroke="#fff" stroke-width="2.5"/>`; }
    $('dots').innerHTML = s;
    $('wtext').textContent = 'Wiatr ' + (innerHeight <= 520 || innerWidth <= 560 ? compassShort : compass)[(Math.round(wd / (45 * D)) + 8) % 8]; $('speed').textContent = Math.max(0, boat.u * 3.6).toFixed(1).replace('.', ',') + ' km/h';
    const back = boat.u < -.08, slow = Math.abs(boat.u) < .35;
    const say = Math.abs(dg) < 4 ? 'Rumpel prosto' : `Rumpel w ${dg < 0 ? 'lewo' : 'prawo'}: ` + (slow && !back ? 'za wolno, żeby skręcić' : 'dziób w ' + ((dg < 0) !== back ? 'prawo' : 'lewo'));
    box.setAttribute('aria-valuenow', dg); box.setAttribute('aria-valuetext', say); sheet.setAttribute('aria-valuenow', Math.round(boat.sheet * 100));
    $('tgoal').textContent = marks.length ? `Boja ${Math.min(cur + 1, marks.length)} z ${marks.length}` : 'Pływaj, gdzie chcesz'; $('ttime').textContent = marks.length ? clock(time) : '';
  }

  // ---------- pętla ----------
  let look = null, camH = 0;
  function camera(dt) {
    const W = innerWidth, H = innerHeight, inMenu = !playing, k = look ? 1 - Math.exp(-dt * 2.6) : 1;
    camH = look ? camH + norm(boat.h - camH) * k : boat.h;
    const s = Math.sin(camH), c = Math.cos(camH), tall = W < H;
    let p, q;
    if (inMenu) { const a = camH + 2.35 + Math.sin(t * .07) * .5, r = tall ? 8.5 : 6.6; p = [boat.x + Math.sin(a) * r, 1.9, -boat.y - Math.cos(a) * r]; q = [boat.x, tall ? .2 : 1.35, -boat.y]; }
    else if (top) { p = [boat.x - s * 7, tall ? 25 : 20, -boat.y + c * 7]; q = [boat.x + s * 2.5, 0, -boat.y - c * 2.5]; }
    else { const r = tall ? 5.6 : 4.7; p = [boat.x - s * r, 2.75, -boat.y + c * r]; q = [boat.x + s * 3, tall ? 1.0 : 1.05, -boat.y - c * 3]; }
    cam.position.set(...p); look = look || q.slice(); cam.lookAt(...q);
    cam.fov = tall ? 66 : 54; cam.aspect = W / H;
    if (inMenu && W > 760) cam.setViewOffset(W, H, -Math.min(480, W) / 2, 0, W, H); else cam.clearViewOffset();
    cam.updateProjectionMatrix();
  }
  // Zderzenie z pomostem, nabrzeżem albo łodzią: łódka odbija się tym punktem, którym uderzyła, i obraca się od niego.
  const HIT = { pomost: 'Stuk! To pomost.', 'nabrzeże': 'Stuk! To nabrzeże.', 'łódź': 'Stuk! To zacumowana łódź.', barka: 'Stuk! To barka.', dalba: 'Stuk! To pal cumowniczy.' };
  let held = 0, push = null;
  function bounce(dt) {
    const R = .55, K2 = .5; let touched = null;
    for (const at of [.62, 0, -.62]) {                       // dziób, środek, rufa
      const s = Math.sin(boat.h), c = Math.cos(boat.h), hit = world.hit(boat.x + s * at, boat.y + c * at, R); if (!hit) continue;
      const { nx, ny } = hit; boat.x += nx * hit.d; boat.y += ny * hit.d;
      let vx = boat.u * s + boat.v * c, vy = boat.u * c - boat.v * s; const dx = s * at - nx * R, dy = c * at - ny * R;
      const px = vx + boat.r * dy, py = vy - boat.r * dx, vn = px * nx + py * ny; touched = touched || hit;
      if (vn >= 0) continue;
      const arm = dy * nx - dx * ny, j = -(1 + (vn < -.2 ? .4 : 0)) * vn / (1 + arm * arm / K2), vt = -px * ny + py * nx, f = clamp(-vt * .3, -.15 * j, .15 * j), jx = nx * j - ny * f, jy = ny * j + nx * f;
      vx += jx; vy += jy; boat.r = clamp(boat.r + (dy * jx - dx * jy) / K2, -1.8, 1.8); boat.u = vx * s + vy * c; boat.v = vx * c - vy * s;
      if (playing && vn < -.25) note(HIT[hit.kind], 2);
    }
    // gdy łódka utknie przy przeszkodzie, żeglarz odpycha się w stronę wolnej wody
    held = touched && Math.hypot(boat.u, boat.v) < .35 ? held + dt : Math.max(0, held - dt * .4);
    if (!push && held > 2) { push = { h: world.open(boat.x, boat.y, boat.windDir + boat.shift), t: 3.5 }; held = 0; if (playing) note('Odpychasz się od przeszkody.', 2.5); }
    if (push) { const e = norm(push.h - boat.h), s = Math.sin(boat.h), c = Math.cos(boat.h), k = 1 - Math.exp(-dt * 3), vx = Math.sin(push.h) * .7, vy = Math.cos(push.h) * .7;
      boat.h = norm(boat.h + clamp(e, -.9 * dt, .9 * dt)); boat.u += (vx * s + vy * c - boat.u) * k; boat.v += (vx * c - vy * s - boat.v) * k; boat.r *= 1 - k; if ((push.t -= dt) < 0) push = null; }
  }
  let W0 = 0, H0 = 0, acc = 0;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function advance(dt) {
    if (paused) return;
    t += dt; acc = Math.min(acc + dt, .25);
    while (acc >= 1 / 60) {
      acc -= 1 / 60;
      if (net) { time = net.czas(); if (time < 0) { time = 0; steer(1 / 60); acc = 0; break; } }
      if (playing) { steer(1 / 60); if (marks.length && !net) time += 1 / 60; } else Sim.pilot(boat, demo[cur]);
      Sim.step(boat, 1 / 60); if (playing) Track.add(boat, 1 / 60);
      const m = marks[cur];
      if (m) {
        const p = Sim.round(m, boat); if (playing) buoys[cur].userData.set(1, p);
        if (p >= 1) {
          m.acc = 0; m.last = null; cur++;
          if (!playing) cur %= demo.length;
          else if (cur >= marks.length) { paintBuoys(); hud(1); finish(); return; }
          else { paintBuoys(); note(`Boja ${cur} zaliczona! Teraz ${cur + 1 === marks.length ? 'ostatnia, z flagą w kratkę' : 'boja ' + (cur + 1)}.`, 2.6); }
        }
      }
      marks.forEach((o, i) => { if (!buoys[i].visible) return; const dx = boat.x - o.x, dy = boat.y - o.y, d = Math.hypot(dx, dy); if (d < 1.5 && d > 0) { boat.x += dx / d * (1.5 - d); boat.y += dy / d * (1.5 - d); boat.u *= .96; if (playing) note('Stuk! Omiń boję trochę szerzej.', 2); } });
      bounce(1 / 60);
      const stop = world.keep(boat.x, boat.y);
      if (stop) {                                            // brzeg, most albo pomost: hamuje i powoli odwraca dziób na wolną wodę
        boat.x = stop.x; boat.y = stop.y; const e = norm(stop.h - boat.h);
        if (Math.abs(e) > 70 * D) { boat.u *= .985; boat.h = norm(boat.h + Math.sign(e) * .5 / 60); }
        if (playing && flashT < -4) note(stop.text, 2);
      }
    }
  }
  function draw(dt) {
    const W = innerWidth, H = innerHeight; if (W !== W0 || H !== H0) { gl.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75)); gl.setSize(W0 = W, H0 = H, false); }
    view.userData.update(boat, t, dt, calm); camera(dt); world.update(boat, t, dt, cam.position); if (net) net.rysuj(t, dt, cam.position);
    buoys.forEach((b, i) => { b.userData.bob.position.y = Math.sin(t * 1.6 + i) * .06; b.userData.bob.rotation.z = Math.sin(t * 1.2 + i * 2) * .05; });
    if (playing) { hud(dt); blow(dt); if (!paused) hint(dt); }
    gl.render(scene, cam);
  }
  let last = 0;
  function loop(now) { const dt = Math.min(.1, (now - last) / 1000 || 0); last = now; advance(dt); draw(paused ? 0 : dt); requestAnimationFrame(loop); }

  function boot(saved) {
    useOwn(store.get('course', null)); menu();
    radios($('wind'), 'w', winds, wind, o => `<span>${o[0]}</span>`, i => store.set('wind', wind = i));
    for (let i = 1; i <= 24; i++) $('nr').add(new Option(i, i));
    const pick = n => { nr = (n + 23) % 24 + 1; $('nr').value = nr; store.set('nr', nr); if (view) view.userData.number(nr); };
    $('nr').value = nr; $('nr').onchange = e => pick(+e.target.value); $('nrdown').onclick = () => pick(nr - 1); $('nrup').onclick = () => pick(nr + 1);
    const about = () => $('wabout').textContent = ways[+wild][1]; about();
    radios($('way'), 'k', ways, +wild, o => `<span>${o[0]}</span>`, i => { store.set('wild', wild = i === 1); about(); });
    radios($('views'), 'v', [['Zza rufy'], ['Z góry']], top ? 1 : 0, o => `<span>${o[0]}</span>`, i => store.set('top', top = i === 1));
    parts.forEach(([id, n, d]) => { const l = document.createElement('label'); l.innerHTML = `<input type="checkbox" id="show-${id}" ${show[id] ? 'checked' : ''}><i></i><b>${n}</b><span>${d}</span>`; l.firstChild.onchange = e => { show[id] = e.target.checked; store.set('show', show); }; $('shows').append(l); });
    if (!T) { $('loading').textContent = 'Nie udało się pobrać grafiki 3D. Sprawdź internet i odśwież stronę.'; return; }
    try { gl = new T.WebGLRenderer({ canvas: cvs, antialias: true, powerPreference: 'high-performance' }); }
    catch { $('loading').textContent = 'Ta przeglądarka nie pokazuje grafiki 3D (WebGL). Spróbuj w Chrome albo Edge.'; return; }
    gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap;
    scene = new T.Scene(); cam = new T.PerspectiveCamera(54, 1, .3, 1000); world = World.makeWorld(scene); view = World.makeBoat(nr); scene.add(view);
    $('iphone').hidden = !(/iPhone/.test(navigator.userAgent) && !fullOk() && !navigator.standalone && window.top === window);
    ready = true; $('loading').hidden = true; toMenu();
    $('levels').onclick = e => { const b = e.target.closest('button'); if (b) Sim.levels[b.dataset.i].own ? edit() : setup(+b.dataset.i); };
    $('bgo').onclick = () => start(chosen); $('bback').onclick = () => setup(null);
    if (saved && Sim.levels[saved.i]) { start(saved.i, saved); pause(); }
    window.claude?.hot?.snapshot?.(() => playing ? { i: Sim.levels.indexOf(lvl), cur, time, boat: { ...boat } } : {});
    window.opti = { get boat() { return boat; }, get cur() { return cur; }, get marks() { return marks; }, advance, draw, start, toMenu, panel, go, full, note, aerial, scene, world, get paused() { return paused; }, set paused(v) { paused = v; }, number: n => view.userData.number(n) };
    dispatchEvent(new Event('opti-gotowe'));
    if (!window.optiTest) requestAnimationFrame(loop);
  }
  const init = d => (document.fonts?.load ? Promise.race([Promise.all([document.fonts.load('800 80px "Baloo 2"', '1'), document.fonts.load('600 80px Caveat', 'Szkoła Żeglarstwa')]), new Promise(r => setTimeout(r, 1500))]).catch(() => {}) : Promise.resolve()).then(() => boot(d && d.boat ? d : null));
  if (window.claude?.hot?.ready) window.claude.hot.ready(init); else init(window.claude?.hot?.data);
}
