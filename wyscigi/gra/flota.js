// Łódki innych graczy. Lekka wersja Optimista: kadłub, żeglarz i maszt są sklejone w dwie bryły wspólne dla wszystkich łódek,
// więc 19 łódek nie obciąża telefonu tak, jak 19 pełnych modeli.
window.Flota = (function () {
  const T = THREE, { norm } = Sim; let wzor = null;
  const farba = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, emissive: 0x1c1e1e });
  const pokrywa = new T.MeshBasicMaterial({ colorWrite: false, side: T.DoubleSide });

  function sklej(lista, odn) {
    const poz = [], nor = [], kol = [], inv = new T.Matrix4().copy(odn.matrixWorld).invert(), M = new T.Matrix4();
    for (const m of lista) {
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); g.applyMatrix4(M.multiplyMatrices(inv, m.matrixWorld));
      if (!g.attributes.normal) g.computeVertexNormals();
      const c = m.material.color, n = g.attributes.position.count; poz.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); for (let i = 0; i < n; i++) kol.push(c.r, c.g, c.b);
    }
    const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(poz, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); o.setAttribute('color', new T.Float32BufferAttribute(kol, 3)); return o;
  }
  // model z world.js ustawiony raz na każdy hals i „sfotografowany”
  function przygotuj() {
    const g = World.makeBoat(1), rig = g.children.find(c => c.isGroup && c.children.some(m => m.geometry?.type === 'PlaneGeometry')); wzor = { rig: rig.position.clone() };
    for (const side of [1, -1]) {
      g.userData.update(Sim.create({ h: 0, u: 0, side, boom: 0, luff: 0, heel: 0 }), 0, 10, true); g.updateMatrixWorld(true);
      const kadlub = [], maszt = []; let zagiel, lid;
      g.traverse(m => {
        if (!m.isMesh) return; if (m.geometry.type === 'PlaneGeometry') { zagiel = m.geometry; return; }
        if (m.material.colorWrite === false) { lid = m; return; }
        if (m.material.map || m.material.color.getHex() === 0x24282b) return;       // bez napisów na burcie i bez szotów
        let w = false; m.traverseAncestors(a => w = w || a === rig); (w ? maszt : kadlub).push(m);
      });
      wzor[side] = { kadlub: sklej(kadlub, g), maszt: sklej(maszt, rig), zagiel: zagiel.clone(), lid: lid.geometry };
    }
  }
  const mala = (tex, w) => { const c = document.createElement('canvas'); c.width = c.height = w; c.getContext('2d').drawImage(tex.image, 0, 0, w, w); tex.dispose(); const t = new T.CanvasTexture(c); t.anisotropy = 4; return t; };
  function tabliczka(nr, imie) {
    const c = document.createElement('canvas'); c.width = 192; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#12343f'; x.beginPath(); x.moveTo(24, 4); x.arcTo(188, 4, 188, 104, 20); x.arcTo(188, 104, 4, 104, 20); x.arcTo(4, 104, 4, 4, 20); x.arcTo(4, 4, 188, 4, 20); x.fill();
    x.beginPath(); x.moveTo(84, 102); x.lineTo(108, 102); x.lineTo(96, 124); x.fill(); x.fillStyle = '#fff'; x.font = '800 60px "Baloo 2","Trebuchet MS",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(nr, 96, imie ? 38 : 58); if (imie) { x.font = '700 32px "Baloo 2","Trebuchet MS",sans-serif'; x.fillText(imie, 96, 82, 172); }
    const s = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), fog: false })); s.scale.set(1.2, .8, 1); s.position.y = 3.2; s.renderOrder = 9; return s;
  }

  function lodka(nr, start, imie) {
    if (!wzor) przygotuj();
    const g = new T.Group(), rig = new T.Group(); rig.position.copy(wzor.rig); g.rotation.order = 'YXZ';
    const kadlub = new T.Mesh(wzor[1].kadlub, farba), maszt = new T.Mesh(wzor[1].maszt, farba), lid = new T.Mesh(wzor[1].lid, pokrywa); lid.renderOrder = 4;
    const zagle = [true, false].map(lewa => { const map = mala(Decals.sail(lewa, nr), 256); return new T.Mesh(wzor[1].zagiel, new T.MeshLambertMaterial({ color: 0xb4b4b0, map, side: lewa ? T.FrontSide : T.BackSide, emissive: 0x8c8c86, emissiveMap: map })); });
    const znak = tabliczka(nr, imie); rig.add(maszt, ...zagle); g.add(kadlub, lid, rig, znak);
    let p = [start.x, start.y, start.h, 0, 0, 0, 0, 0, 1, 0], kiedy = performance.now(), hals = 1, bom = 0, prz = 0; const blad = { x: 0, y: 0, h: 0 }, faza = nr * 1.7;
    const teraz = () => Lacze.przewidz(p, (performance.now() - kiedy) / 1000);
    g.userData = {
      nr, get boja() { return p[9]; },
      pozycja(q) {                                           // nowa wiadomość: różnica znika płynnie, bez skoku
        const a = teraz(); p = q; kiedy = performance.now(); const b = teraz();
        blad.x += a.x - b.x; blad.y += a.y - b.y; blad.h = norm(blad.h + a.h - b.h); if (Math.hypot(blad.x, blad.y) > 12) blad.x = blad.y = blad.h = 0;
      },
      rysuj(t, dt, kamera) {
        const k = Math.exp(-dt * 3.5), a = teraz(); blad.x *= k; blad.y *= k; blad.h *= k;
        bom += (p[6] - bom) * (1 - Math.exp(-dt * 6)); prz += (p[7] - prz) * (1 - Math.exp(-dt * 4));
        if (p[8] !== hals) { hals = p[8] < 0 ? -1 : 1; const w = wzor[hals]; kadlub.geometry = w.kadlub; maszt.geometry = w.maszt; zagle.forEach(m => m.geometry = w.zagiel); }
        g.position.set(a.x + blad.x, .02 + Math.sin(t * 1.7 + faza) * .018, -(a.y + blad.y)); g.rotation.set(Math.sin(t * 1.3 + faza) * .012, -(a.h + blad.h), -prz); rig.rotation.y = bom;
        const q = Math.max(.5, Math.min(3, g.position.distanceTo(kamera) / 12)); znak.scale.set(1.2 * q, .8 * q, 1); znak.position.y = 3.55 + .4 * q;   // z bliska mała, z daleka większa, zawsze czytelna
      },
      usun() { g.parent?.remove(g); zagle.forEach(m => { m.material.map.dispose(); m.material.dispose(); }); znak.material.map.dispose(); znak.material.dispose(); }
    };
    return g;
  }
  return { lodka };
})();
