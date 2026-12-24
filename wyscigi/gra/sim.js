// Fizyka Optimista: bez grafiki, żeby dało się ją testować osobno.
// Układ: x = wschód, y = północ (metry). h = kurs w radianach, zgodnie z zegarem od północy.
// tiller > 0: koniec rumpla w PRAWO, więc dziób idzie w LEWO (gdy łódka płynie do przodu).
// boom   > 0: bom po prawej burcie.
(function (root) {
  const D = Math.PI / 180;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const norm = a => Math.atan2(Math.sin(a), Math.cos(a));
  const table = pts => x => {
    for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) {
      const [a, p] = pts[i - 1], [b, q] = pts[i];
      return p + (q - p) * (x - a) / (b - a);
    }
    return pts[pts.length - 1][1];
  };
  // siła nośna i opór żagla zależnie od kąta między wiatrem a żaglem (stopnie)
  const lift = table([[0, 0], [5, .12], [11, .75], [18, 1.35], [25, 1.4], [35, 1.1], [50, .85], [70, .45], [90, 0], [180, 0]]);
  const drag = table([[0, .1], [11, .13], [18, .2], [25, .32], [35, .6], [50, .9], [70, 1.15], [90, 1.3], [180, 1.3]]);

  const TILLER_MAX = 60 * D, SHEET_MIN = 6 * D, SHEET_RANGE = 82 * D;

  function create(o) {
    return Object.assign({
      x: 0, y: 0, h: Math.PI / 2, u: .6, v: 0, r: 0, heel: 0,
      tiller: 0, hand: null,          // hand: kąt, w którym gracz trzyma rumpel; null = puszczony
      sheet: .5, autoSheet: false,    // 0 = szot wybrany, 1 = całkiem luźny
      boom: 0, side: 1, luff: 0, attack: 0, ideal: .5,
      windDir: 0, windSpeed: 5, gust: 1, shift: 0, t: 0,
      wild: false, wNext: 5, gNext: 3, wGoal: 0, gGoal: 1, wNow: 0, gNow: 1, rnd: Math.random,  // wild: wiatr kręci
      plamy: 0, szkwal: 0             // plamy: ziarno szkwałów, 0 = bez szkwałów
    }, o);
  }

  // Wiatr osobno od łódki: we wspólnym wyścigu wszyscy liczą go z tego samego ziarna (b.air).
  function air(b, dt) {
    b.t += dt;
    if (b.wild) {                                             // wiatr kręci: co kilka sekund nowy kierunek, a osobno szkwały i cisze
      if ((b.wNext -= dt) <= 0) {
        b.wNext = 6 + b.rnd() * 11; const by = (14 + b.rnd() * 22) * D, way = Math.abs(b.wGoal) > 22 * D && b.rnd() < .8 ? -Math.sign(b.wGoal) : b.rnd() < .5 ? -1 : 1;
        b.wGoal = clamp(b.wGoal + way * by, -42 * D, 42 * D);
      }
      if ((b.gNext -= dt) <= 0) { const k = b.rnd(); b.gNext = 3.5 + b.rnd() * 7; b.gGoal = k < .3 ? 1.25 + b.rnd() * .2 : k < .55 ? .62 + b.rnd() * .15 : .88 + b.rnd() * .25; }
      b.wNow += (b.wGoal - b.wNow) * (1 - Math.exp(-dt / 1.7)); b.gNow += (b.gGoal - b.gNow) * (1 - Math.exp(-dt / 1.1));
      b.gust = b.gNow + .04 * Math.sin(b.t * 2.3); b.shift = b.wNow + (2.5 * Math.sin(b.t * .9) + 1.5 * Math.sin(b.t * 2.1 + 1)) * D;
    } else {
      b.gust = 1 + .1 * Math.sin(b.t * .31) + .06 * Math.sin(b.t * .83 + 1);
      b.shift = (3 * Math.sin(b.t * .11) + 2 * Math.sin(b.t * .27 + 2)) * D;
    }
  }

  // Szkwały: plamy mocniejszego wiatru, które wędrują z wiatrem po rzece. Zależą tylko od ziarna i czasu, więc u wszystkich są takie same.
  // Jedna plama to [x, y, promień, siła 0–1]; w poprzek wiatru jest szersza SZER razy.
  const ILE = 18, SZER = 1.35, smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const los = (a, b, c) => { let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 1, 0xc2b2ae35) ^ Math.imul(c + 1, 0x27d4eb2f); h = Math.imul(h ^ h >>> 15, 0x2c1b3c6d); h = Math.imul(h ^ h >>> 12, 0x297a2d39); return ((h ^ h >>> 15) >>> 0) / 4294967296; };
  let pamiec = { z: 0, t: -1, l: [] };
  function szkwaly(ziarno, t) {
    if (!ziarno) return []; if (pamiec.z === ziarno && pamiec.t === t) return pamiec.l;
    const l = [];
    for (let i = 0; i < ILE; i++) {
      const czas = 44 + i % 5 * 6, teraz = t + los(ziarno, i, 0) * czas, n = Math.floor(teraz / czas), wiek = teraz - n * czas, r = k => los(ziarno, i, n * 8 + k), v = 1.5 + r(1) * .9;
      l.push([-250 + r(2) * 430 + (r(3) - .5) * wiek * .5, -80 + r(4) * 190 + v * (czas / 2 - wiek), 12 + r(5) * 11, smooth(0, 7, wiek) * smooth(0, 7, czas - wiek)]);
    }
    pamiec = { z: ziarno, t, l }; return l;
  }
  // jak mocno wieje szkwał w tym miejscu: 0 = poza plamą, 1 = w środku
  function szkwal(ziarno, x, y, t) {
    let s = 0; for (const [a, b, r, moc] of szkwaly(ziarno, t)) { const d = Math.hypot((x - a) / SZER, y - b) / r; if (d < 1) s += moc * (1 - smooth(.55, 1, d)); }
    return Math.min(1, s);
  }

  function step(b, dt) {
    if (b.air) { b.t += dt; b.gust = b.air.gust; b.shift = b.air.shift; b.wGoal = b.air.wGoal; b.plamy = b.air.plamy; } else air(b, dt);
    if (b.plamy) {                                          // szkwały widać na wodzie, więc poza plamami wiatr zmienia się mniej
      b.szkwal = szkwal(b.plamy, b.x, b.y, b.air ? b.air.t : b.t); b.gust = (1 + (b.gust - 1) * .4) * (.93 + .47 * b.szkwal);
    }
    const W = b.windSpeed * b.gust, wd = b.windDir + b.shift;
    const sh = Math.sin(b.h), ch = Math.cos(b.h);
    const wx = -W * Math.sin(wd), wy = -W * Math.cos(wd);

    // rumpel: ręka nadaje kąt, puszczony ustawia się prosto dzięki opływającej wodzie
    const before = b.tiller;
    const want = b.hand === null ? b.tiller * Math.exp(-dt * 2.2 * Math.max(0, b.u)) : b.hand;
    b.tiller = clamp(b.tiller + clamp(want - b.tiller, -4 * dt, 4 * dt), -TILLER_MAX, TILLER_MAX);
    const tRate = (b.tiller - before) / dt;

    // wiatr pozorny w układzie łódki: af do przodu, ar w prawo
    const af = wx * sh + wy * ch - b.u, ar = wx * ch - wy * sh - b.v;
    const A = Math.hypot(af, ar) || 1e-6;
    const flag = Math.atan2(ar, -af), fa = Math.abs(flag);   // tak ustawiłby się żagiel puszczony luzem
    b.ideal = clamp((fa - 21 * D - SHEET_MIN) / SHEET_RANGE, 0, 1);
    if (b.autoSheet) b.sheet += clamp(b.ideal - b.sheet, -.9 * dt, .9 * dt);
    const lim = SHEET_MIN + b.sheet * SHEET_RANGE;

    // strona żagla; z wiatrem w plecy bom przechodzi dopiero po wyraźnym przekroczeniu linii wiatru
    const s = Math.sign(flag) || 1;
    if (s !== b.side && fa < 168 * D) b.side = s;
    const goal = s === b.side ? s * Math.min(fa, lim) : b.side * lim;
    b.boom += clamp(goal - b.boom, -3.2 * dt, 3.2 * dt);

    const at = s === b.side ? Math.max(0, fa - Math.abs(b.boom)) : Math.max(0, 2 * Math.PI - fa - Math.abs(b.boom));
    const deg = b.attack = at / D;
    b.luff = clamp(1 - (deg - 3) / 9, 0, 1);
    const q = .6 * 3.4 * A * A, ex = af / A, ey = ar / A;
    // nośna prostopadle do wiatru, w stronę zawietrznej żagla
    const nf = Math.sin(b.boom) * b.side, nr = Math.cos(b.boom) * b.side;
    const dot = nf * ex + nr * ey;
    let lf = nf - dot * ex, lr = nr - dot * ey;
    const ll = Math.hypot(lf, lr) || 1; lf /= ll; lr /= ll;
    const L = q * lift(deg), Dg = q * (drag(deg) + .26);
    const F = L * lf + Dg * ex, S = L * lr + Dg * ey;

    // woda: opór kadłuba, miecz i hamujący ster
    const st = Math.sin(b.tiller);
    const over = Math.max(0, Math.abs(b.u) - 2.1);
    const R = b.u * (2.5 + 5.2 * Math.abs(b.u) + 26 * over) + 9 * b.u * Math.abs(b.u) * st * st;
    const Rv = b.v * (25 + 95 * Math.abs(b.u) + 140 * Math.abs(b.v));
    b.u += (F - R) / 85 * dt + b.v * b.r * dt * .5;
    b.v += (S - Rv) / 120 * dt;

    // obrót: ster działa z prędkością wody; szybki ruch rumplem trochę „wiosłuje”
    const paddle = .2 * tRate, bite = Math.sin(Math.min(Math.abs(b.tiller) * 1.9, Math.PI * .6)) * Math.sign(b.tiller);
    let N = -.72 * (b.u * Math.abs(b.u) * bite + paddle * Math.abs(paddle));
    N -= .0022 * F * Math.sin(b.boom);                       // żagiel z boku lekko ostrzy łódkę
    const rel = norm(wd - b.h);
    if (Math.abs(rel) < 45 * D && b.u < .5)                  // w kącie martwym wiatr powoli spycha dziób
      N -= .16 * (Math.sign(rel) || 1) * (1 - Math.max(0, b.u) * 2);
    N -= b.r * (.6 + 1.2 * Math.abs(b.u));
    b.r += N * dt;
    b.h = norm(b.h + b.r * dt);

    b.heel += (clamp(S * .0046, -.42, .42) - b.heel) * Math.min(1, dt * 2.5);
    b.x += (b.u * Math.sin(b.h) + b.v * Math.cos(b.h)) * dt;
    b.y += (b.u * Math.cos(b.h) - b.v * Math.sin(b.h)) * dt;
    return b;
  }

  // Opłynięcie boi: w kole o promieniu ROUND trzeba okrążyć boję o NEED radianów.
  const ROUND = 10, NEED = 110 * D;
  function round(m, b) {
    const dx = b.x - m.x, dy = b.y - m.y, a = Math.atan2(dx, dy);
    if (Math.hypot(dx, dy) > ROUND) { m.last = null; m.acc = 0; return 0; }
    if (m.last != null) m.acc = (m.acc || 0) + norm(a - m.last);
    m.last = a;
    return Math.min(1, Math.abs(m.acc || 0) / NEED);
  }

  // Autopilot: pływa w tle menu i służy do testów tras.
  function pilot(b, m) {
    const d = Math.hypot(m.x - b.x, m.y - b.y);
    let brg = Math.atan2(m.x - b.x, m.y - b.y);
    if (d > 3) brg += Math.asin(Math.min(.9, 3 / d));        // celuj obok boi
    const wd = b.windDir + (b.wild ? b.shift : 0), off = norm(brg - wd), lim = 50 * D;
    if (Math.abs(off) < lim) {
      if (!b.tack) b.tack = Math.sign(norm(b.h - wd)) || 1;
      if (off * b.tack < -38 * D) b.tack = -b.tack;
      brg = wd + b.tack * lim;
    } else b.tack = 0;
    b.hand = clamp(-1.5 * norm(brg - b.h) + .7 * b.r, -.8, .8);
  }

  const levels = [
    { id: 'rumpel', name: 'Rumpel', about: 'Slalom między bojami. Żagiel ustawia się sam.', auto: true, start: [-38, 0, 90],
      marks: [[-16, 4], [4, -4], [24, 4], [44, -4]] },
    { id: 'zagiel', name: 'Żagiel', about: 'Teraz szot jest w twojej ręce.', start: [-30, 22, 90],
      marks: [[0, 22], [24, -22], [-26, -22]] },
    { id: 'halsy', name: 'Pod wiatr', about: 'Boja leży pod wiatr. Dopłyń zygzakiem.', start: [-26, -34, 50],
      marks: [[0, 26], [0, -34]] },
    { id: 'regaty', name: 'Regaty', about: 'Trójkąt z pomiarem czasu.', start: [10, -44, 50],
      marks: [[0, 38], [-42, 0], [0, -34], [0, 38], [0, -34]] },
    { id: 'wolne', name: 'Swobodnie', about: 'Cała przystań dla ciebie, bez zadań.', start: [-20, -20, 90], marks: [] },
    { id: 'wlasna', name: 'Własna trasa', about: 'Ustaw boje na mapie i popłyń po swojemu.', own: true, start: [-20, -20, 90], marks: [] }
  ];
  root.Sim = { create, step, szkwaly, szkwal, SZER, air, round, pilot, levels, norm, clamp, D, TILLER_MAX, SHEET_MIN, SHEET_RANGE, ROUND };
})(typeof window === 'undefined' ? globalThis : window);
