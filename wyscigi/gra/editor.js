// Układanie własnej trasy: stukasz w mapę, żeby postawić boję, i przeciągasz, żeby ją przesunąć.
window.Editor = (function () {
  const $ = id => document.getElementById(id), MAX = 10, BOX = { x: -290, y: -128, w: 490, h: 246 };   // wycinek akwenu w metrach, y w dół
  let course, old = [], sel = null, world, done, drag = null, moved = false;
  const HELP = 'Stuknij w wodę, żeby postawić boję. Boje i łódkę możesz przeciągać.';
  const say = (s, bad) => { $('ehelp').textContent = s; $('ehelp').classList.toggle('bad', !!bad); };
  const copy = () => JSON.parse(JSON.stringify(course));
  const keepOld = () => { old.push(copy()); if (old.length > 40) old.shift(); };
  const at = e => { const r = $('esvg').getBoundingClientRect(); return [BOX.x + (e.clientX - r.left) / r.width * BOX.w, -(BOX.y + (e.clientY - r.top) / r.height * BOX.h)]; };
  const near = (p, skip) => course.marks.some((m, i) => i !== skip && Math.hypot(m[0] - p[0], m[1] - p[1]) < 14);
  const why = (p, i) => !world.roomy(p[0], p[1], i === 'boat' ? 4 : 7) ? 'Tu jest za ciasno. Wybierz miejsce dalej od brzegu.' : i !== 'boat' && near(p, i) ? 'Boje stoją za blisko siebie. Zostaw między nimi 15 metrów.' : '';

  function draw() {
    const { boat, marks } = course, pts = [boat, ...marks], n = marks.length;
    let s = `<polyline points="${pts.map(p => p[0].toFixed(1) + ',' + (-p[1]).toFixed(1)).join(' ')}" fill="none" stroke="#fff" stroke-width="1.8" stroke-dasharray="5 4" stroke-linecap="round"/>`;
    s += `<g data-i="boat" transform="translate(${boat[0]},${-boat[1]})"><circle r="13" fill="transparent"/><path d="M-4 6Q-6-2-3-8H3Q6-2 4 6Z" fill="#fff" stroke="#12343f" stroke-width="1.6"/><text y="17" font-size="9">Start</text></g>`;
    marks.forEach((m, i) => s += `<g data-i="${i}" transform="translate(${m[0]},${-m[1]})"><circle r="12" fill="transparent"/>${sel === i ? '<circle r="11" fill="none" stroke="#fff" stroke-width="2.4"/>' : ''}<circle r="7.5" fill="${i === n - 1 ? '#12343f' : '#ff6a1a'}" stroke="#fff" stroke-width="1.6"/><text y="3.6" font-size="10" fill="#fff" stroke="none">${i + 1}</text></g>`);
    $('esvg').querySelector('#elay').innerHTML = s;
    let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    $('etitle').textContent = 'Własna trasa' + (n ? `: ${n} ${n === 1 ? 'boja' : n < 5 ? 'boje' : 'boi'}, ${Math.round(len / 10) * 10} m` : '');
    $('ego').disabled = !n; $('eundo').disabled = !old.length; $('edel').disabled = sel === null; $('eclear').disabled = !n;
  }
  $('esvg').addEventListener('pointerdown', e => {
    moved = false; const g = e.target.closest('[data-i]'); if (!g || e.button) return;
    const i = g.dataset.i === 'boat' ? 'boat' : +g.dataset.i, p = i === 'boat' ? course.boat : course.marks[i], a = at(e);
    drag = { i, id: e.pointerId, from: p.slice(), dx: p[0] - a[0], dy: p[1] - a[1], before: copy(), x: e.clientX, y: e.clientY }; $('esvg').setPointerCapture(e.pointerId); e.preventDefault();
  });
  $('esvg').addEventListener('pointermove', e => {
    if (!drag || drag.id !== e.pointerId) return; if (!moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 5) return;
    moved = true; const a = at(e), p = [a[0] + drag.dx, a[1] + drag.dy]; if (drag.i === 'boat') course.boat = p; else { course.marks[drag.i] = p; sel = drag.i; } draw();
  });
  const drop = e => {
    if (!drag || drag.id !== e.pointerId) return; const d = drag; drag = null;
    if (!moved) { sel = d.i === 'boat' || sel === d.i ? null : d.i; draw(); moved = true; setTimeout(() => moved = false, 0); return; }
    const p = d.i === 'boat' ? course.boat : course.marks[d.i], bad = why(p, d.i);
    if (bad) { course = d.before; say(bad, 1); } else { old.push(d.before); say(HELP); } draw(); setTimeout(() => moved = false, 0);
  };
  $('esvg').addEventListener('pointerup', drop); $('esvg').addEventListener('pointercancel', drop);
  $('esvg').addEventListener('click', e => {
    if (moved || e.target.closest('[data-i]')) return;
    const p = at(e), bad = course.marks.length >= MAX ? `Trasa może mieć najwyżej ${MAX} boi.` : why(p, -1); if (bad) return say(bad, 1);
    keepOld(); course.marks.push(p); sel = null; say(course.marks.length === 1 ? 'Dobrze! Dodaj następne boje albo naciśnij ' + $('ego').textContent + '.' : HELP); draw();
  });
  $('eundo').onclick = () => { if (old.length) course = old.pop(); sel = null; say(HELP); draw(); };
  $('edel').onclick = () => { keepOld(); course.marks.splice(sel, 1); sel = null; draw(); };
  $('eclear').onclick = () => { keepOld(); course.marks = []; sel = null; draw(); };
  const close = ok => { $('editor').hidden = true; done(ok ? { boat: course.boat.map(v => +v.toFixed(1)), marks: course.marks.map(m => m.map(v => +v.toFixed(1))) } : null); };
  $('ego').onclick = () => close(true); $('eback').onclick = () => close(false);

  return {
    BOX,
    open(w, picture, saved, cb) {
      world = w; done = cb; old = []; sel = null; course = saved && saved.marks ? JSON.parse(JSON.stringify(saved)) : { boat: [-20, -20], marks: [] };
      $('esvg').setAttribute('viewBox', `${BOX.x} ${BOX.y} ${BOX.w} ${BOX.h}`);
      $('esvg').innerHTML = `<image href="${picture}" x="${BOX.x}" y="${BOX.y}" width="${BOX.w}" height="${BOX.h}" preserveAspectRatio="none"/><g transform="translate(${BOX.x + 24},${BOX.y + 24})"><path d="M-4-12H4V2H9L0 13L-9 2H-4Z" fill="#e2001a" stroke="#fff" stroke-width="2"/><text y="25" font-size="10">Wiatr</text></g><g id="elay"></g>`;
      $('editor').hidden = false; say(HELP); draw(); const m = $('emap'); m.scrollLeft = (m.scrollWidth - m.clientWidth) * .55;
    }
  };
})();
