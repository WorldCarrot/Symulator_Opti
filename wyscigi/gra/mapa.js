// Rysowanie akwenu z góry w panelu trenera: podgląd trasy, wyścig na żywo i ślad łódki po wyścigu.
window.Mapa = (function () {
  const BOX = Editor.BOX, FONT = '"Baloo 2","Trebuchet MS",sans-serif', CIEMNY = '#12343f', tlo = new Image(); tlo.src = 'mapa.jpg';
  const gotowe = f => { tlo.complete && tlo.naturalWidth ? f() : tlo.addEventListener('load', f); document.fonts?.ready.then(f); };

  function mapa(cv) {
    const c = cv.getContext('2d'), W = cv.width, H = cv.height; let k = { ...BOX }, S = W / BOX.w;
    const P = (x, y) => [(x - k.x) * S, (-y - k.y) * S];
    // kadr obejmuje wszystkie punkty [x, y]; plynnie = o ile zbliżyć się do niego w tej klatce
    function kadr(punkty, plynnie = 1) {
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [x, y] of punkty) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, -y); y1 = Math.max(y1, -y); }
      const w = Math.min(BOX.w, Math.max(220, x1 - x0 + 70, (y1 - y0 + 70) * W / H)), h = w * H / W, cel = { x: Math.max(BOX.x, Math.min(BOX.x + BOX.w - w, (x0 + x1 - w) / 2)), y: Math.max(BOX.y, Math.min(BOX.y + BOX.h - h, (y0 + y1 - h) / 2)), w, h };
      for (const i in cel) k[i] += (cel[i] - k[i]) * plynnie; S = W / k.w;
    }
    function woda(szkwaly = []) {
      if (tlo.complete && tlo.naturalWidth) { const q = tlo.naturalWidth / BOX.w; c.drawImage(tlo, (k.x - BOX.x) * q, (k.y - BOX.y) * q, k.w * q, k.h * q, 0, 0, W, H); } else { c.fillStyle = '#0f8397'; c.fillRect(0, 0, W, H); }
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = c.lineCap = 'round';
      for (const [x, y, r, moc] of szkwaly) { if (moc < .05 || !Akwen.wolne(x, y, 0)) continue; const [a, b] = P(x, y); c.save(); c.translate(a, b); c.scale(Sim.SZER, 1); const g = c.createRadialGradient(0, 0, 0, 0, 0, r * S); g.addColorStop(0, `rgba(4,26,48,${.5 * moc})`); g.addColorStop(.6, `rgba(4,26,48,${.42 * moc})`); g.addColorStop(1, 'rgba(4,26,48,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, r * S, 0, 7); c.fill(); c.restore(); }
    }
    const napis = (t, x, y, r, kolor = '#fff') => { c.font = `800 ${r}px ${FONT}`; c.lineWidth = r * .25; c.strokeStyle = CIEMNY; c.strokeText(t, x, y); c.fillStyle = kolor; c.fillText(t, x, y); };
    const kolo = (x, y, r, wnetrze, brzeg, gr = 4) => { c.fillStyle = wnetrze; c.strokeStyle = brzeg; c.lineWidth = gr; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.stroke(); };
    function trasa(start, marks, linia) {
      if (linia) { c.strokeStyle = '#fff'; c.lineWidth = 5; c.setLineDash([16, 12]); c.beginPath(); [start, ...marks].forEach(([x, y]) => c.lineTo(...P(x, y))); c.stroke(); c.setLineDash([]); }
      if (start) { const [x, y] = P(start[0], start[1]); kolo(x, y, 14, '#fff', CIEMNY); napis('Start', x, y + 40, 32); }
      const boje = {}; marks.forEach(([x, y], i) => (boje[x + ',' + y] ||= { x, y, n: [] }).n.push(i + 1));
      for (const b of Object.values(boje)) { const [x, y] = P(b.x, b.y); kolo(x, y, 17, '#ff6a1a', '#fff'); napis('Boja ' + b.n.join(' i '), x, y - 40, 32); }
    }
    // Łódki jako kropki z numerem. Gdy płyną blisko siebie, kropki się rozsuwają, a kreska pokazuje prawdziwe miejsce.
    function lodki(lista, wybrana) {
      const R = 21, q = lista.map(l => { const [x, y] = P(l.x, l.y); return { ...l, x0: x, y0: y, x, y }; });
      for (let n = 0; n < 30; n++) for (let i = 0; i < q.length; i++) {
        const a = q[i]; a.x += (a.x0 - a.x) * .04; a.y += (a.y0 - a.y) * .04;
        for (let j = i + 1; j < q.length; j++) { const b = q[j]; let dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); if (d >= 2 * R + 3) continue; if (d < .01) { dx = Math.cos(a.nr * 2.4); dy = Math.sin(a.nr * 2.4); d = 1; } const p = (2 * R + 3 - d) / 2 / d; a.x -= dx * p; a.y -= dy * p; b.x += dx * p; b.y += dy * p; }
      }
      for (const a of q) if (Math.hypot(a.x - a.x0, a.y - a.y0) > 8) { c.strokeStyle = CIEMNY; c.lineWidth = 3; c.beginPath(); c.moveTo(a.x0, a.y0); c.lineTo(a.x, a.y); c.stroke(); kolo(a.x0, a.y0, 5, '#ffc928', CIEMNY, 2); }
      for (const a of q) {
        const moja = a.nr === wybrana; c.fillStyle = CIEMNY; c.save(); c.translate(a.x, a.y); c.rotate(a.h); c.beginPath(); c.moveTo(0, -R - 13); c.lineTo(11, -R + 4); c.lineTo(-11, -R + 4); c.fill(); c.restore();     // dzióbek pokazuje kurs
        kolo(a.x, a.y, R, moja ? '#fff' : '#ffc928', CIEMNY, moja ? 6 : 3); c.font = `800 26px ${FONT}`; c.fillStyle = CIEMNY; c.fillText(a.nr, a.x, a.y + 2);
      }
    }
    return { c, P, kadr, woda, trasa, lodki, napis, kolo, get S() { return S; } };
  }
  return { mapa, gotowe };
})();
