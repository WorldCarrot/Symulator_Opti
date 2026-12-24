// Łodzie cumujące w porcie: jacht żaglowy, jacht motorowy i otwarta motorówka. Wymiary w metrach, dziób w stronę -z.
window.Fleet = (function () {
  const T = THREE, C = {};
  const rgb = h => C[h] || (C[h] = new T.Color(h));
  function Kit() {
    const p = [], c = [];
    const tri = (a, b, d, col) => { const k = rgb(col); p.push(...a, ...b, ...d); for (let i = 0; i < 3; i++) c.push(k.r, k.g, k.b); };
    const quad = (a, b, d, e, col) => { tri(a, b, d, col); tri(a, d, e, col); };
    const kit = {
      quad,
      // bryła o prostokątnej podstawie i mniejszym dachu: x0/x1 pół szerokości dołem i górą, [z przód, z tył] dołem i górą
      wedge(x0, x1, z0, z1, y0, y1, col, roof = col, f0 = 0, f1 = 1, grow = 0) {
        const L = (a, b, f) => a + (b - a) * f, at = f => ({ x: L(x0, x1, f) + grow, a: L(z0[0], z1[0], f) - grow, b: L(z0[1], z1[1], f) + grow, y: L(y0, y1, f) }), A = at(f0), B = at(f1);
        const lo = [[-A.x, A.y, A.a], [A.x, A.y, A.a], [A.x, A.y, A.b], [-A.x, A.y, A.b]], hi = [[-B.x, B.y, B.a], [B.x, B.y, B.a], [B.x, B.y, B.b], [-B.x, B.y, B.b]];
        for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad(lo[i], hi[i], hi[j], lo[j], col); } if (f1 === 1) quad(hi[0], hi[3], hi[2], hi[1], roof);
      },
      box(x, y, z, w, h, d, col) { const v = (i, j, k) => [x + i * w / 2, y + j * h / 2, z + k * d / 2];
        quad(v(-1, 1, -1), v(-1, 1, 1), v(1, 1, 1), v(1, 1, -1), col); quad(v(-1, -1, 1), v(1, -1, 1), v(1, 1, 1), v(-1, 1, 1), col); quad(v(1, -1, -1), v(-1, -1, -1), v(-1, 1, -1), v(1, 1, -1), col); quad(v(1, -1, 1), v(1, -1, -1), v(1, 1, -1), v(1, 1, 1), col); quad(v(-1, -1, -1), v(-1, -1, 1), v(-1, 1, 1), v(-1, 1, -1), col); },
      tube(a, b, r, col, n = 5) { const A = new T.Vector3(...a), d = new T.Vector3(...b).sub(A).normalize(), u = new T.Vector3(Math.abs(d.y) > .9 ? 1 : 0, Math.abs(d.y) > .9 ? 0 : 1, 0).cross(d).normalize(), w = d.clone().cross(u);
        const q = (o, i) => { const t = i / n * 2 * Math.PI, x = Math.cos(t) * r, y = Math.sin(t) * r; return [o[0] + u.x * x + w.x * y, o[1] + u.y * x + w.y * y, o[2] + u.z * x + w.z * y]; };
        for (let i = 0; i < n; i++) quad(q(a, i), q(a, i + 1), q(b, i + 1), q(b, i), col); },
      // kadłub: długość, pół szerokości, wysokość burty, wzniesienie dziobu; pasy koloru od dna do pokładu
      hull(len, beam, high, rise, bands, deck) {
        const N = 14, half = u => beam * (1 - Math.pow(Math.max(0, (u - .35) / .65), 2.3)) * (.86 + .14 * Math.min(1, u / .3)), top = u => high * (1 + rise * u * u), low = u => -.35 + (high * .9 + .35) * Math.pow(u, 7);
        const pt = (u, f, s) => [s * Math.max(.02, half(u)) * Math.pow(f, .42 + .25 * u), low(u) + (top(u) - low(u)) * f, len / 2 - u * len + (1 - f) * u * u * .9];
        for (let i = 0; i < N; i++) for (const s of [-1, 1]) { const u = i / N, v = (i + 1) / N; let f = .02;
          for (const [g, col] of bands) { const a = pt(u, f, s), b = pt(u, g, s), d = pt(v, g, s), e = pt(v, f, s); s > 0 ? quad(a, e, d, b, col) : quad(a, b, d, e, col); f = g; }
          const a = pt(u, 1, s), b = pt(v, 1, s); s > 0 ? quad([0, a[1], a[2]], a, b, [0, b[1], b[2]], deck) : quad([0, a[1], a[2]], [0, b[1], b[2]], b, a, deck);
          kit.tube([a[0], a[1], a[2]], [b[0], b[1], b[2]], .045, '#e9ecec', 4); }
        let f = .02; for (const [g, col] of bands) { quad(pt(0, f, -1), pt(0, f, 1), pt(0, g, 1), pt(0, g, -1), col); f = g; }
        kit.rim = (u, s, up = 0, inn = .1) => { const q = pt(u, 1, s); return [q[0] - s * inn, q[1] + up, q[2]]; };
      },
      rail(from, to, h, posts) { for (const s of [-1, 1]) { let last = null; for (let i = 0; i <= posts; i++) { const u = from + (to - from) * i / posts, a = kit.rim(u, s), b = kit.rim(u, s, h); kit.tube(a, b, .022, '#cfd6d9', 3); if (last) { kit.tube(last, b, .022, '#cfd6d9', 3); kit.tube([last[0], last[1] - h / 2, last[2]], [b[0], b[1] - h / 2, b[2]], .014, '#cfd6d9', 3); } last = b; } if (s > 0 && to > .97) kit.tube(kit.rim(to, -1, h), kit.rim(to, 1, h), .022, '#cfd6d9', 3); } },
      fenders(us, col) { for (const u of us) for (const s of [-1, 1]) { const q = kit.rim(u, s, 0, -.12); kit.tube([q[0], q[1] - .75, q[2]], [q[0], q[1] - .15, q[2]], .12, col, 6); } },
      done() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); return g; }
    };
    return kit;
  }
  const GLASS = '#1f2f38', WHITE = '#f8f9f7', TEAK = '#b98a56', STEEL = '#cfd6d9';
  function yacht(hull, stripe, cover) {                          // jacht żaglowy, 9 m
    const k = Kit(); k.hull(9, 1.5, 1.15, .22, [[.3, '#7a2320'], [.4, stripe], [.86, hull], [.93, stripe], [1, hull]], '#eceee9');
    k.wedge(.98, .78, [-2.5, 1.2], [-1.9, 1.1], 1.15, 1.78, WHITE, '#f1f2ee'); k.wedge(.98, .78, [-2.5, 1.2], [-1.9, 1.1], 1.15, 1.78, GLASS, GLASS, .35, .78, .012);
    k.box(0, 1.2, 2.55, 1.7, .06, 2.4, TEAK); for (const s of [-1, 1]) k.box(s * 1, 1.35, 2.5, .3, .35, 2.5, WHITE); k.tube([0, 1.2, 3.3], [0, 2, 3.2], .05, STEEL); k.tube([-.42, 1.95, 3.2], [.42, 1.95, 3.2], .035, GLASS);
    k.tube([0, 1.2, -.7], [0, 12, -.7], .075, STEEL, 6); k.tube([0, 2.45, -.6], [0, 2.4, 3.1], .06, STEEL); k.tube([0, 2.62, -.55], [0, 2.52, 2.9], .17, cover, 6);
    const bow = k.rim(.985, 1, 0, 0), top = [0, 11.8, -.7]; k.tube([0, bow[1], bow[2]], [0, 10.8, -.75], .075, cover, 5); k.tube([0, 1.2, 4.4], top, .014, '#7f8b90', 3);
    for (const s of [-1, 1]) { k.tube(k.rim(.55, s), [s * .7, 6.6, -.7], .014, '#7f8b90', 3); k.tube([s * .7, 6.6, -.7], top, .014, '#7f8b90', 3); } k.tube([-.7, 6.6, -.7], [.7, 6.6, -.7], .035, STEEL, 4);
    k.rail(.03, .985, .6, 9); k.fenders([.3, .52, .7], '#f4f4f0'); return k.done();
  }
  function cruiser(hull, stripe) {                               // jacht motorowy z kabiną, 9,4 m
    const k = Kit(); k.hull(9.4, 1.6, 1.45, .28, [[.28, '#1d2b33'], [.36, stripe], [.78, hull], [.88, stripe], [1, hull]], '#eef0ec');
    k.wedge(1.15, .8, [-3.3, -1.2], [-2.5, -1.2], 1.6, 2.05, WHITE);
    k.wedge(1.28, 1.02, [-1.9, 1.7], [-.8, 1.5], 1.45, 2.95, WHITE); k.wedge(1.28, 1.02, [-1.9, 1.7], [-.8, 1.5], 1.45, 2.95, GLASS, GLASS, .38, .88, .015);
    for (const z of [-.35, .6]) for (const s of [-1, 1]) k.box(s * 1.12, 2.35, z, .1, .8, .09, WHITE);
    k.box(0, 3.02, .55, 2.3, .1, 3.3, WHITE); k.tube([-.9, 3.05, 1.2], [-.7, 3.75, 1.5], .04, STEEL); k.tube([.9, 3.05, 1.2], [.7, 3.75, 1.5], .04, STEEL); k.tube([-.7, 3.75, 1.5], [.7, 3.75, 1.5], .04, STEEL); k.tube([0, 3.75, 1.5], [0, 4.7, 1.6], .02, STEEL, 3); k.box(.35, 3.86, 1.5, .5, .16, .28, WHITE);
    k.box(0, 1.5, 3.05, 2.3, .06, 2.3, TEAK); k.box(0, 1.8, 4.05, 2.1, .55, .4, '#e7e2d6'); for (const s of [-1, 1]) k.box(s * 1.2, 1.72, 3, .16, .5, 2.4, hull); k.box(0, .45, 4.95, 2.5, .1, .7, TEAK);
    k.rail(.48, .985, .65, 6); k.fenders([.2, .42, .62], '#24476f'); return k.done();
  }
  function runabout(hull, tarp) {                                // otwarta motorówka pod plandeką, 7 m
    const k = Kit(); k.hull(7, 1.25, 1, .25, [[.3, '#26343b'], [.72, hull], [.84, '#c9ced0'], [1, hull]], '#f0f1ed');
    k.wedge(1.06, .55, [-1.2, 2.8], [-.4, 2.2], 1.02, 1.72, tarp); k.wedge(.95, .7, [-1.45, -1.1], [-.95, -.8], 1.05, 1.62, GLASS); k.tube([0, 1.6, 2.6], [0, 1.6, -.6], .03, tarp);
    k.box(0, 1.35, 3.85, .5, .75, .6, '#20282c'); k.box(0, .45, 3.9, .18, 1.4, .3, '#3b464b'); k.box(0, 1.66, 3.85, .52, .1, .62, '#c8102e');
    k.rail(.62, .985, .4, 3); k.fenders([.3, .6], '#f4f4f0'); return k.done();
  }
  // [bryła, pół długości, pół szerokości]
  return { kinds: () => [
    [yacht('#fbfbf8', '#1d3f73', '#1f4f8f'), 4.6, 1.55], [yacht('#1f3557', '#f5f5f0', '#1c2f4c'), 4.6, 1.55], [yacht('#fbfbf8', '#a3262a', '#7d2126'), 4.6, 1.55],
    [cruiser('#fcfcfa', '#24476f'), 5, 1.65], [cruiser('#fcfcfa', '#5a6469'), 5, 1.65],
    [runabout('#fbfbf9', '#23558f'), 3.7, 1.3], [runabout('#8f2f2b', '#d9d6cb'), 3.7, 1.3]
  ] };
})();
