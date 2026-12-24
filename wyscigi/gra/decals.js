// Napisy i znaki na łódce, rysowane na wzór zdjęć optymistów szkoły (bez wklejania samych zdjęć).
(function () {
  const GREY = '#545c61', RED = '#c8102e', INK = '#17191b', BLUE = '#3a68b4';
  const L = { // litery w polu 10 x 10, kreska 2
    B: ['M1 1H7Q9.2 1 9.2 3Q9.2 5 7 5H1M7 5Q9.4 5 9.4 7Q9.4 9 7 9H1V0'], E: ['M9.4 1H1V9H9.4', 'M3.6 5H8.6'], R: ['M1 10V1H7Q9.2 1 9.2 3.3Q9.2 5.7 7 5.7H3.4M5.8 5.7L9.2 10'],
    G: ['M9.4 1H4Q1 1 1 5Q1 9 4 9H8.6V5.2H5.4'], L: ['M1 0V9H9'], I: ['M1 0V10'], N: ['M1 10V1.2L8.8 8.8V0'], P: ['M1 10V1H6.8Q8.4 1 8.4 2.6V4.2Q8.4 5.8 6.8 5.8H1'], O: ['M3 1H6.6Q8.4 1 8.4 2.6V7.4Q8.4 9 6.6 9H3Q1 9 1 7.4V2.6Q1 1 3 1Z']
  };
  const word = (c, text, x, y, w, h, col, thick = 1.9) => {     // napis w ramce w x h
    const adv = [...text].map(k => k === 'I' ? 3.6 : 11.4), sum = adv.reduce((a, b) => a + b, 0) - 1.6; let at = 0;
    c.save(); c.translate(x, y); c.scale(w / sum, h / 10); c.lineWidth = thick; c.lineJoin = 'miter';
    [...text].forEach((k, i) => { c.save(); c.translate(at, 0); L[k].forEach((d, j) => { c.strokeStyle = j ? RED : col; c.stroke(new Path2D(d)); }); c.restore(); at += adv[i]; });
    c.restore();
  };
  const mark = (c, x, y, s) => {                                 // znak klubu: czerwone T w szarym U
    c.save(); c.translate(x, y); c.scale(s / 10, s / 10);
    c.fillStyle = GREY; c.fill(new Path2D('M.6 5.2H3V8.6H7V5.2H9.4V9Q9.4 12 6.4 12H3.6Q.6 12 .6 9Z'));
    c.fillStyle = RED; c.fill(new Path2D('M.4 0Q5 1.8 9.6 0V4.2H6.2V7.8H3.8V4.2H.4Z')); c.restore();
  };
  const number = (c, n, x, y, r) => {
    c.strokeStyle = c.fillStyle = INK; c.lineWidth = r * .13; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke();
    c.font = `800 ${r * 1.25}px Arial,sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(n, x, y + r * .06);
  };
  const flag = (c, x, y, w, h) => { c.fillStyle = '#fff'; c.fillRect(x, y, w, h); c.fillStyle = RED; c.fillRect(x, y + h / 2, w, h / 2); c.strokeStyle = RED; c.lineWidth = 2; c.strokeRect(x, y, w, h); };
  const canvas = (w, h, f) => { const v = document.createElement('canvas'); v.width = w; v.height = h; f(v.getContext('2d'), w, h); const t = new THREE.CanvasTexture(v); t.anisotropy = 8; return t; };

  // Burta 2,3 x 0,58 m. bowRight: dziób po prawej stronie patrzącego.
  const side = (bowRight, nr) => canvas(1840, 464, c => {
    const X = (x, w) => bowRight ? x : 1840 - x - w;             // x od rufy
    flag(c, X(70, 130), 118, 130, 78);
    word(c, 'BERGLINE', X(330, 960), 128, 960, 160, GREY);
    number(c, nr, X(1370, 170) + 85, 190, 82);
  });
  const transom = plate => canvas(256, 288, c => {                // plate: to samo na białej tablicy klubu
    if (plate) { c.fillStyle = '#fff'; c.fillRect(0, 0, 256, 288); }
    c.strokeStyle = GREY; c.lineWidth = 5; c.beginPath(); const r = 34; c.moveTo(8 + r, 8); c.arcTo(248, 8, 248, 280, r); c.arcTo(248, 280, 8, 280, r); c.arcTo(8, 280, 8, 8, r); c.arcTo(8, 8, 248, 8, r); c.stroke();
    c.fillStyle = GREY; c.font = '700 31px Arial,sans-serif'; c.textAlign = 'center'; c.fillText('YACHT CLUB', 128, 58, 200);
    mark(c, 73, 78, 110); word(c, 'BERGLINE', 32, 232, 192, 26, GREY);
  });

  // Nadruk jednej strony żagla. mastLeft: maszt po lewej stronie patrzącego.
  function print(c, mastLeft, nr) {
    const P = (x, w) => mastLeft ? x : 1024 - x - w;             // x od masztu, w = szerokość
    const oy = 150, ox = P(560, 100) + 50;                      // znak klasy
    c.strokeStyle = c.fillStyle = RED; c.lineWidth = 17; c.beginPath(); c.ellipse(ox, oy, 46, 56, 0, 0, 7); c.stroke();
    c.fillRect(ox - 9, oy - 26, 18, 116); c.fillRect(ox - 24, oy - 32, 48, 12); c.fillRect(ox - 24, oy + 82, 48, 12);
    word(c, 'POL', mastLeft ? 540 : 500, 292, 380, 118, BLUE, 1.7);
    mark(c, 130, 452, 82); word(c, 'BERGLINE', 236, 456, 640, 92, GREY);
    c.fillStyle = RED; c.textAlign = 'right'; c.textBaseline = 'alphabetic'; c.font = 'italic 700 46px Arial,sans-serif'; c.fillText('ACTIVE', 876, 602);
    c.textAlign = 'left'; c.font = '600 92px Caveat,"Segoe Script",cursive'; const sx = mastLeft ? 190 : 110; c.fillText('Szkoła', sx, 672); c.fillText('Żeglarstwa', sx + 14, 744);
    number(c, nr, P(800, 100) + 50, 902, 52);
  }
  const sail = (mastLeft, nr) => canvas(1024, 1024, c => {
    if (!mastLeft) { c.translate(1024, 0); c.scale(-1, 1); }     // od tej strony tekstura jest oglądana w lustrze
    c.fillStyle = '#f7f6f0'; c.fillRect(0, 0, 1024, 1024);
    c.strokeStyle = '#d5d6d0'; c.lineWidth = 4; for (const y of [120, 270, 430, 600, 770]) { c.beginPath(); c.moveTo(0, y); c.lineTo(1024, y); c.stroke(); }
    const own = new OffscreenLayer(), far = new OffscreenLayer(); print(own.c, mastLeft, nr); print(far.c, !mastLeft, nr);
    c.save(); c.globalAlpha = .2; c.translate(1024, 0); c.scale(-1, 1); c.drawImage(far.v, 0, 0); c.restore();   // nadruk drugiej strony prześwituje
    c.drawImage(own.v, 0, 0);
    c.save(); c.translate(mastLeft ? 150 : 874, 850); c.fillStyle = '#4b5558'; c.fillRect(mastLeft ? 0 : -330, -36, 330, 72); c.strokeStyle = '#dcdcd4'; c.lineWidth = 9; c.strokeRect(mastLeft ? 0 : -330, -36, 330, 72); c.restore();
    c.fillStyle = RED; for (const y of [560, 760]) { c.beginPath(); c.arc(mastLeft ? 90 : 934, y, 10, 0, 7); c.fill(); }
  });
  function OffscreenLayer() { this.v = document.createElement('canvas'); this.v.width = this.v.height = 1024; this.c = this.v.getContext('2d'); }
  window.Decals = { side, transom, sail };
})();
