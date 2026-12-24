// Ślad łódki: zapis trasy w czasie pływania i obrazek z góry na koniec.
window.Track = (function () {
  let pts = [], gap = .5, wait = 0, len = 0, max = 0, last = null;
  const COLORS = ['#fff3a3', '#ffc928', '#ff7a1a', '#d4152a'];              // wolno … szybko
  const mix = k => { const f = Math.max(0, Math.min(.999, k)) * 3, i = Math.floor(f), a = parseInt(COLORS[i].slice(1), 16), b = parseInt(COLORS[i + 1].slice(1), 16), t = f - i; return 'rgb(' + [16, 8, 0].map(s => Math.round((a >> s & 255) * (1 - t) + (b >> s & 255) * t)).join(',') + ')'; };
  const reset = () => { pts = []; gap = .5; wait = len = max = 0; last = null; };
  function add(b, dt) {
    if (last) len += Math.hypot(b.x - last[0], b.y - last[1]); last = [b.x, b.y]; max = Math.max(max, b.u);
    if ((wait -= dt) > 0) return; wait = gap; pts.push([b.x, b.y, Math.max(0, b.u)]);
    if (pts.length > 3000) { pts = pts.filter((_, i) => i % 2 === 0); gap *= 2; }           // długie pływanie: rzadszy zapis
  }
  // aerial(x, y, w, h, pw, ph) robi zdjęcie akwenu z góry; marks to boje
  function picture(aerial, marks, wind, done) {
    if (pts.length < 2) return '';
    const all = [...pts, ...marks.map(m => [m.x, m.y]), last]; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const [x, y] of all) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, -y); y1 = Math.max(y1, -y); }
    const [PW, PH] = innerHeight <= 520 ? [1040, 400] : innerWidth < innerHeight ? [720, 720] : [1200, 640], s = Math.max((x1 - x0 + 24) / PW, (y1 - y0 + 24) / PH, 66 / PW), w = PW * s, h = PH * s, ox = (x0 + x1 - w) / 2, oy = (y0 + y1 - h) / 2;
    const cv = aerial(ox, oy, w, h, PW, PH), c = cv.getContext('2d'), P = p => [(p[0] - ox) / s, (-p[1] - oy) / s];
    const face = '"Baloo 2","Trebuchet MS",sans-serif', path = [...pts, [...last, pts[pts.length - 1][2]]];
    c.lineJoin = c.lineCap = 'round'; c.strokeStyle = '#0d3440'; c.lineWidth = 13; c.beginPath(); path.forEach((p, i) => i ? c.lineTo(...P(p)) : c.moveTo(...P(p))); c.stroke();
    c.lineWidth = 7.5; for (let i = 1; i < path.length; i++) { c.strokeStyle = mix(path[i][2] / Math.max(1.2, max)); c.beginPath(); c.moveTo(...P(path[i - 1])); c.lineTo(...P(path[i])); c.stroke(); }
    let run = 60; for (let i = 1; i < path.length; i++) {                    // strzałki kierunku płynięcia
      const [a, b] = P(path[i - 1]), [x, y] = P(path[i]); run += Math.hypot(x - a, y - b); if (run < 130) continue; run = 0;
      c.save(); c.translate(x, y); c.rotate(Math.atan2(y - b, x - a)); c.fillStyle = '#fff'; c.strokeStyle = '#0d3440'; c.lineWidth = 4; c.beginPath(); c.moveTo(16, 0); c.lineTo(-9, -12); c.lineTo(-4, 0); c.lineTo(-9, 12); c.closePath(); c.stroke(); c.fill(); c.restore();
    }
    const tag = (x, y, text, bg, fg) => { c.font = `800 27px ${face}`; const q = c.measureText(text).width / 2 + 13; x = Math.max(q + 6, Math.min(PW - q - 6, x)); y = Math.max(24, Math.min(PH - 24, y)); c.fillStyle = bg; c.strokeStyle = '#fff'; c.lineWidth = 4; c.beginPath(); c.moveTo(x - q + 14, y - 19); for (const [a, b, d, e] of [[q, -19, q, 19], [q, 19, -q, 19], [-q, 19, -q, -19], [-q, -19, q, -19]]) c.arcTo(x + a, y + b, x + d, y + e, 14); c.closePath(); c.stroke(); c.fill(); c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, x, y + 2); };
    const seen = {}; marks.forEach((m, i) => { const k = m.x + ',' + m.y; (seen[k] = seen[k] || { m, n: [] }).n.push(i + 1); });
    for (const k in seen) { const [x, y] = P([seen[k].m.x, seen[k].m.y]), n = seen[k].n; if (n.length > 1) tag(x, y, n.join(' i '), '#ff6a1a', '#0d3440'); else { c.beginPath(); c.arc(x, y, 21, 0, 7); c.fillStyle = '#ff6a1a'; c.strokeStyle = '#fff'; c.lineWidth = 5; c.stroke(); c.fill(); c.fillStyle = '#0d3440'; c.font = `800 29px ${face}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(n[0], x, y + 3); } }
    const taken = marks.map(m => P([m.x, m.y])), free = p => {                // podpis tam, gdzie nie zasłoni boi ani śladu
      const [x, y] = P(p), line = path.filter((_, i) => i % 3 === 0).map(P); let best = null;
      for (const [dx, dy] of [[0, 38], [0, -38], [-74, 0], [74, 0], [-66, 34], [66, 34], [-66, -34], [66, -34]]) { const q = [x + dx, y + dy], d = r => Math.hypot((q[0] - r[0]) * .6, q[1] - r[1]), bad = (q[0] < 60 || q[0] > PW - 60 || q[1] < 28 || q[1] > PH - 28 ? 90 : 0) + (q[0] < 220 && q[1] < 120 ? 90 : 0) + taken.reduce((a, r) => a + Math.max(0, 52 - d(r)) * 3, 0) + line.reduce((a, r) => a + (d(r) < 24 ? 4 : 0), 0); if (!best || bad < best.bad) best = { bad, q }; }
      taken.push(best.q); return best.q;
    };
    tag(...free(pts[0]), 'Start', '#0d3440', '#fff'); tag(...free(last), done ? 'Meta' : 'Koniec', '#0d3440', '#fff');
    c.save(); c.translate(64, 62); c.beginPath(); c.arc(0, 0, 46, 0, 7); c.fillStyle = '#ffffffe6'; c.fill(); c.rotate(wind + Math.PI); c.fillStyle = '#e2001a'; c.beginPath(); c.moveTo(0, -36); c.lineTo(20, -8); c.lineTo(8, -8); c.lineTo(8, 32); c.lineTo(-8, 32); c.lineTo(-8, -8); c.lineTo(-20, -8); c.closePath(); c.fill(); c.restore();
    c.font = `800 25px ${face}`; c.textAlign = 'left'; c.textBaseline = 'middle'; c.lineWidth = 6; c.strokeStyle = '#0d3440'; c.strokeText('Wiatr', 120, 64); c.fillStyle = '#fff'; c.fillText('Wiatr', 120, 64);
    const top = (max * 3.6).toFixed(1).replace('.', ',');
    return `<figure class="trace"><img src="${cv.toDataURL('image/jpeg', .88)}" width="${PW}" height="${PH}" alt="Trasa łódki widziana z góry"><figcaption><span>wolno</span><i style="background:linear-gradient(90deg,${COLORS.join(',')})"></i><span>szybko</span><b>Przepłynięte ${Math.round(len)} m, najszybciej ${top} km/h</b></figcaption></figure>`;
  }
  return { reset, add, picture, get size() { return pts.length; } };
})();
