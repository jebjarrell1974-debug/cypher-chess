// Everything drawn in 3D. Knows nothing about rules: the game tells it what to show.
const Scene = (() => {
  const T = THREE, cv = document.getElementById('view');
  const gl = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'low-power' });
  gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap; gl.outputEncoding = T.sRGBEncoding;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(32, 1, 1, 90);
  const hemi = new T.HemisphereLight('#ffffff', '#77686a', .55), sun = new T.DirectionalLight('#fff1da', .82);
  sun.position.set(-6, 13, 5); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 2, far: 30 }); sun.shadow.bias = -.0015; sun.shadow.normalBias = .02;
  scene.add(hemi, sun);
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let dirty = true, anims = [], pad = { top: 70, bottom: 80 }, board = null, marks = new T.Group(), army = new T.Group(); scene.add(marks, army);
  const col = c => new T.Color(c).convertSRGBToLinear();
  const mat = (c, o = {}) => new T.MeshStandardMaterial({ color: col(c), roughness: .75, flatShading: false, ...o });
  const at = s => new T.Vector3((s & 7) - 3.5, 0, 3.5 - (s >> 3));
  const seeded = n => () => ((n = Math.imul(n ^ n >>> 15, 2246822507) + 0x9e3779b9 | 0) >>> 0) / 4294967296;

  // ---- pieces ----
  const prof = {
    1: [[0, .0], [.3, 0], [.3, .07], [.24, .12], [.13, .2], [.1, .38], [.17, .42], [.1, .45]], 2: [[0, 0], [.34, 0], [.34, .08], [.28, .15], [.22, .22], [.2, .27], [0, .27]],
    3: [[0, 0], [.33, 0], [.33, .08], [.26, .15], [.14, .26], [.1, .5], [.21, .55], [.11, .6], [.21, .72], [.2, .82], [.12, .98], [.03, 1.08], [0, 1.09]],
    4: [[0, 0], [.35, 0], [.35, .09], [.28, .16], [.2, .25], [.18, .55], [.27, .62], [.27, .82], [.19, .82], [.19, .74], [0, .74]],
    5: [[0, 0], [.37, 0], [.37, .09], [.29, .17], [.16, .3], [.11, .7], [.21, .76], [.13, .8], [.25, 1.04], [.16, 1.0], [.07, 1.08], [.08, 1.14], [0, 1.18]],
    6: [[0, 0], [.38, 0], [.38, .09], [.3, .17], [.18, .3], [.13, .74], [.24, .8], [.15, .84], [.23, 1.06], [.1, 1.12], [0, 1.12]]
  };
  const lathe = k => new T.LatheGeometry(prof[k].map(([x, y]) => new T.Vector2(x, y)), 28), G = {};
  for (const k in prof) G[k] = lathe(k);
  G.ball = new T.SphereGeometry(.17, 20, 14); G.ring = new T.TorusGeometry(.36, .045, 8, 32); G.ring.rotateX(Math.PI / 2);
  { const s = new T.Shape(); [[-.2, 0], [.2, 0], [.17, .2], [.1, .34], [.27, .36], [.33, .46], [.28, .56], [.12, .68], [.08, .8], [.01, .7], [-.12, .64], [-.21, .45], [-.24, .22]].forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); G.horse = new T.ExtrudeGeometry(s, { depth: .14, bevelEnabled: true, bevelSize: .035, bevelThickness: .05, bevelSegments: 2 }); G.horse.translate(0, .24, -.07); }
  G.barV = new T.BoxGeometry(.07, .24, .07); G.barH = new T.BoxGeometry(.2, .07, .07); G.slit = new T.BoxGeometry(.05, .26, .46); G.dot = new T.SphereGeometry(.06, 12, 8); G.tooth = new T.BoxGeometry(.1, .11, .1);
  const M = { 1: mat('#f3e0b5', { roughness: .45 }), '-1': mat('#40335f', { roughness: .4 }), cut1: mat('#8a6a35'), 'cut-1': mat('#b9a7e6') };
  const tier = l => l >= 10 ? '#ff5a36' : l >= 7 ? '#f2b632' : l >= 4 ? '#b9c4d6' : l >= 2 ? '#b9743c' : null, ringM = {};
  function piece(kind, side, level) {
    const g = new T.Group(), k = Math.abs(kind), add = (geo, y = 0, x = 0, z = 0) => { const m = new T.Mesh(geo, M[side]); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
    add(G[k]); if (k === 1) add(G.ball, .57); if (k === 3) { add(G.dot, 1.12); const c = new T.Mesh(G.slit, M['cut' + side]); c.position.set(.09, .86, 0); c.rotation.z = -.5; c.scale.z = .8; g.add(c); } if (k === 2) add(G.horse).rotation.y = side > 0 ? .5 : .5;
    if (k === 4) for (let i = 0; i < 6; i++) add(G.tooth, .87, Math.cos(i * 1.047) * .22, Math.sin(i * 1.047) * .22);
    if (k === 6) { add(G.barV, 1.24); add(G.barH, 1.27); }
    const c = side > 0 && k && tier(level); if (c) { const r = new T.Mesh(G.ring, ringM[c] = ringM[c] || mat(c, { roughness: .3, metalness: .35, emissive: col(c), emissiveIntensity: .25 })); r.position.y = .06; g.add(r); }
    g.scale.set(1.08, 1.12, 1.08); return g;
  }

  // ---- terrain ----
  const mesh = (g, geo, m, x, y, z, s = 1) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); if (s.length) o.scale.set(...s); else o.scale.setScalar(s); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  let kit = null;
  function makeKit(tile) {
    const flat = { flatShading: true, roughness: .9 };
    return {
      sand: { a: new T.BoxGeometry(.98, .1, .98), m: mat('#e2a03f', { roughness: 1 }), n: mat('#ffd98a', { roughness: 1 }), b: new T.TorusGeometry(.22, .03, 6, 20, 2.2), g: mat('#4d8b4a', { roughness: .9 }), c: new T.CylinderGeometry(.075, .085, .62, 10), d: new T.CylinderGeometry(.05, .05, .22, 8) },
      rock: { a: new T.IcosahedronGeometry(.4, 0), m: mat('#6e7482', flat), n: mat('#f4f6fa', flat), b: new T.ConeGeometry(.42, .9, 5) },
      forest: { a: new T.ConeGeometry(.24, .5, 7), m: mat('#2f6b35', flat), n: mat('#5b3d22', flat), b: new T.CylinderGeometry(.05, .06, .2, 6) },
      water: { a: new T.BoxGeometry(.98, .1, .98), m: mat('#2b8ac6', { roughness: .15, metalness: .1 }), n: mat('#bfe6f7', { roughness: .3 }), b: new T.TorusGeometry(.2, .014, 5, 28) },
      snow: { a: new T.SphereGeometry(.46, 16, 8, 0, 6.3, 0, 1.57), m: mat('#ffffff', { roughness: .95 }), n: mat('#8fd0ee', { flatShading: true, roughness: .15, transparent: true, opacity: .92 }), b: new T.ConeGeometry(.15, .8, 5) },
      lava: { a: new T.BoxGeometry(.98, .1, .98), m: mat('#ff5a1f', { emissive: col('#ff4a10'), emissiveIntensity: .75, roughness: .5 }), n: mat('#33211f', flat), b: new T.IcosahedronGeometry(.17, 0) }
    }[tile];
  }
  function feature(tile, r, outside) {
    const g = new T.Group(), k = kit, j = a => (r() - .5) * a, PI2 = -Math.PI / 2;
    if (tile === 'sand') {
      if (outside) mesh(g, new T.CylinderGeometry(.75, .75, .04, 24), k.m, 0, .02, 0); else mesh(g, k.a, k.m, 0, -.03, 0);
      for (const [x, z] of [[-.22, .34], [.18, .4], [-.2, .05], [.25, .12], [-.2, -.24]]) mesh(g, k.b, k.n, x, .02, z, [1, .5, 1]).rotation.set(PI2, 0, .47);
      mesh(g, k.c, k.g, .12, .31, -.16); for (const [x, y] of [[-.05, .36], [.29, .44]]) { mesh(g, k.d, k.g, x, y + .08, -.16); mesh(g, k.d, k.g, (x + .12) / 2, y, -.16, [.9, .8, .9]).rotation.z = Math.PI / 2; }
    }
    if (tile === 'rock') { const p = mesh(g, k.b, k.m, j(.1), .42, -.08); p.rotation.y = r() * 3; const c = mesh(g, k.b, k.n, p.position.x, .73, -.08, [.36, .32, .36]); c.rotation.y = p.rotation.y; for (const [x, z] of [[-.27, .22], [.27, .2], [.02, .32]]) mesh(g, k.a, k.m, x, .1, z, .4 + r() * .15).rotation.set(r() * 3, r() * 3, 0); }
    if (tile === 'forest') for (const [x, z] of [[-.23, -.2], [.23, -.16], [0, .05], [-.24, .26], [.25, .27]]) { const s = .8 + r() * .35; mesh(g, k.b, k.n, x, .1, z); mesh(g, k.a, k.m, x, .38 * s, z, s); mesh(g, k.a, k.m, x, .62 * s, z, s * .72); }
    if (tile === 'water') { if (outside) mesh(g, new T.CylinderGeometry(.7, .7, .04, 24), k.m, 0, .02, 0); else mesh(g, k.a, k.m, 0, -.03, 0); for (const [x, z, s] of [[-.14, .1, 1], [-.14, .1, .5], [.24, -.22, .6]]) mesh(g, k.b, k.n, x, .035, z, s).rotation.x = PI2; }
    if (tile === 'snow') { if (!outside) mesh(g, new T.BoxGeometry(.98, .1, .98), k.n, 0, -.03, 0); mesh(g, k.a, k.m, 0, 0, .1, [1, .5, .8]); for (const [x, z, s, t] of [[0, -.12, 1, 0], [-.24, .02, .65, .3], [.25, 0, .72, -.28], [.08, .24, .42, -.1]]) mesh(g, k.b, k.n, x, .38 * s, z, s).rotation.z = t; }
    if (tile === 'lava') { if (outside) mesh(g, new T.CylinderGeometry(.6, .6, .04, 18), k.m, 0, .02, 0); else mesh(g, k.a, k.m, 0, -.03, 0); for (const [x, z] of [[-.34, -.32], [.33, -.28], [-.3, .34], [.36, .3], [.05, -.05]]) mesh(g, k.b, k.n, x, .04, z, .8 + r() * .5).rotation.set(r() * 3, r() * 3, 0); }
    return g;
  }
  function drop(o) { if (!o) return; scene.remove(o); o.traverse(m => { if (m.geometry) m.geometry.dispose(); if (m.material) m.material.dispose(); }); }
  function land(w) {
    drop(board); board = new T.Group(); kit = makeKit(w.tile); const r = seeded(w.id.length * 97 + w.blocks[0]);
    scene.background = col(w.ground); document.body.style.background = w.ground;
    const ground = new T.Mesh(new T.CircleGeometry(40, 40), mat(w.ground, { roughness: 1 })); ground.rotation.x = -Math.PI / 2; ground.position.y = -.42; ground.receiveShadow = true; board.add(ground);
    const rim = new T.Mesh(new T.BoxGeometry(8.5, .4, 8.5), mat(w.rim)); rim.position.y = -.23; rim.castShadow = rim.receiveShadow = true; board.add(rim);
    const box = new T.BoxGeometry(1, .12, 1), sets = [[], []]; for (let s = 0; s < 64; s++) if (!(w.blocks.includes(s) && ['water', 'lava', 'sand', 'snow'].includes(w.tile))) sets[((s & 7) + (s >> 3)) % 2].push(s);
    sets.forEach((l, i) => { const im = new T.InstancedMesh(box, mat(i ? w.light : w.dark), l.length); l.forEach((s, n) => im.setMatrixAt(n, new T.Matrix4().setPosition(at(s).setY(-.06)))); im.receiveShadow = true; board.add(im); });
    for (const s of w.blocks) { const f = feature(w.tile, r, false); f.position.copy(at(s)); board.add(f); }
    for (let i = 0; i < 46; i++) { const a = r() * 6.283, d = 6.4 + r() * 9, f = feature(w.tile, r, true); f.position.set(Math.cos(a) * d, -.42, Math.sin(a) * d); if (Math.max(Math.abs(f.position.x), Math.abs(f.position.z)) < 5.2) continue; f.scale.setScalar(.9 + r() * 1.1); f.rotation.y = r() * 6; board.add(f); }
    scene.add(board); dirty = true;
  }

  // ---- marks ----
  const flatG = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), dotG = new T.CircleGeometry(.16, 24).rotateX(-Math.PI / 2), hitG = new T.RingGeometry(.38, .48, 32).rotateX(-Math.PI / 2);
  const mm = (c, o) => new T.MeshBasicMaterial({ color: col(c), transparent: true, opacity: o, depthWrite: false }), MK = { last: mm('#ffd84a', .5), sel: mm('#2b9df4', .62), check: mm('#e8261a', .7), dot: mm('#0f5fc2', .95), hit: mm('#d8230f', .95) };
  MK.dot.depthTest = MK.hit.depthTest = false;
  function mark(list) { marks.clear(); for (const [s, k] of list) { const o = new T.Mesh(k === 'dot' ? dotG : k === 'hit' ? hitG : flatG, MK[k]); o.position.copy(at(s)).setY(k === 'dot' || k === 'hit' ? .03 : .012); o.renderOrder = k === 'dot' || k === 'hit' ? 5 : 1; marks.add(o); } dirty = true; }

  // ---- movement ----
  function tween(ms, step) { return new Promise(done => { if (still || document.hidden) { step(1); dirty = true; return done(); } anims.push({ t0: performance.now(), ms, step, done }); dirty = true; }); }
  const ease = t => t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
  function slide(o, s, hop) { const a = o.position.clone(), b = at(s), d = a.distanceTo(b); return tween(180 + d * 45, t => { o.position.lerpVectors(a, b, ease(t)); o.position.y = Math.sin(Math.PI * t) * (hop ? .9 : .12); }); }
  function fall(o) { return tween(260, t => { o.scale.setScalar(Math.max(.001, 1 - t)); o.rotation.z = t * 1.2; if (t === 1) army.remove(o); }); }

  // ---- camera ----
  function fit() {
    const w = innerWidth, h = innerHeight, tilt = 58 * Math.PI / 180, dir = new T.Vector3(0, Math.sin(tilt), Math.cos(tilt)), wide = w >= 900 ? pad.right || 0 : 0;
    gl.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); gl.setSize(w, h, false); cam.aspect = w / h; cam.clearViewOffset();
    const fw = w - wide, fh = Math.max(180, h - pad.top - pad.bottom), pts = []; for (const x of [-4.25, 4.25]) for (const z of [-4.25, 4.25]) for (const y of [-.3, z < 0 ? 1.2 : .3]) pts.push([x, y, z]);
    let lo = 6, hi = 80, box; for (let i = 0; i < 24; i++) { const d = (lo + hi) / 2; cam.position.copy(dir).multiplyScalar(d); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(); cam.updateProjectionMatrix(); const q = pts.map(p => new T.Vector3(...p).project(cam)); const X = q.map(p => p.x * w / 2), Y = q.map(p => -p.y * h / 2); box = [Math.min(...X), Math.max(...X), Math.min(...Y), Math.max(...Y)]; if (box[1] - box[0] > fw - 12 || box[3] - box[2] > fh - 8) lo = d; else hi = d; }
    cam.setViewOffset(w, h, wide / 2, (box[2] + box[3]) / 2 - (pad.top + fh / 2 - h / 2), w, h); dirty = true;
  }
  addEventListener('resize', fit);
  const ray = new T.Raycaster(), plane = new T.Plane(new T.Vector3(0, 1, 0), 0);
  // What did a tap touch? The square under the finger, how central the tap was, and the piece drawn there.
  function pick(x, y) {
    ray.setFromCamera(new T.Vector2(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), cam); const p = ray.ray.intersectPlane(plane, new T.Vector3()); let sq = -1, off = 9;
    if (p) { const f = Math.floor(p.x + 4), r = Math.floor(4 - p.z); if (f >= 0 && f < 8 && r >= 0 && r < 8) { sq = r * 8 + f; off = Math.hypot(p.x - (f - 3.5), p.z - (3.5 - r)); } }
    const h = ray.intersectObjects(army.children, true)[0]; let o = h && h.object; while (o && o.parent !== army) o = o.parent; return { sq, off, obj: o || null };
  }
  // iPhones and some Androids can drop the 3D context when memory is low; redraw when it returns.
  cv.addEventListener('webglcontextlost', e => e.preventDefault()); cv.addEventListener('webglcontextrestored', () => { dirty = true; });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { dirty = true; if (gl.getContext().isContextLost()) setTimeout(() => gl.getContext().isContextLost() && location.reload(), 1500); } });
  (function frame(now) { requestAnimationFrame(frame); if (anims.length) { dirty = true; anims = anims.filter(a => { const t = Math.min(1, Math.max(0, (now - a.t0) / a.ms)); a.step(t); if (t < 1) return true; a.done(); return false; }); } if (dirty) { dirty = false; gl.render(scene, cam); } })(performance.now());
  return { land, piece, army, at, mark, slide, fall, pick, fit, pad, redraw: () => { dirty = true; }, canvas: cv, screen: s => { const v = at(s).project(cam); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; } };
})();
