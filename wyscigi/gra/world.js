// Scena 3D: rzeka, przystań, boje i Optimist. Świat gry (x, y) to w scenie (x, -y).
(function () {
  const T = THREE, { D, clamp } = Sim;
  const mat = (c, o) => new T.MeshLambertMaterial(Object.assign({ color: c }, o));
  const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); return o; };
  const HORIZON = 0xd6f0f0;
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  function rod(r, m) {                                       // walec między dwoma punktami
    const o = new T.Mesh(new T.CylinderGeometry(r, r, 1, 8), m), up = new T.Vector3(0, 1, 0), d = new T.Vector3();
    o.castShadow = true;
    o.set = (a, b) => { d.subVectors(b, a); o.scale.y = d.length() || .001; o.position.addVectors(a, b).multiplyScalar(.5); o.quaternion.setFromUnitVectors(up, d.normalize()); return o; };
    return o;
  }
  const V = (x, y, z) => new T.Vector3(x, y, z);

  // ---------- Optimist ----------
  function makeBoat(nr) {
    const g = new T.Group();
    const paint = mat(0xf4f5f3, { emissive: 0x2a2c2c }), white = mat(0xffffff, { side: T.DoubleSide }), inside = mat(0xe4e8e8, { side: T.DoubleSide }),
      wood = mat(0xa9672f), ochre = mat(0xdc9f22, { emissive: 0x2e1f00 }), alu = mat(0xd5dde0), dark = mat(0x33464d);
    paint.side = T.DoubleSide;
    // przekroje od rufy do ściętego dziobu: z, pół szerokości góra, pół dół, wysokość burty, dno
    const S = [[1.15, .46, .37, .36, 0], [.7, .53, .43, .34, -.06], [.1, .565, .46, .34, -.1], [-.45, .53, .41, .37, -.06], [-.85, .42, .32, .42, .05], [-1.15, .29, .23, .47, .2]];
    const loft = (pts, m) => {
      const p = [];
      for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < pts[i].length - 1; j++) {
        const a = pts[i][j], b = pts[i][j + 1], c = pts[i + 1][j], d = pts[i + 1][j + 1];
        p.push(...a, ...b, ...c, ...b, ...d, ...c);
      }
      const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(p, 3)); geo.computeVertexNormals();
      const o = new T.Mesh(geo, m); o.castShadow = o.receiveShadow = true; g.add(o); return o;
    };
    const prof = (s, inn) => { const [z, t, b, gy, by] = s, k = inn ? .035 : 0, y = by + (inn ? .09 : 0);
      return [[-t + k, gy, z], [-b + k, y, z], [b - k, y, z], [t - k, gy, z]]; };
    const shrink = S.map((s, i) => i === 0 ? [1.11, ...s.slice(1)] : i === 5 ? [-1.11, ...s.slice(1)] : s);
    loft(S.map(s => prof(s)), paint); loft(shrink.map(s => prof(s, 1)), inside);
    // biała listwa odbojowa
    for (const k of [-1, 1]) {
      loft(S.map(s => [[k * (s[1] + .035), s[3] + .012, s[0]], [k * (s[1] - .045), s[3] + .012, s[0]]]), white);
      loft(S.map(s => [[k * (s[1] + .035), s[3] + .012, s[0]], [k * (s[1] + .035), s[3] - .035, s[0]]]), white);
    }
    const plate = (s, z, m) => { const q = prof([z, ...s.slice(1)]); loft([[q[0], q[3]], [q[1], q[2]]], m); };
    plate(S[0], 1.15, paint); plate(S[0], 1.11, inside); plate(S[5], -1.15, paint); plate(S[5], -1.11, inside);
    // napisy na burtach: płaska projekcja na skos burty, żeby litery się nie zniekształcały
    const printed = [];                                      // [materiał, funkcja rysująca], do zmiany numeru
    const decal = (pos, uv, map) => { const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); q.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); q.computeVertexNormals(); const m = mat(0xffffff, { map, transparent: true, side: T.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, emissive: 0x222222 }); g.add(new T.Mesh(q, m)); return m; };
    for (const k of [-1, 1]) {
      const pos = [], uv = [], put = q => { pos.push(k * (q[0] + .006), q[1], q[2]); uv.push(k > 0 ? (1.15 - q[2]) / 2.3 : (q[2] + 1.15) / 2.3, (q[1] + .1) / .58); };
      for (let i = 0; i < S.length - 1; i++) { const a = S[i], b = S[i + 1], A = [a[1], a[3], a[0]], B = [a[2], a[4], a[0]], C = [b[1], b[3], b[0]], E = [b[2], b[4], b[0]]; [A, B, C, B, E, C].forEach(put); }
      printed.push([decal(pos, uv, Decals.side(k > 0, nr)), n => Decals.side(k > 0, n)]);
    }
    decal([.14, .06, 1.156, .36, .06, 1.156, .14, .31, 1.156, .36, .06, 1.156, .36, .31, 1.156, .14, .31, 1.156], [0, 0, 1, 0, 0, 1, 1, 0, 1, 1, 0, 1], Decals.transom());
    const add = o => { o.castShadow = o.receiveShadow = true; g.add(o); return o; };
    add(mesh(new T.BoxGeometry(.94, .05, .06), white, 0, .37, 1.14));
    add(mesh(new T.BoxGeometry(.62, .05, .07), white, 0, .48, -1.13));
    add(mesh(new T.BoxGeometry(1.03, .04, .22), white, 0, .24, -.12));              // ławka
    add(mesh(new T.BoxGeometry(.06, .26, .36), white, 0, .14, -.18));              // skrzynka mieczowa
    add(mesh(new T.BoxGeometry(.03, .16, .28), wood, 0, .33, -.18));               // miecz
    add(mesh(new T.BoxGeometry(.8, .04, .2), white, 0, .39, -.82));               // ławka masztowa
    for (const k of [-1, 1]) { const c = add(mesh(new T.CylinderGeometry(.08, .08, .62, 12), mat(0xe84e1f, { emissive: 0x3a1000 }), k * .325, .17, .62)); c.rotation.x = Math.PI / 2; for (const z of [.46, .78]) { const w = add(mesh(new T.CylinderGeometry(.083, .083, .04, 12), dark, k * .325, .17, z)); w.rotation.x = Math.PI / 2; } }
    const bow = add(mesh(new T.CylinderGeometry(.085, .085, .42, 12), mat(0xe84e1f, { emissive: 0x3a1000 }), 0, .24, -.62)); bow.rotation.z = Math.PI / 2;
    // szary odbijacz na dziobie
    const pad = mat(0x8d8b8d); for (const [a, b] of [[[-.34, .47, -1.14], [.34, .47, -1.14]], [[-.34, .47, -1.14], [-.44, .45, -.86]], [[.34, .47, -1.14], [.44, .45, -.86]]]) g.add(rod(.055, pad).set(V(...a), V(...b)));
    for (const k of [-1, 1]) add(mesh(new T.SphereGeometry(.055, 10, 8), pad, k * .34, .47, -1.14));

    // niewidzialna pokrywa: zasłania wodę wewnątrz łódki
    const lid = loft(S.map(s => [[-s[1], s[3], s[0]], [s[1], s[3], s[0]]]), new T.MeshBasicMaterial({ colorWrite: false, side: T.DoubleSide }));
    lid.renderOrder = 4; lid.castShadow = lid.receiveShadow = false;

    // ster z rumplem
    const rud = new T.Group(); rud.position.set(0, .4, 1.19); g.add(rud);
    const r1 = add(mesh(new T.BoxGeometry(.045, .78, .3), ochre, 0, -.3, .12)); rud.add(r1);
    const tl = mesh(new T.BoxGeometry(.045, .045, .82), dark, 0, .06, -.33); tl.castShadow = true; rud.add(tl);
    const grip = mesh(new T.BoxGeometry(.062, .056, .16), mat(0x17191b), 0, .06, -.7); rud.add(grip);

    // maszt, bom, żagiel
    const MZ = -.8;
    g.add(rod(.026, alu).set(V(0, .05, MZ), V(0, 2.52, MZ)));
    const rig = new T.Group(); rig.position.set(0, .82, MZ); g.add(rig);
    rig.add(rod(.021, alu).set(V(0, -.05, .02), V(0, -.05, 2.02)));
    const sprit = rod(.014, alu); rig.add(sprit);
    const N = 12, sg = new T.PlaneGeometry(1, 1, N, N), P = sg.attributes.position;
    for (const left of [true, false]) {                      // każda strona ma własny nadruk, oba da się przeczytać
      const map = Decals.sail(left, nr), sail = new T.Mesh(sg, mat(0xb4b4b0, { map, side: left ? T.FrontSide : T.BackSide, emissive: 0x8c8c86, emissiveMap: map }));
      printed.push([sail.material, n => Decals.sail(left, n)]);
      sail.castShadow = true; sail.frustumCulled = false; rig.add(sail);
    }
    const wind = new T.Group(); wind.position.set(0, 2.6, MZ); g.add(wind);         // wimpel na topie
    const pen = new T.BufferGeometry(); pen.setAttribute('position', new T.Float32BufferAttribute([0, .07, 0, 0, -.07, 0, 0, 0, .42], 3));
    wind.add(new T.Mesh(pen, new T.MeshBasicMaterial({ color: 0xe8402a, side: T.DoubleSide })));
    const line = rod(.012, mat(0x24282b)); g.add(line); const line2 = rod(.012, mat(0x24282b)); g.add(line2);

    // żeglarz
    const kid = new T.Group(); g.add(kid);
    const vest = mat(0x8c8f88), suit = mat(0x263c63), skin = mat(0xf0bf98);
    const ball = (r, m, x, y, z, sx = 1, sy = 1, sz = 1) => { const o = mesh(new T.SphereGeometry(r, 16, 12), m, x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; kid.add(o); return o; };
    ball(.15, suit, 0, .1, 0, 1, .8, 1); ball(.17, vest, 0, .33, 0, .85, 1.25, 1.05);
    ball(.118, skin, 0, .64, 0); ball(.128, mat(0xffffff), 0, .675, .012, 1, .82, 1);
    const peak = mesh(new T.CylinderGeometry(.1, .1, .018, 14), white, 0, .665, -.09); kid.add(peak);
    const limbs = [0, 1, 2, 3].map(i => { const o = rod(i < 2 ? .04 : .055, suit); g.add(o); return o; });
    const ext = rod(.013, alu); g.add(ext);
    const hands = [0, 1].map(() => { const o = mesh(new T.SphereGeometry(.05, 10, 8), skin); g.add(o); return o; });
    let sit = -1;

    g.rotation.order = 'YXZ';
    g.userData = {
      number(n) { for (const [m, make] of printed) { m.map.dispose(); m.map = make(n); if (m.emissiveMap) m.emissiveMap = m.map; } },
      update(b, t, dt, calm) {
        g.position.set(b.x, .02 + (calm ? 0 : Math.sin(t * 1.7) * .018), -b.y);
        g.rotation.set((calm ? 0 : Math.sin(t * 1.3 + 1) * .012) + clamp(b.u, 0, 3) * .008, -b.h, -b.heel + (calm ? 0 : Math.sin(t * 1.1) * .015));
        rud.rotation.y = -b.tiller; rig.rotation.y = b.boom;
        // żagiel: brzuch po zawietrznej albo łopotanie
        const lee = b.side, fill = 1 - b.luff;
        for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
          const s = i / N, v = 1 - j / N;
          const z = .04 + s * (1.93 * (1 - v) + .88 * v + .55 * v * (1 - v)), y = 1.62 * v * (1 - s) + s * 2.7 * v;
          const belly = lee * fill * .24 * Math.sin(Math.PI * Math.pow(s, .75)) * (.45 + .55 * Math.sin(Math.PI * (.12 + .8 * v)));
          const twist = lee * fill * .14 * s * v * v;
          const flap = b.luff * (.1 + .05 * v) * s * Math.sin(t * 15 - s * 7 + v * 2) * Math.min(1, b.windSpeed / 5);
          P.setXYZ(j * (N + 1) + i, belly + twist + flap, y, z);
        }
        P.needsUpdate = true; sg.computeVertexNormals();
        const k = N; sprit.set(V(-lee * .03, .45, .02), V(P.getX(k), P.getY(k), P.getZ(k)));
        // wiatr pozorny pokazuje wimpel
        const W = b.windSpeed, wd = b.windDir + b.shift, wx = -W * Math.sin(wd), wy = -W * Math.cos(wd), sh = Math.sin(b.h), ch = Math.cos(b.h);
        wind.rotation.y = Math.atan2(wx * ch - wy * sh - b.v, -(wx * sh + wy * ch - b.u)) + Math.sin(t * 9) * .06;
        // dziecko siada na burcie nawietrznej i wychyla się, gdy łódka się kładzie
        sit += clamp(-lee - sit, -dt * 1.8, dt * 1.8);
        const out = .36 + Math.min(.16, Math.abs(b.heel) * .5), X = sit * out, up = .36 - (1 - Math.abs(sit)) * .12;
        kid.position.set(X, up, .3); kid.rotation.z = -sit * (.1 + Math.abs(b.heel) * 1.1);
        const e = V(Math.sin(b.tiller) * .74, .47, 1.19 - Math.cos(b.tiller) * .74), lean = Math.sin(-kid.rotation.z) * .42;
        const sho = z => V(X + lean, up + .42, .3 + z), aft = V(e.x * .55 + X * .45, .58, e.z * .75 + .1), fore = V(X * .35, .5, .02);
        ext.set(e, aft); limbs[0].set(sho(.13), aft); limbs[1].set(sho(-.13), fore); hands[0].position.copy(aft); hands[1].position.copy(fore);
        limbs[2].set(V(X, up + .06, .22), V(X * .1 - sit * .1, .13, .12)); limbs[3].set(V(X, up + .06, .38), V(X * .1 - sit * .1, .13, .3));
        const block = V(0, .12, .12), bm = V(Math.sin(b.boom) * 1, .77, MZ + Math.cos(b.boom) * 1);
        line.set(bm, block); line2.set(block, fore);
      }
    };
    return g;
  }

  // ---------- Boja ----------
  function makeBuoy(n, last) {
    const g = new T.Group(), body = mat(0xff7a1a, { emissive: 0x662a08 });
    const b = new T.Group(); g.add(b); g.userData.bob = b;
    b.add(mesh(new T.CylinderGeometry(.62, .72, 1.5, 20), body, 0, .6, 0), mesh(new T.CylinderGeometry(.66, .66, .22, 20), mat(0xffffff), 0, .75, 0), mesh(new T.SphereGeometry(.62, 20, 10, 0, 7, 0, 1.57), body, 0, 1.35, 0));
    b.add(mesh(new T.CylinderGeometry(.035, .035, 1.5, 8), mat(0xffffff), 0, 2.4, 0));
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 96; const c = cv.getContext('2d');
    if (last) for (let i = 0; i < 48; i++) { c.fillStyle = (i % 8 + (i >> 3)) % 2 ? '#12343f' : '#fff'; c.fillRect(i % 8 * 16, (i >> 3) * 16, 16, 16); }
    else { c.fillStyle = '#ffc928'; c.fillRect(0, 0, 128, 96); c.fillStyle = '#12343f'; c.font = '800 84px "Baloo 2","Trebuchet MS",sans-serif'; c.textAlign = 'center'; c.fillText(n, 64, 78); }
    const flag = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(cv) })); flag.scale.set(1.5, 1.12, 1); flag.position.set(0, 3.4, 0); b.add(flag);
    const ring = (o, col) => { const m = new T.Mesh(new T.RingGeometry(Sim.ROUND - .35, Sim.ROUND, 72, 1), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: o, side: T.DoubleSide, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = .05; m.renderOrder = 7; g.add(m); return m; };
    const base = ring(.55, 0xffffff), fill = ring(1, 0xffc928); fill.position.y = .07; fill.renderOrder = 8;
    g.userData.set = (state, p) => {                         // state: 0 czeka, 1 teraz, 2 zaliczona
      body.color.set(state === 1 ? 0xff5a1a : state === 2 ? 0x4fb851 : 0xf0b060);
      base.visible = fill.visible = state === 1; fill.geometry.setDrawRange(0, Math.floor(p * 72) * 6);
    };
    return g;
  }

  // ---------- Rzeka i przystań ----------
  const waterMat = new T.ShaderMaterial({
    uniforms: { t: { value: 0 }, w: { value: new T.Vector2(0, 1) }, k: { value: 1 }, s: { value: Array.from({ length: 10 }, () => new T.Vector4(0, 0, 1, 0)) }, sun: { value: V(.45, .62, -.4).normalize() } },
    vertexShader: 'varying vec3 p;void main(){vec4 q=modelMatrix*vec4(position,1.);p=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}',
    fragmentShader: `varying vec3 p;uniform float t,k;uniform vec2 w;uniform vec3 sun;uniform vec4 s[10];
      float n2(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);vec4 h=fract(sin(vec4(dot(i,vec2(127.1,311.7)),dot(i+vec2(1,0),vec2(127.1,311.7)),dot(i+vec2(0,1),vec2(127.1,311.7)),dot(i+vec2(1),vec2(127.1,311.7))))*43758.5);return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);}
      float H(vec2 q){vec2 s=vec2(-w.y,w.x);float a=dot(q,w),b=dot(q,s);
        return n2(vec2(a*.9-t*.9,b*.28))*.6+n2(vec2(a*2.1-t*1.5+7.,b*.8+t*.1))*.3+n2(vec2(a*5.-t*2.4,b*2.6-3.))*.13;}
      void main(){vec3 e=cameraPosition-p;float d=length(e);e/=d;float f=exp(-d*.022);
        vec2 br=vec2(n2(p.xz*.16),n2(p.xz*.16+40.))-.5+(vec2(n2(p.xz*.7),n2(p.xz*.7+9.))-.5)*.35;float q=0.;
        for(int i=0;i<10;i++){float g=length((p.xz-s[i].xy)/vec2(s[i].z*1.35,s[i].z)+br*.5);q=max(q,s[i].w*(1.-smoothstep(.5,1.05,g)));}
        float c=H(p.xz),a=.12;vec3 n=normalize(vec3((c-H(p.xz+vec2(a,0)))*k*f*(1.+q),a*2.6,(c-H(p.xz+vec2(0,a)))*k*f*(1.+q)));
        float fr=pow(1.-max(dot(n,e),0.),4.);
        vec3 deep=mix(vec3(.03,.30,.40),vec3(.08,.48,.54),c*.7+n2(p.xz*.03)*.45);
        vec3 col=mix(deep,vec3(.70,.90,.94),fr*.75);
        col+=vec3(1.,.95,.75)*pow(max(dot(reflect(-e,n),sun),0.),140.)*.9*smoothstep(1.,.45,e.y);
        col*=1.-q*(.40+.16*n2(vec2(dot(p.xz,w)*1.7-t*2.2,dot(p.xz,vec2(-w.y,w.x))*.5)));      // szkwał: ciemna, zmarszczona woda
        col+=smoothstep(.80,.92,c)*.22*f*k;
        col=mix(col,vec3(.72,.90,.92),smoothstep(90.,700.,d)*.7);gl_FragColor=vec4(col,1.);}`
  });

  function makeWorld(scene) {
    scene.fog = new T.Fog(HORIZON, 180, 900);
    const sky = new T.Mesh(new T.SphereGeometry(800, 24, 16), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false,
      vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec3 p;void main(){float h=normalize(p).y;gl_FragColor=vec4(mix(vec3(.84,.94,.94),vec3(.22,.62,.86),smoothstep(0.,.55,h)),1.);}' }));
    scene.add(sky);
    scene.add(new T.HemisphereLight(0xeaf7ff, 0x6fa3a0, .72));
    const sun = new T.DirectionalLight(0xfff3d6, .72); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -3.5, right: 3.5, top: 4, bottom: -3, near: 1, far: 30 }); sun.shadow.bias = -.002; scene.add(sun, sun.target);
    const water = new T.Mesh(new T.PlaneGeometry(1600, 1600), waterMat); water.rotation.x = -Math.PI / 2; water.renderOrder = 5; scene.add(water);

    // ---------- akwen: Odra przy moście Milenijnym we Wrocławiu ----------
    // Punkty są odczytane ze zdjęcia satelitarnego (piksele, góra = północ). Skala: rzeka przed mostem ma 200 m od brzegu do brzegu czyli 1 piksel = 0,48 m.
    const K = .48, X = px => (px - 650) * K, Z = py => (py - 330) * K, at = q => [X(q[0]), Z(q[1])];
    const BANK = [[330, 62], [455, 95], [520, 105], [660, 130], [720, 137], [985, 178], [987, 215], [1060, 235], [1112, 232], [1165, 245], [1160, 300], [1138, 420], [1108, 560], [1100, 585], [1050, 604], [960, 600], [860, 585], [760, 565], [640, 547], [520, 535], [430, 515], [340, 490], [240, 445], [160, 405], [90, 370], [20, 352], [-420, 380], [-420, 0], [170, 10]].map(at);
    // dokąd wolno pływać: przed mostem i nie na płyciznę; pomosty, nabrzeża i łodzie w środku to osobne przeszkody (solid)
    const FREE = [[455, 101], [518, 114], [664, 131], [692, 139], [724, 140], [726, 136], [987, 176], [989, 212], [1163, 238], [1160, 268], [1106, 558], [1093, 578], [1046, 592], [1000, 588], [910, 574], [880, 566], [830, 572], [776, 566], [765, 552], [700, 536], [655, 533], [616, 534], [585, 526], [575, 517], [530, 512], [438, 498], [318, 468], [243, 428], [168, 388], [72, 330]].map(at);
    const KIND = i => i === FREE.length - 1 ? 'Dalej jest most. Zawróć.' : 'Tu jest płytko. Zawróć na środek rzeki.';
    // przeszkody: wypukłe wielokąty w metrach (x, y) i nazwa do podpowiedzi
    const solid = [], block = (kind, pts) => { const cx = pts.reduce((a, q) => a + q[0], 0) / pts.length, cy = pts.reduce((a, q) => a + q[1], 0) / pts.length; solid.push({ kind, pts, cx, cy, R: Math.max(...pts.map(q => Math.hypot(q[0] - cx, q[1] - cy))) }); };
    const turned = (x, z, a, pts) => { const c = Math.cos(a), s = Math.sin(a); return pts.map(([u, w]) => [x + u * c + w * s, -(z - u * s + w * c)]); };
    const slab = (kind, x, z, l, w, a) => block(kind, turned(x, z, a, [[-l / 2, -w / 2], [l / 2, -w / 2], [l / 2, w / 2], [-l / 2, w / 2]]));
    const ray = a => {                                       // odległość brzegu od środka akwenu w kierunku a
      const dx = Math.sin(a), dz = Math.cos(a); let best = 500;
      BANK.forEach((p, i) => { const q = BANK[(i + 1) % BANK.length], ex = q[0] - p[0], ez = q[1] - p[1], n = dx * ez - dz * ex; if (Math.abs(n) < 1e-9) return; const r = (p[0] * ez - p[1] * ex) / n, u = (p[0] * dz - p[1] * dx) / n; if (r > 0 && u >= 0 && u <= 1) best = Math.min(best, r); });
      return best;
    };
    const inst = (geo, m, list, rot) => { const o = new T.InstancedMesh(geo, m, Math.max(1, list.length)), M = new T.Object3D(); list.forEach((q, i) => { M.position.set(q[0], q[1], q[2]); M.scale.set(q[3], q[4], q[5] === undefined ? q[3] : q[5]); M.rotation.y = q[6] || 0; M.updateMatrix(); o.setMatrixAt(i, M.matrix); }); o.renderOrder = 6; o.frustumCulled = false; scene.add(o); return o; };
    const unit = new T.BoxGeometry(1, 1, 1), boxes = {};     // proste bryły zbierane kolorami i rysowane razem
    const box = (c, x, y, z, w, h, d, r = 0) => (boxes[c] = boxes[c] || []).push([x, y, z, w, h, d, r]);
    // bryła wzdłuż odcinka na mapie
    const bar = (c, p, q, y, h, w, off = 0) => { const [x1, z1] = at(p), [x2, z2] = at(q), l = Math.hypot(x2 - x1, z2 - z1), nx = -(z2 - z1) / l, nz = (x2 - x1) / l; box(c, (x1 + x2) / 2 + nx * off, y, (z1 + z2) / 2 + nz * off, l, h, w, Math.atan2(-(z2 - z1), x2 - x1)); };

    // tekstury pomostów: deski i beton
    const paper = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t; };
    const planks = paper(512, 256, c => {                    // 2 m pomostu: dziesięć desek w poprzek
      for (let i = 0; i < 10; i++) { const x = i * 51.2, l = 58 + rnd() * 14; c.fillStyle = `hsl(${31 + rnd() * 6},${22 + rnd() * 12}%,${l}%)`; c.fillRect(x, 0, 51.2, 256);
        for (let k = 0; k < 9; k++) { c.fillStyle = `rgba(80,55,30,${.06 + rnd() * .12})`; c.fillRect(x + rnd() * 48, rnd() * 120, 1 + rnd() * 2, 60 + rnd() * 140); }
        c.fillStyle = '#4c3b2a'; c.fillRect(x, 0, 5, 256); c.fillStyle = 'rgba(255,245,220,.28)'; c.fillRect(x + 5, 0, 3, 256); c.fillStyle = '#5a5048'; for (const y of [22, 234]) for (const k of [16, 38]) { c.beginPath(); c.arc(x + k, y, 3, 0, 7); c.fill(); } } });
    const stone = paper(512, 512, c => { c.fillStyle = '#b9b7ae'; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 2600; i++) { c.fillStyle = rnd() < .5 ? 'rgba(90,88,80,.16)' : 'rgba(255,255,250,.18)'; const q = 1 + rnd() * 5; c.fillRect(rnd() * 512, rnd() * 512, q, q); }
      for (let i = 0; i < 14; i++) { const x = rnd() * 512, h = 60 + rnd() * 260, g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(80,76,62,.3)'); g.addColorStop(1, 'rgba(80,76,62,0)'); c.fillStyle = g; c.fillRect(x, 0, 5 + rnd() * 16, h); }
      c.fillStyle = '#77756c'; c.fillRect(0, 0, 6, 512); c.fillRect(0, 0, 512, 6); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(6, 6, 4, 506); });
    const pads = [], piles = [], caps = [], tyres = [];
    // pomost lub nabrzeże: l x w metrów, wierzch na wysokości y, bok wysoki na h
    const deck = (kind, tex, x, z, l, w, a, y, h, size) => {
      const g = new T.BoxGeometry(l, h, w), uv = g.attributes.uv, dim = [[w, h], [w, h], [l, w], [l, w], [l, h], [l, h]];
      for (let i = 0; i < 24; i++) { const d = dim[i >> 2]; uv.setXY(i, uv.getX(i) * d[0] / size, uv.getY(i) * d[1] / (tex === planks ? (i >> 2 === 2 ? w : 2) : size)); }
      const o = new T.Mesh(g, mat(0xffffff, { map: tex })); o.position.set(x, y - h / 2, z); o.rotation.y = a; o.renderOrder = 6; o.receiveShadow = true; scene.add(o); slab(kind, x, z, l, w, a);
      const put = (list, u, v, ...q) => list.push([x + u * Math.cos(a) + v * Math.sin(a), q[0], z - u * Math.sin(a) + v * Math.cos(a), ...q.slice(1)]);
      return { put, l, w, a };
    };
    const along = (p, q, off = 0) => { const [x1, z1] = at(p), [x2, z2] = at(q), l = Math.hypot(x2 - x1, z2 - z1); return [(x1 + x2) / 2 - (z2 - z1) / l * off, (z1 + z2) / 2 + (x2 - x1) / l * off, l, Math.atan2(-(z2 - z1), x2 - x1)]; };
    const jetty = (p, q, w) => { const [x, z, l, a] = along(p, q), d = deck('pomost', planks, x, z, l, w, a, .68, .2, 2);      // drewniany pomost na pływakach, z palami
      for (const k of [-1, 1]) box('#8a6a45', x + Math.sin(a) * k * w / 2, .55, z + Math.cos(a) * k * w / 2, l + .1, .24, .1, a);
      for (let u = -l / 2 + 1.2; u < l / 2; u += 3) d.put(pads, u, 0, .2, 1.9, .55, w * .86, a);
      for (let u = -l / 2 + .4, i = 0; u <= l / 2 + .1; u += (l - .8) / Math.max(1, Math.round(l / 7)), i++) for (const k of [-1, 1]) { d.put(piles, u, k * (w / 2 + .16), .6, .15, 3.2, .15); d.put(caps, u, k * (w / 2 + .16), 2.25, .18, .14, .18); }
      return d; };
    const quay = (p, q, w, off, y) => { const [x, z, l, a] = along(p, q, off), d = deck('nabrzeże', stone, x, z, l, w, a, y, y + 1, 3);
      for (let u = -l / 2 + 2; u < l / 2; u += 4) { d.put(tyres, u, w / 2 + .1, .55, 1, 1, 1, a); box('#30383b', x + (u + 2) * Math.cos(a) + (w / 2 - .5) * Math.sin(a), y + .2, z - (u + 2) * Math.sin(a) + (w / 2 - .5) * Math.cos(a), .28, .4, .28, a); }
      box('#e8b11c', x + (w / 2 - .12) * Math.sin(a), y + .015, z + (w / 2 - .12) * Math.cos(a), l, .03, .22, a); };

    // teren: płaskie brzegi rzeki
    const rows = [[-2.5, -1, 0x8c8a5c], [.8, .4, 0x8c8a5c], [3.5, 1.3, 0x6f9a45], [30, 2, 0x679647], [120, 3, 0x5f9048], [420, 5, 0x5f9048]], seg = 420, p = [], col = [];
    const pt = (r, i) => { const a = i / seg * 2 * Math.PI, q = ray(a) + r[0]; return [Math.sin(a) * q, r[1], Math.cos(a) * q]; };
    for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < seg; i++) {
      p.push(...pt(rows[j], i), ...pt(rows[j + 1], i), ...pt(rows[j], i + 1), ...pt(rows[j], i + 1), ...pt(rows[j + 1], i), ...pt(rows[j + 1], i + 1));
      for (const r of [j, j + 1, j, j, j + 1, j + 1]) { const k = new T.Color(rows[r][2]); col.push(k.r, k.g, k.b); }
    }
    const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(p, 3)); lg.setAttribute('color', new T.Float32BufferAttribute(col, 3)); lg.computeVertexNormals();
    const land = new T.Mesh(lg, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })); land.renderOrder = 6; scene.add(land);

    // most Milenijny: wiadukt nad rzeką, a dalej na południowy zachód pylony z linami
    const B0 = [585, -62], B1 = [-520, 660], bl = Math.hypot(B1[0] - B0[0], B1[1] - B0[1]), on = d => [B0[0] + (B1[0] - B0[0]) * d / bl, B0[1] + (B1[1] - B0[1]) * d / bl];
    bar('#a9b2b5', B0, B1, 8, 1.7, 27); bar('#b0713f', B0, B1, 9.1, .7, 28.4); bar('#5b6165', B0, B1, 9.5, .3, 25);
    for (const k of [-1, 1]) { bar('#8a9499', B0, B1, 10.9, .12, .12, k * 13.7); bar('#8a9499', B0, B1, 10.3, .08, .08, k * 13.7); }
    const dir = Math.atan2(-(B1[1] - B0[1]), B1[0] - B0[0]), across = [-(B1[1] - B0[1]) / bl, (B1[0] - B0[0]) / bl];
    const side = (d, k, y, w, h, l, c) => { const [x, z] = at(on(d)); box(c, x + across[0] * k, y, z + across[1] * k, l, h, w, dir); };
    for (let d = 40; d < bl; d += 95) for (const k of [-8, 8]) side(d, k, 3.3, 5, 7.8, 2.6, '#bcc4c5');
    for (let d = 20; d < bl; d += 62) for (const k of [-13, 13]) { side(d, k, 14.5, .16, 9, .16, '#7d878b'); side(d, k * .93, 19, 1.9, .14, .3, '#7d878b'); }
    const ropes = [];
    for (const d of [900, 1130]) { for (const k of [-12, 12]) { side(d, k, 24, 2.4, 48, 3, '#c3b3aa'); for (const s of [-1, 1]) for (let i = 1; i < 6; i++) { const [x, z] = at(on(d)), [u, w] = at(on(d + s * i * 26)); ropes.push(x + across[0] * k, 46 - i * 2, z + across[1] * k, u + across[0] * k, 9, w + across[1] * k); } } side(d, 0, 34, 24, 2, 2.4, '#c3b3aa'); }
    const rg = new T.BufferGeometry(); rg.setAttribute('position', new T.Float32BufferAttribute(ropes, 3)); const rl = new T.LineSegments(rg, new T.LineBasicMaterial({ color: 0x59646a })); rl.renderOrder = 6; scene.add(rl);

    // północ: betonowe nabrzeże, parking i budynki
    quay([722, 134], [988, 175], 5, -1, 1.55); bar('#99999a', [745, 100], [985, 140], 1.75, .3, 13);
    quay([988, 212], [1165, 238], 4, -1, 1.5); jetty([520, 113], [664, 129], 3);
    const house = (px, py, w, d, h, r, wall, roof) => { box(wall, X(px), h / 2 + 1, Z(py), w, h, d, r); box(roof, X(px), h + 1.3, Z(py), w + 1, .7, d + 1, r); for (let i = -1; i <= 1; i++) box('#5d7f8c', X(px) + Math.cos(r) * i * w * .3, h * .55 + 1, Z(py) - Math.sin(r) * i * w * .3, w * .16, h * .32, d + .25, r); };
    house(585, 34, 48, 18, 7, -.12, '#cfc7bb', '#a8483c'); house(998, 98, 19, 24, 8, -.1, '#f1f1ee', '#dfe3e4'); house(884, 80, 26, 12, 6, -.35, '#d8cdb8', '#5c6468'); house(1042, 162, 16, 13, 5, 0, '#dcdedd', '#8fb0c4'); house(1088, 110, 20, 14, 5, -.1, '#d9b79e', '#b06a4c'); house(760, 62, 14, 9, 5, -.15, '#e6e1d4', '#a8483c');
    // Yacht Club Bergline w południowo-wschodnim rogu
    house(1152, 588, 13, 9, 4, -.9, '#ffffff', '#545c61'); box('#dddddd', X(1128), 6, Z(580), .2, 11, .2); box('#ffffff', X(1128) - 1.6, 10.9, Z(580), 3, .9, .08); box('#c8102e', X(1128) - 1.6, 10, Z(580), 3, .9, .08);
    const sign = new T.Mesh(new T.PlaneGeometry(5.2, 5.8), new T.MeshBasicMaterial({ map: Decals.transom(true), side: T.DoubleSide })); sign.position.set(X(1112), 5.2, Z(572)); sign.rotation.y = -Math.PI / 2 - .35; sign.renderOrder = 6; scene.add(sign); box('#7d878b', X(1112) + .3, 2.4, Z(572), .25, 5, .25);

    // marina: pomost wzdłuż brzegu i cztery pomosty z łodziami
    const kinds = Fleet.kinds(), boats = [], mix = [0, 3, 0, 5, 1, 4, 2, 3, 6, 0, 5, 3];         // rodzaje łodzi z fleet.js, na przemian
    const moor = (px, py, r, kind = mix[Math.floor(rnd() * mix.length)]) => { const b = [px, py, r + (rnd() - .5) * .05, .95 + rnd() * .12, kind], [, L, B] = kinds[kind], s = b[3]; boats.push(b);
      block('łódź', turned(X(px), Z(py), b[2], [[-B * .88, L], [-B, 0], [-B * .8, -L * .5], [0, -L], [B * .8, -L * .5], [B, 0], [B * .88, L]].map(q => [q[0] * s, q[1] * s]))); return b; };
    // wąskie szczeliny między sąsiednimi łodziami są zamknięte, żeby Optimist w nich nie utknął
    const row = list => list.forEach((b, i) => { const n = list[i + 1]; if (!n || Math.hypot(X(n[0]) - X(b[0]), Z(n[1]) - Z(b[1])) > 6.2) return; const e = k => turned(X(k[0]), Z(k[1]), k[2], [[0, 3.4], [0, -1.2]]), p = e(b), q = e(n); block('łódź', [p[0], p[1], q[1], q[0]]); });
    jetty([1160, 268], [1106, 558], 3);
    for (const [a, b] of [[[1150, 312], [1076, 304]], [[1133, 385], [1054, 377]], [[1118, 463], [1040, 453]], [[1106, 542], [1026, 531]]]) {
      jetty(a, b, 2.2); const R1 = [], R2 = [];
      for (let i = 0; i < 7; i++) { const f = (i + .75) / 7.4, x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f; if (rnd() < .92) R1.push(moor(x, y - 13.5, .1)); if (rnd() < .92) R2.push(moor(x, y + 13.5, Math.PI + .1)); } row(R1); row(R2);
    }
    const R3 = []; for (let i = 0; i < 26; i++) if (rnd() < .93) R3.push(moor(730 + i * 9.6, 155 + i * 1.53, Math.PI - .15)); row(R3);
    moor(546, 125, 1.42, 3); moor(574, 129, 1.42, 5); moor(606, 142, Math.PI - .12, 0);
    house(980, 226, 13, 5, 2.6, -.05, '#6d7c86', '#4e5a61'); house(1036, 232, 20, 6, 2.6, -.12, '#f3f3f0', '#d7dadb'); deck('barka', stone, X(980), Z(226), 14.5, 6.5, -.05, .75, 1, 3); deck('barka', stone, X(1036), Z(232), 21.5, 7.5, -.12, .75, 1, 3);
    const paintwork = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, emissive: 0x14181a });
    kinds.forEach(([geo], k) => inst(geo, paintwork, boats.filter(b => b[4] === k).map(b => [X(b[0]), 0, Z(b[1]), b[3], b[3], b[3], b[2]])));

    // południe: pomarańczowe dalby, biała barka mieszkalna i mały pomost
    for (const [px, py] of [[45, 338], [168, 405], [243, 445], [318, 487], [438, 516], [515, 527], [703, 553], [723, 557], [890, 582], [908, 588]]) {
      const x = X(px), z = Z(py); slab('dalba', x, z, 2.1, 2.1, 0); for (const i of [-1, 1]) for (const j of [-1, 1]) { box('#59605f', x + i * .55, 2, z + j * .55, .35, 5.4, .35); box('#ef8a1d', x + i * .95, 3, z + j * .95, .2, 4, .2); }
      for (const y of [1.3, 3, 4.9]) { for (const k of [-1, 1]) { box('#ef8a1d', x, y, z + k * .95, 2.1, .2, .2); box('#ef8a1d', x + k * .95, y, z, .2, .2, 2.1); } }
    }
    house(619, 532, 11, 9, 3.4, -.1, '#ffffff', '#eef0f0'); deck('barka', planks, X(616), Z(532), 17, 12, -.1, .8, .7, 2); jetty([612, 543], [606, 554], 1.4); { const p = deck('pomost', planks, X(803), Z(570), 11, 4, -.1, .75, .25, 2); for (const u of [-4, 0, 4]) p.put(pads, u, 0, .25, 2.6, .6, 3.6, -.1); for (const u of [-5, 5]) for (const k of [-1, 1]) { p.put(piles, u, k * 2.16, .6, .15, 3.2, .15); p.put(caps, u, k * 2.16, 2.25, .18, .14, .18); } }
    inst(unit, mat(0x4a5357), pads); inst(new T.CylinderGeometry(1, 1, 1, 9), mat(0x6f5a43), piles); inst(new T.CylinderGeometry(1, 1, 1, 9), mat(0xf4f4ee), caps);
    inst(new T.TorusGeometry(.36, .15, 7, 14), mat(0x23282a), tyres);
    for (const c in boxes) { const o = inst(unit, mat(c), boxes[c]); }

    // drzewa: gęsty las na południu, szpaler za mariną, rzadziej przy zabudowie na północy
    const pine = [], leaf = [], leaf2 = [], trunk = [];
    const clear = (x, z) => { const [ax, az] = at(B0), [bx, bz] = at(B1), l = Math.hypot(bx - ax, bz - az); if (Math.abs((x - ax) * (bz - az) - (z - az) * (bx - ax)) / l < 20) return false; const px = x / K + 650, py = z / K + 330; return !(py < 235 && py > 0 && px > 530 && px < 1200) && !(px > 1095 && px < 1200 && py > 530 && py < 640); };
    for (let i = 0; i < 1500; i++) {
      const a = rnd() * 2 * Math.PI, south = Math.cos(a) > 0, q = ray(a) + (south ? 4 + rnd() * rnd() * 60 : 7 + rnd() * 130), x = Math.sin(a) * q, z = Math.cos(a) * q; if (!clear(x, z)) continue;
      const s = 1.5 + rnd() * 1.9; if (rnd() < .07) pine.push([x, 1 + 2.4 * s, z, s * 1.1, s * 1.7]); else (rnd() < .5 ? leaf : leaf2).push([x, 1.2 + 1.9 * s, z, s * 1.6, s * 1.6]);
      trunk.push([x, 1.4, z, s * .2, s * 1.5]);
    }
    for (let i = 0; i < 34; i++) { const s = 1.3 + rnd(), x = X(540 + rnd() * 460), z = Z(112 - rnd() * 14 + (rnd() < .5 ? -70 : 0)); if (x > X(520) && x < X(650) && z > Z(60)) continue; leaf.push([x, 1 + 2 * s, z, s * 1.4, s * 1.4]); trunk.push([x, 1.4, z, s * .2, s * 1.4]); }
    inst(new T.ConeGeometry(1, 3.2, 7), mat(0x2f6b4a), pine); inst(new T.IcosahedronGeometry(1.2, 1), mat(0x4f8f3c), leaf); inst(new T.IcosahedronGeometry(1.2, 1), mat(0x6d9b3a), leaf2); inst(new T.CylinderGeometry(1, 1.2, 2, 6), mat(0x6b4d33), trunk);

    // chmury
    const cl = []; for (let i = 0; i < 13; i++) { const a = i / 13 * 6.283 + rnd() * .3, d = 430 + rnd() * 120, y = 75 + rnd() * 85, s = 12 + rnd() * 12; for (let j = 0; j < 5; j++) cl.push([Math.sin(a) * d + (j - 2) * s * .85 * Math.cos(a), y + (j % 2) * s * .22, Math.cos(a) * d - (j - 2) * s * .85 * Math.sin(a), s * (1 - Math.abs(j - 2) * .22), s * (.52 - Math.abs(j - 2) * .1)]); }
    inst(new T.SphereGeometry(1, 14, 10), new T.MeshLambertMaterial({ color: 0xffffff, emissive: 0x9fb4b8, fog: false }), cl);

    // strzałki wiatru płynące po wodzie
    const arrow = new T.Shape(); [[-.07, 1.7], [.07, 1.7], [.07, -1], [.34, -1], [0, -1.8], [-.34, -1], [-.07, -1]].forEach((q, i) => i ? arrow.lineTo(...q) : arrow.moveTo(...q));  // strzałka z wiatrem
    const NS = 46, sm = new T.InstancedMesh(new T.ShapeGeometry(arrow), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .72, depthWrite: false, side: T.DoubleSide }), NS), pts = Array.from({ length: NS }, () => [rnd() * 60, rnd() * 60, .6 + rnd() * .8]), M = new T.Object3D();
    sm.frustumCulled = false; sm.renderOrder = 7; scene.add(sm); M.rotation.order = 'YXZ';

    // ślad za rufą
    const NW = 60, wg = new T.BufferGeometry(), wp = new Float32Array(NW * 6), wa = new Float32Array(NW * 2), idx = [], trail = [];
    for (let i = 0; i < NW - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    wg.setAttribute('position', new T.BufferAttribute(wp, 3)); wg.setAttribute('a', new T.BufferAttribute(wa, 1)); wg.setIndex(idx);
    const wake = new T.Mesh(wg, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, vertexShader: 'attribute float a;varying float o;void main(){o=a;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float o;void main(){gl_FragColor=vec4(1.,1.,1.,o);}' }));
    wake.frustumCulled = false; wake.renderOrder = 7; scene.add(wake); let wt = 0;

    return {
      // zwraca null, gdy łódka jest na wolnej wodzie, a inaczej najbliższe dozwolone miejsce i kierunek od brzegu
      keep(x, y) {
        const z = -y; let inside = false, best = null;
        FREE.forEach((p, i) => { const q = FREE[(i + 1) % FREE.length];
          if ((p[1] > z) !== (q[1] > z) && x < (q[0] - p[0]) * (z - p[1]) / (q[1] - p[1]) + p[0]) inside = !inside;
          const ex = q[0] - p[0], ez = q[1] - p[1], l2 = ex * ex + ez * ez, u = clamp(((x - p[0]) * ex + (z - p[1]) * ez) / l2, 0, 1), cx = p[0] + ex * u, cz = p[1] + ez * u, d = Math.hypot(x - cx, z - cz);
          if (!best || d < best.d) best = { d, x: cx - ez / Math.sqrt(l2) * .02, y: -(cz + ex / Math.sqrt(l2) * .02), h: Math.atan2(-ez, -ex), text: KIND(i) }; });
        if (inside) return null;
        const dx = 0 - best.x, dy = 0 - best.y, l = Math.hypot(dx, dy); best.x += dx / l * .05; best.y += dy / l * .05;   // w narożnikach odsuń w stronę środka
        return best;
      },
      // najgłębsze zetknięcie koła (x, y, r) z przeszkodą: kierunek na wolną wodę (nx, ny), głębokość d i co to jest
      hit(x, y, r) {
        let best = null;
        for (const o of solid) {
          if (Math.hypot(x - o.cx, y - o.cy) > o.R + r) continue;
          let inside = false, near = 1e9, cx = 0, cy = 0;
          for (let i = 0, n = o.pts.length; i < n; i++) { const p = o.pts[i], q = o.pts[(i + 1) % n], ex = q[0] - p[0], ey = q[1] - p[1], u = clamp(((x - p[0]) * ex + (y - p[1]) * ey) / (ex * ex + ey * ey), 0, 1), a = p[0] + ex * u, b = p[1] + ey * u, d = Math.hypot(x - a, y - b);
            if ((p[1] > y) !== (q[1] > y) && x < ex * (y - p[1]) / ey + p[0]) inside = !inside; if (d < near) { near = d; cx = a; cy = b; } }
          const d = inside ? r + near : r - near, k = (inside ? -1 : 1) / (near || 1); if (d > 0 && (!best || d > best.d)) best = { d, nx: (x - cx) * k, ny: (y - cy) * k, kind: o.kind };
        }
        return best;
      },
      // kierunek, w którym jest najwięcej wolnej wody; pod wiatr liczy się słabiej, bo tam trudno odpłynąć
      open(x, y, wind) { let best = -1, dir = 0; for (let i = 0; i < 24; i++) { const a = i * 15 * D; let d = 0; while (d < 20 && !this.hit(x + Math.sin(a) * (d + 1), y + Math.cos(a) * (d + 1), .6) && !this.keep(x + Math.sin(a) * (d + 1), y + Math.cos(a) * (d + 1))) d++; if (Math.abs(Sim.norm(a - wind)) < 50 * D) d *= .4; if (d > best) { best = d; dir = a; } } return dir; },
      solid,
      // czy w tym miejscu zmieści się boja: r metrów wolnej wody dookoła
      roomy(x, y, r) { if (this.hit(x, y, r)) return false; for (let i = 0; i < 16; i++) if (this.keep(x + Math.sin(i * D * 22.5) * r, y + Math.cos(i * D * 22.5) * r)) return false; return !this.keep(x, y); },
      // do zdjęć z góry: ukryj to, co porusza się razem z łódką
      still(on) { sm.visible = wake.visible = !on; if (on) waterMat.uniforms.s.value.forEach(v => v.w = 0); const s = waterMat.uniforms.sun.value; if (on) s.set(0, -1, 0); else s.set(.45, .62, -.4).normalize(); },
      resetWake() { trail.length = 0; },
      update(b, t, dt, cam) {
        sky.position.set(cam.x, 0, cam.z); water.position.set(b.x, 0, -b.y);
        const wd = b.windDir + b.shift, dx = -Math.sin(wd), dz = Math.cos(wd);
        waterMat.uniforms.t.value = t; waterMat.uniforms.w.value.set(-Math.sin(b.windDir), Math.cos(b.windDir)); waterMat.uniforms.k.value = .55 + b.windSpeed * .09 * (b.wild && !b.plamy ? b.gust * b.gust : 1);
        const plamy = Sim.szkwaly(b.plamy, b.air ? b.air.t : b.t).map(p => [p, Math.hypot(p[0] - cam.x, p[1] + cam.z) - p[2]]).sort((p, q) => p[1] - q[1]); waterMat.uniforms.s.value.forEach((v, i) => plamy[i] ? v.set(plamy[i][0][0], -plamy[i][0][1], plamy[i][0][2], plamy[i][0][3]) : v.set(0, 0, 1, 0));
        sun.target.position.set(b.x, 1, -b.y); sun.position.set(b.x + 6.5, 10, -b.y - 6);
        pts.forEach((q, i) => {
          q[0] += dx * b.windSpeed * q[2] * dt; q[1] += dz * b.windSpeed * q[2] * dt;
          const w = (v, c) => c - 30 + (((v - c + 30) % 60) + 60) % 60, X = w(q[0], b.x), Z = w(q[1], -b.y);
          const life = Math.sin((t * .35 * q[2] + i * .37) % 1 * Math.PI);
          M.position.set(X, .06, Z); M.rotation.set(-Math.PI / 2, -wd, 0); M.scale.set(1, .2 + life, 1); if (life < .05) M.scale.set(0, 0, 0); M.updateMatrix(); sm.setMatrixAt(i, M.matrix);
        }); sm.instanceMatrix.needsUpdate = true;
        if ((wt += dt) > .12) { wt = 0; trail.unshift([b.x - Math.sin(b.h) * 1.15, -b.y + Math.cos(b.h) * 1.15, b.h, Math.max(0, b.u)]); if (trail.length > NW) trail.pop(); }
        for (let i = 0; i < NW; i++) {
          const s = i ? trail[Math.min(i, trail.length) - 1] || [b.x, -b.y, b.h, 0] : [b.x - Math.sin(b.h) * 1.1, -b.y + Math.cos(b.h) * 1.1, b.h, Math.max(0, b.u)], w = .36 + i * .022, c = Math.cos(s[2]) * w, d = Math.sin(s[2]) * w;
          wp.set([s[0] - c, .045, s[1] - d, s[0] + c, .045, s[1] + d], i * 6); wa[i * 2] = wa[i * 2 + 1] = i > trail.length ? 0 : (1 - i / (NW - 1)) * Math.min(.42, s[3] * .2);
        }
        wg.attributes.position.needsUpdate = wg.attributes.a.needsUpdate = true;
      }
    };
  }
  window.World = { makeBoat, makeBuoy, makeWorld };
})();
