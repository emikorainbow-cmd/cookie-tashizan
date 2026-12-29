// 立体の おみせ（three.js r147, MIT License）。絵は img/ にある（Gemini で作った絵を切り抜いたもの）
const World = (() => {
  const T = THREE, cv = document.getElementById('cv');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  T.ColorManagement.legacyMode = false;
  let R = null;
  try { R = new T.WebGLRenderer({ canvas: cv, antialias: true }); } catch (e) { cv.hidden = true; }
  const scene = new T.Scene(); scene.background = new T.Color('#e9cda6');
  const cam = new T.PerspectiveCamera(34, 1, .1, 120);
  const mat = (c, r = .75, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: r, envMapIntensity: .32, ...o });
  const M = (g, m, x = 0, y = 0, z = 0, p = scene) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
  const ball = new T.SphereGeometry(1, 28, 20);
  const box = (w, h, d) => new T.BoxGeometry(w, h, d);
  const S = (m, x, y, z, sx, sy, sz, p) => { const o = M(ball, m, x, y, z, p); o.scale.set(sx, sy ?? sx, sz ?? sx); return o; };

  if (R) {
    R.outputEncoding = T.sRGBEncoding; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
    const e = new T.Scene(); e.background = new T.Color('#e8d6c0');
    const lamp = new T.Mesh(box(6, .2, 3), new T.MeshBasicMaterial({ color: '#fff' })); lamp.material.color.setScalar(5); lamp.position.y = 5; e.add(lamp);
    scene.environment = new T.PMREMGenerator(R).fromScene(e, .04).texture;
  }
  scene.add(new T.HemisphereLight('#fff6e8', '#d8a878', .5));
  const sun = new T.DirectionalLight('#fff1d6', .78); sun.position.set(-7, 13, 9); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, far: 45 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03;
  scene.add(sun);

  // 絵を よみこむ
  const man = new T.LoadingManager(), loader = new T.TextureLoader(man);
  const tex = (n, f) => { const t = loader.load(ART[n], f); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t; };
  const prog = document.getElementById('load');
  man.onProgress = (_, a, b) => { prog.firstElementChild.style.width = a / b * 100 + '%'; };
  man.onLoad = () => { prog.hidden = true; };
  man.onError = () => { prog.hidden = true; };
  // おみせの 絵は うしろ いちめんに はる
  let shopW = 0, shopH = 0; const shop = tex('shop', t => { shopW = t.image.width; shopH = t.image.height; scene.background = shop; backdrop(); });
  // edge: 台の おくの ふちが がめんの 上から なんわりの ところに あるか
  let edge = .5;
  function backdrop() {
    if (!shopW) return; const w = innerWidth, h = innerHeight, row = .6;               // 絵の 6わりの たかさを 台の ふちに あわせる
    const sc = Math.max(w / shopW, edge * h / row / shopH), sw = shopW * sc, sh = shopH * sc;
    const x0 = Math.min(sw - w, Math.max(0, sw * .42 - w / 2)), y0 = Math.min(Math.max(0, sh * row - edge * h), Math.max(0, sh - h));
    shop.repeat.set(w / sw, h / sh); shop.offset.set(x0 / sw, 1 - (y0 + h) / sh);
  }
  const white = mat('#ece2d6', .4);
  const woodT = tex('wood'); woodT.wrapS = woodT.wrapT = T.MirroredRepeatWrapping;
  const top = M(box(1, .5, 1), new T.MeshStandardMaterial({ map: woodT, color: '#e9ddd2', roughness: .55, envMapIntensity: .35 }), 0, -.27, 1);

  // クッキー
  const doughM = mat('#e0b377', .85);
  const body = new T.LatheGeometry([[0, 0], [.33, 0], [.385, .04], [.395, .09], [.375, .14], [.3, .17], [0, .17]].map(p => new T.Vector2(...p)), 40);
  // 絵を はる まるい 面。まんなかが すこし もりあがる
  const face = new T.CircleGeometry(.43, 48); { const g = new T.PlaneGeometry(.86, .86, 14, 14), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, .045 * Math.max(0, 1 - (p.getX(i) ** 2 + p.getY(i) ** 2) / .185)); g.rotateX(-Math.PI / 2); g.computeVertexNormals(); face.copy(g); }
  const iceM = { A: 'cookieA', B: 'cookieB' }; for (const k in iceM) iceM[k] = new T.MeshStandardMaterial({ map: tex(iceM[k]), color: '#f1e9e2', alphaTest: .5, roughness: .5, envMapIntensity: .22 });
  function cookie(k) { const g = new T.Group(); M(body, doughM, 0, 0, 0, g); M(face, iceM[k], 0, .165, 0, g).receiveShadow = false; return g; }

  // どうぶつ
  // 絵の 人形：たいらな 絵を いつも 画面に まっすぐ むける。横を むかせたり のばしたり すると 細く ゆがむので、うごきは かたむき・とぶ・よこずれ だけ
  const JOY = { bear: 1, rabbit: 1.2, chick: 1.22, cat: 1.22, frog: 1.22, pig: 1.22 }; // バンザイの ときの たかさ
  function animal(kind, h, dy = 0) {
    const g = new T.Group(), geo = new T.PlaneGeometry(1, 1);
    geo.translate(0, .5, 0);
    const m = new T.Mesh(geo, new T.MeshBasicMaterial({ transparent: true, alphaTest: .04, side: T.DoubleSide })); g.add(m);
    // ふだんの 絵と、バンザイの 絵（Y）を もちかえる
    const size = (t, k) => { if (t.image) m.scale.set(h * k * t.image.width / t.image.height, h * k, 1); };
    const calmT = tex(kind, t => size(t, 1)), joyT = tex(kind + 'Y'); let joy = false; g.cheer = 0;
    g.face = on => { if (on === joy || (on && !joyT.image)) return; joy = on; m.material.map = on ? joyT : calmT; size(m.material.map, on ? JOY[kind] : 1); };
    m.material.map = calmT; m.position.y = dy; m.scale.set(h, h, 1);
    // くるっと 回るときだけ、ふくらみの ある 人形（まえ＝バンザイの 絵、うしろ＝うしろ姿の 絵）に もちかえる。形は mawaru.js
    const D = window.MAWARU && MAWARU[kind], plush = new T.Group(), frontT = D && tex(kind + 'F'), backT = D && tex(kind + 'B'); plush.visible = false; g.add(plush); g.plush = plush;
    if (D) {
      const u16 = b => new Uint16Array(Uint8Array.from(atob(b), c => c.charCodeAt(0)).buffer), P = u16(D.p), n = P.length / 3, tri = new T.BufferAttribute(u16(D.t), 1);
      for (const s of [1, -1]) {
        const pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), q = new T.BufferGeometry();
        for (let i = 0; i < n; i++) { const x = P[i * 3] / 65535, y = P[i * 3 + 1] / 65535; pos.set([(x - .5) * D.a, y, s * P[i * 3 + 2] / 65535], i * 3); uv.set([x, y], i * 2); }
        q.setAttribute('position', new T.BufferAttribute(pos, 3)); q.setAttribute('uv', new T.BufferAttribute(uv, 2)); q.setIndex(tri);
        plush.add(new T.Mesh(q, new T.MeshBasicMaterial({ map: s > 0 ? frontT : backT, side: T.DoubleSide })));
      }
      plush.scale.setScalar(h * JOY[kind]);
    }
    g.kind = kind; g.wide = h * JOY[kind] * (D ? D.a : .75); g.high = h * JOY[kind]; g.canTurn = () => !!(D && joyT.image && frontT.image && backT.image);
    g.doll = m; g.hop = 0; g.t0 = Math.random() * 6; return g;
  }
  const boss = animal('bear', 4.1); scene.add(boss);
  const tall = { rabbit: 4, chick: 3.2, cat: 3.3, frog: 3, pig: 3.2 }, kinds = Object.keys(tall), guests = kinds.map(k => { const g = animal(k, tall[k]); g.visible = false; g.position.set(14, 0, -3); scene.add(g); return g; });
  let guest = null, leaving = null, gi = Math.floor(Math.random() * 5), look = 'home';

  // はこ と おさら
  const inner = mat('#f0dfcc', .8), rim = mat('#e88aa0', .55), hole = mat('#cf9a86', .95), glowM = mat('#fff27a', .5, { emissive: '#ffc400', emissiveIntensity: .7 });
  const P = .92;
  function crate() {
    const g = new T.Group(); M(box(P * 5 + .3, .1, P * 2 + .3), inner, 0, .03, 0, g);
    for (const s of [-1, 1]) { M(box(P * 5 + .5, .42, .14), rim, 0, .2, s * (P + .19), g); M(box(.14, .42, P * 2 + .3), rim, s * (P * 2.5 + .19), .2, 0, g); }
    M(box(P * 5 + .2, .13, .05), rim, 0, .12, 0, g); for (let i = -1.5; i < 2; i++) M(box(.05, .13, P * 2 + .2), rim, i * P, .12, 0, g);
    g.holes = []; for (let i = 0; i < 10; i++) { const h = M(new T.CylinderGeometry(.3, .3, .02, 28), hole, (i % 5 - 2) * P, .09, (i < 5 ? -.5 : .5) * P, g); h.castShadow = false; g.holes.push(h); }
    scene.add(g); return g;
  }
  const crates = [crate(), crate()];
  const tray = M(box(1, .1, 1), mat('#ece2d6', .4), 0, .04, 3);
  let nOut = 9, list = [], packed = [], loose = [], nBox = 1, L = null, showTray = true, full = [0, 0];

  const hero = [];
  { const c = [[-1.500, 1.2, 'A'], [-.75, 1.5, 'B'], [0, 1.15, 'A'], [.8, 1.5, 'B'], [1.5, 1.2, 'A']]; for (const [x, z, k] of c) { const g = cookie(k); g.scale.setScalar(1.25); g.position.set(x, .12, z); g.rotation.y = x; scene.add(g); hero.push(g); }
    const p = M(new T.CylinderGeometry(2.5, 2.2, .12, 48), white, 0, .03, 1.3); p.scale.z = .5; hero.push(p); }

  // スマホ（たて向き）の おきかた。はこは たてに つみ、てんちょうと お客さんは あいている たかさの ぶん 大きくする。index.html の @media と おなじ じょうけん
  const phoneQ = matchMedia('(max-width:700px) and (orientation:portrait)');
  // パソコン・よこむきタブレット。みぎに しきと もじ、ひだりを ぜんぶ おみせに する。index.html の @media と おなじ じょうけん
  const wideQ = matchMedia('(min-width:900px) and (min-height:561px) and (min-aspect-ratio:5/4)');
  function wide(asp, tall) {
    const t = Math.tan(17 * Math.PI / 180), home = look === 'home', two = nBox === 2 && !tall && !home, pitch = home ? .34 : .5, s = Math.sin(pitch), c = Math.cos(pitch), pair = !home && !!guest, K = home ? 1.35 : two ? 1.75 : 1.5;
    const x = pair ? (two ? 2.6 : 2.1) : 0, z = home ? 2.7 : L.t[1] + L.rows * P / 2 + .15, half = two ? 5.35 : pair ? 3.8 : 2.7, by = -1.05 - (K - 1) * .9;
    const y = by + 4.1 * K + .15, a = y * c + 1.5 * s, wa = y * s - 1.5 * c, b = -z * s, wb = z * c;
    const d = Math.max((a - b + t * (wa + wb)) / 2 / t, half / (t * asp) + wb), up = (a - t * (d - wa) + b + t * (d - wb)) / 2;
    boss.home = [-x, by, -1.5]; L.guest = [x + .1, by + .25, -1.5]; KK = K;
    aimGoal.set(0, up * c, -up * s); goal.set(0, up * c + s * d, -up * s + c * d);
  }
  function phone(asp) {
    const t = Math.tan(17 * Math.PI / 180), home = look === 'home', pitch = home ? .3 : nBox === 2 ? .6 : .56, s = Math.sin(pitch), c = Math.cos(pitch), pair = !home && !!guest;
    const z = home ? 2.55 : L.t[1] + L.rows * P / 2 + .12, half = home ? 2.55 : 2.62, by = home ? -.75 : -1.05, x = pair ? 1.5 : 0;
    let K = 1, d, up;
    for (const k of [1.5, 1.4, 1.3, 1.2, 1.1, 1, .92]) {               // 入る なかで いちばん 大きい もの
      if (pair && k > 1.1) continue; K = k; const y = by + 4.1 * k + .1, a = y * c + 1.5 * s, wa = y * s - 1.5 * c, b = -z * s, wb = z * c;
      const dh = (a - b + t * (wa + wb)) / 2 / t, dw = half / (t * asp) + wb; d = Math.max(dh, dw); up = (a - t * (d - wa) + b + t * (d - wb)) / 2; if (dh <= dw) break;
    }
    boss.home = [-x, by, -1.5]; L.guest = [x + .1, by + .25, -1.5]; KK = K;
    aimGoal.set(0, up * c, -up * s); goal.set(0, up * c + s * d, -up * s + c * d);
  }
  // みんなで おいわいする ときの ならびかた。しゃしんを とる ときの ように、まえに 3にん、うしろの だんに 3にん。まわっても ぶつからない だけ あける
  let KK = 1, fest = 0, spots = {};
  const LINE = [['frog', 'bear', 'pig'], ['chick', 'rabbit', 'cat']];
  function lineUp() {
    const t = Math.tan(17 * Math.PI / 180), dir = aimGoal.clone().sub(goal).normalize(), up = new T.Vector3(0, 1, 0).addScaledVector(dir, -dir.y).normalize(), q = new T.Vector3;
    const at = (y, z) => { q.set(0, y, z).sub(goal); const d = q.dot(dir); return [q.dot(up) / d / t, d * t * cam.aspect]; };   // [がめんの たかさ(-1〜1), よこの ひろさの はんぶん]
    const all = [boss, ...guests], lift = .1, w = Math.max(...all.map(g => g.wide)), h = Math.max(...all.map(g => g.high)), rim = at(0, -1.7)[0];
    for (let s = 1.3; s > .3; s -= .04) {
      const zs = [-2.1, -2.1 - 1.1 * w * s], ys = zs.map((z, i) => { let y = -6; while (at(y, z)[0] < rim) y += .05; return y + (i ? .3 : -.2) * h * s; });   // まえの れつは こしから 上、うしろの れつは だんの 上
      const half = Math.min(at(ys[0], zs[0])[1], at(ys[1], zs[1])[1]) * .98; if (s > .36 && (at(ys[1] + (1 + lift) * h * s + .1, zs[1])[0] > 1 || w * s * 1.5 > half)) continue;
      const gap = Math.min(w * s * 1.3, half - w * s / 2); LINE.forEach((l, i) => l.forEach((k, j) => { spots[k] = { x: (j - 1) * gap, y: ys[i] + (k === 'rabbit' ? lift * h * s : 0), z: zs[i], s }; })); break;
    }
  }
  function layout() {
    const w = innerWidth, h = innerHeight; if (!w || !h) return;
    const el = document.querySelector('.view:not([hidden]) .gap'); if (!el) return; const b = el.getBoundingClientRect();
    const r = { x: b.left, y: b.top, w: Math.max(80, b.width), h: Math.max(80, b.height) };
    const ph = phoneQ.matches, wd = wideQ.matches, tall = nBox === 2 && (ph || r.w / r.h < 1.25), asp = r.w / r.h;
    const two = nBox === 2;
    L = tall ? { b: [[0, -.2], [0, 2.15]], t: [0, 4.500], per: 5 } : { b: two ? [[-2.65, 0], [2.65, 0]] : [[0, 0], [0, 0]], t: [0, two ? 2.35 : 2.6], per: two ? 9 : 5 };
    const rows = L.rows = Math.ceil((ph || wd ? Math.max(1, nOut) : 9) / L.per); if (ph || wd) L.t[1] -= (2 - rows) * P / 2 + (tall ? .1 : 0);
    const depth = L.t[1] + rows * .5 + .5;
    tray.scale.set(L.per * P + .3, 1, rows * P + .15); tray.position.set(0, .04, L.t[1]);
    crates.forEach((c, i) => c.position.set(L.b[i][0], 0, L.b[i][1]));
    const side = asp > 1.25 ? (two ? 3.6 : 2.4) : 1.7;
    boss.home = look === 'home' ? [asp > 1.1 ? -2.9 : -1.7, -.9, -1.6] : [-side, -1.25, -1.5]; L.guest = [side, -.8, -1.5];
    const tw = Math.max(ph || wd ? 44 : 16, 10 * asp * 2), z1 = depth + 16; top.scale.set(tw, 1, z1 + 1.7); top.position.z = (z1 - 1.7) / 2; woodT.repeat.set(tw / 8, (z1 + 1.7) / 8);
    // ひろさに あわせて カメラを さげる
    let W, H, c, pitch;
    if (look === 'home') { W = asp > 1.1 ? 11 : 7.4; H = asp > 1.1 ? 5.4 : 5.9; c = [0, asp > 1.1 ? 1.5 : 1.7, -.6]; pitch = .3; }
    else { W = two && !tall ? 10.8 : 5.7; pitch = tall ? .86 : .68; H = (depth + 1.3) * Math.sin(pitch) + 3.3 * Math.cos(pitch) + .3; c = [0, .55, (depth - 2.4) / 2 - .2]; }
    if (ph) phone(asp); else if (wd) wide(asp, tall); else { KK = 1;
    const t = Math.tan(17 * Math.PI / 180), d = Math.max(H / 2 / t, W / 2 / (t * asp)) + 1;
    goal.set(c[0], c[1] + Math.sin(pitch) * d, c[2] + Math.cos(pitch) * d); aimGoal.set(...c); }
    cam.aspect = asp; cam.setViewOffset(r.w, r.h, -r.x, -r.y, w, h);
    const pr = Math.min(devicePixelRatio || 1, 2), size = w + 'x' + h + 'x' + pr; if (R && size !== drawn) { drawn = size; R.setPixelRatio(pr); R.setSize(w, h, false); }
    // 台の おくの ふちが がめんの どこに くるか
    { const k = cam.clone(); k.position.copy(goal); k.lookAt(aimGoal); k.updateMatrixWorld(); k.updateProjectionMatrix(); edge = Math.min(1, Math.max(.12, (1 - v.set(0, 0, -1.7).project(k).y) / 2)); backdrop(); }
    if (fest <= 0) { boss.scale.setScalar(KK); guests.forEach(g => { if (!(g.par > 0)) g.scale.setScalar(KK); }); }
    if (!ready) { cam.position.copy(goal); aim.copy(aimGoal); ready = true; }
  }
  const goal = new T.Vector3, aim = new T.Vector3, aimGoal = new T.Vector3, v = new T.Vector3; let ready = false, drawn = '';
  const slot = i => { const b = L.b[i < 10 ? 0 : 1], k = i % 10; return [b[0] + (k % 5 - 2) * P, .1, b[1] + (k < 5 ? -.5 : .5) * P]; };
  const tslot = (i, n) => { const per = L.per, row = Math.floor(i / per), rows = L.rows, inRow = Math.min(per, n - row * per); return [L.t[0] + (i % per - (inRow - 1) / 2) * P, .1, L.t[1] + (row - (rows - 1) / 2) * P]; };
  const place = c => { const i = packed.indexOf(c); return i >= 0 ? slot(i) : tslot(c.at, c.of); };
  function add(k, movable) { const g = cookie(k); g.k = k; g.movable = movable; g.fly = 0; list.push(g); scene.add(g); return g; }

  // ふりそそぐ トッピング と、とびだす 星
  const N = 110, cols = ['#ff5d8a', '#ffd02e', '#58bfe0', '#ffffff', '#7cc96b'];
  const starS = new T.Shape(Array.from({ length: 10 }, (_, i) => { const a = i / 10 * Math.PI * 2 + Math.PI / 2, q = i % 2 ? .1 : .22; return new T.Vector2(Math.cos(a) * q, Math.sin(a) * q); }));
  const many = (geo, pal) => { const m = new T.InstancedMesh(geo, new T.MeshStandardMaterial({ roughness: .4, envMapIntensity: .6 }), N); m.visible = false; m.frustumCulled = false; for (let i = 0; i < N; i++) m.setColorAt(i, new T.Color(pal[i % pal.length])); scene.add(m); m.bits = Array.from({ length: N }, () => ({})); m.t = 0; return m; };
  const rain = many(new T.CapsuleGeometry(.06, .22, 4, 8), cols), stars = many(new T.ExtrudeGeometry(starS, { depth: .06, bevelEnabled: false }), ['#ffd02e', '#ffb400', '#ff7fa3', '#fff2b0']);
  // うかぶ ふうせん
  const balloons = Array.from({ length: 12 }, (_, i) => { const g = new T.Group(), c = mat(['#ff5d8a', '#ffc52e', '#58bfe0', '#7cc96b', '#b98be0', '#ff9a4d'][i % 6], .18, { envMapIntensity: .9 }); S(c, 0, 0, 0, .42, .52, .42, g); const k = M(new T.ConeGeometry(.09, .14, 12), c, 0, -.56, 0, g); k.castShadow = false; M(new T.CylinderGeometry(.012, .012, 1.3, 6), white, 0, -1.25, 0, g); g.visible = false; scene.add(g); return g; });
  const d3 = new T.Object3D;

  const TURN = 1.7, front = new T.Vector3(0, 0, 1), upward = new T.Vector3(0, 1, 0), tilt = new T.Quaternion, turn = new T.Quaternion;
  function pose(g, t, dt) {
    g.cheer = Math.max(0, g.cheer - dt); g.face(g.cheer > 0);
    g.hop = Math.max(0, g.hop - dt); const up = g.hop > 0 ? Math.abs(Math.sin(g.hop * 7)) * .55 : 0;
    const m = g.doll, w = calm ? 0 : 1; g.y = up * (fest > 0 ? .5 : 1) - (g.cheer > 0 && fest <= 0 ? g === boss ? .25 : .5 : 0); m.userData.h = m.userData.h || 0;
    tilt.setFromAxisAngle(front, w * Math.sin(t * 1.3 + g.t0) * .025 + (g.hop > 0 ? w * Math.sin(g.hop * 14) * .06 : 0)); m.quaternion.copy(cam.quaternion).multiply(tilt);
    g.spin = Math.max(0, (g.spin || 0) - dt); const p = 1 - g.spin / TURN, on = g.spin > 0 && p >= 0 && g.cheer > 0 && g.canTurn(); m.visible = !on; g.plush.visible = on;   // 2かい まわって、さいごは ゆっくり 正面に もどる。横向きの ところは はやめに 通る
    if (on) { const r = (1 - (1 - p) ** 2.2) * Math.PI * 4; turn.setFromAxisAngle(upward, r - .25 * Math.sin(2 * r)); g.plush.quaternion.copy(m.quaternion).multiply(turn); }
  }
  let last = 0;
  function frame(ms) {
    const t = ms / 1000, dt = Math.min(.05, t - last || .016); last = t; const k = calm ? 1 : 1 - Math.exp(-dt * 4);
    cam.position.lerp(goal, k); aim.lerp(aimGoal, k); cam.lookAt(aim);
    for (const c of list) {
      const p = place(c); if (c.new) { c.position.set(p[0], c.drop ? 6 : p[1], p[2]); c.new = false; }
      const f = calm ? 1 : 1 - Math.exp(-dt * 9), far = Math.hypot(p[0] - c.position.x, p[2] - c.position.z);
      c.position.x += (p[0] - c.position.x) * f; c.position.z += (p[2] - c.position.z) * f;
      const y = p[1] + Math.min(1.3, far * .55); c.position.y += (y - c.position.y) * Math.min(1, f * 1.6);
      c.pop = Math.max(0, (c.pop || 0) - dt * 3); const s = 1 + Math.sin(c.pop * Math.PI) * .28; c.scale.setScalar(s);
      if (c.dance !== undefined) { c.dance += dt; const d = c.dance, on = d > 0 && d < 1.3, u = on ? d % .65 / .65 : 0; c.children[0].position.y = Math.sin(u * Math.PI) * .75; c.children[1].position.y = .165 + Math.sin(u * Math.PI) * .75; c.rotation.y = on ? d / 1.3 * Math.PI * 2 : 0; if (d >= 1.3) delete c.dance; }
    }
    // おいわいの あいだは ならぶ ばしょへ、おわったら もとの ばしょへ
    fest = Math.max(0, fest - dt); const f = calm ? 1 : 1 - Math.exp(-dt * 8), on = fest > .55;
    const go = (g, h, e) => { const q = on ? spots[g.kind] : { x: h[0], y: h[1], z: h[2], s: KK }; g.base = g.base || new T.Vector3(...h); g.base.y += (q.y - g.base.y) * (fest > 0 ? f : 1); g.position.x += (q.x - g.position.x) * e; g.position.z += (q.z - g.position.z) * e; g.scale.setScalar(g.scale.x + (q.s - g.scale.x) * e); };
    go(boss, boss.home, fest > 0 ? f : k); pose(boss, t, dt); boss.position.y = boss.base.y + boss.y;
    if (guest) { go(guest, L.guest, fest > 0 ? f : k); pose(guest, t, dt); guest.position.y = guest.base.y + guest.y + (calm || fest > 0 ? 0 : Math.abs(Math.sin(guest.position.x * 2)) * Math.min(.3, Math.abs(L.guest[0] - guest.position.x) * .3)); }
    if (leaving) { leaving.position.x += dt * 11; pose(leaving, t, dt); if (leaving.position.x > 16) { leaving.visible = false; leaving = null; } }
    crates.forEach((c, i) => { full[i] = Math.max(0, full[i] - dt); const s = full[i] > 0 ? 1 + Math.sin(full[i] * 12) * .025 : 1; c.scale.set(s, 1, s); });
    for (const m of [rain, stars]) if (m.t > 0) {
      m.t -= dt; m.bits.forEach((b, i) => { b.vy -= dt * b.g; b.x += b.vx * dt; b.z += b.vz * dt; b.y += b.vy * dt; if (b.y < .06 && b.z > -1.6) { b.y = .06; b.vx = b.vz = b.vy = 0; b.g = 0; }
        const s = Math.min(1, m.t * 1.6), fly = b.y > .061; d3.position.set(b.x, b.y, b.z); d3.rotation.set(fly ? b.a + t * b.r : 1.57, fly ? b.a : 0, fly ? t * b.r : b.a); d3.scale.setScalar(s); d3.updateMatrix(); m.setMatrixAt(i, d3.matrix); });
      m.instanceMatrix.needsUpdate = true; if (m.t <= 0) m.visible = false;
    }
    balloons.forEach((b, i) => { if (!b.visible) return; b.position.y += dt * b.v; b.position.x += Math.sin(t * 1.6 + i) * dt * .35; b.rotation.z = Math.sin(t * 1.6 + i) * .09; if (b.position.y > 11) b.visible = false; });
    for (const g of guests) if (g.par > 0) { g.par -= dt; const q = spots[g.kind], to = g.par > .55 ? q.y : q.y - 7; g.position.y += (to - g.position.y) * Math.min(1, dt * 9); const y = g.position.y; pose(g, t, dt); g.position.y = y; g.doll.position.y = g.plush.position.y = g.y; if (g.par <= 0) { g.doll.position.y = g.plush.position.y = 0; if (g !== guest) g.visible = false; } }
    if (R) R.render(scene, cam);
  }
  if (R) R.setAnimationLoop(frame);
  addEventListener('resize', layout); new ResizeObserver(layout).observe(document.getElementById('spot'));

  const api = {
    onTap: null, ok: !!R, layout, frame, pause(on) { if (R) R.setAnimationLoop(on ? null : frame); },
    view(m) { look = m; fest = 0; guests.forEach(g => { if (g.par > 0) { g.par = 0; g.doll.position.y = g.plush.position.y = 0; g.visible = g === guest || g === leaving; } }); hero.forEach(h => h.visible = m === 'home'); const p = m !== 'home'; crates[0].visible = tray.visible = p; crates[1].visible = p && nBox === 2; if (!p) { api.clear(); if (guest) { guest.visible = false; guest = null; } } layout(); },
    clear() { list.forEach(c => scene.remove(c)); list = []; packed = []; loose = []; api.glow(0, 0); },
    // inBox: はこの なかの いろの ならび, out: おさらの かず
    set(inBox, out, outK, two) {
      api.clear(); nBox = two ? 2 : 1; nOut = out; crates[1].visible = two; layout();
      packed = inBox.map(k => { const c = add(k, false); c.new = c.drop = true; return c; });
      for (let i = 0; i < out; i++) { const c = add(outK, true); c.at = i; c.of = out; c.new = c.drop = true; loose.push(c); }
    },
    get packed() { return packed.length; }, get loose() { return loose.length; },
    move() { const c = loose[0]; if (c) api.put(c); return !!c; },
    put(c) { loose = loose.filter(x => x !== c); packed.push(c); c.pop = 1; if (packed.length % 10 === 0) full[packed.length / 10 - 1] = 1; },
    back(c) { packed = packed.filter(x => x !== c); loose.push(c); },
    drop(n, k) { for (let i = 0; i < n; i++) { const c = add(k, false); packed.push(c); c.new = c.drop = true; } },
    pop(i) { const c = packed[i]; if (c) c.pop = 1; },
    screen(i) { if (!R) return null; const p = slot(i); v.set(p[0], .4, p[2]).project(cam); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; },
    screenLoose(i) { const c = loose[i]; if (!c) return null; v.copy(c.position).project(cam); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; },
    glow(a, b) { for (let i = 0; i < 20; i++) crates[i < 10 ? 0 : 1].holes[i % 10].material = i >= a && i < b ? glowM : hole; },
    guest() { fest = Math.min(fest, .55); guests.forEach(g => { g.par = Math.min(g.par || 0, .55); }); if (guest) { if (leaving) leaving.visible = false; leaving = guest; } gi = (gi + 1) % guests.length; guest = guests[gi]; guest.par = 0; guest.doll.position.y = guest.plush.position.y = 0; if (guest === leaving) leaving = null; guest.visible = true; guest.scale.setScalar(KK); guest.base = new T.Vector3(...L.guest); guest.position.set(13, L.guest[1], L.guest[2]); guest.hop = 0; guest.cheer = 0; },
    get who() { return guest ? kinds[gi] : ''; }, talk() { if (guest) guest.hop = Math.max(guest.hop, .9); },   // いま きている お客さんと、はなすときの ぴょこん
    noGuest() { if (guest) { leaving = guest; guest = null; } },
    happy(both) { boss.hop = 1.3; boss.cheer = 2.2; if (guest && both) { guest.hop = 1.3; guest.cheer = 2.2; } },
    rain() { if (calm) return; rain.t = 4.5; rain.visible = true; rain.bits.forEach(b => Object.assign(b, { x: Math.random() * 16 - 8, y: 6 + Math.random() * 7, z: Math.random() * 7 - 1.5, vx: 0, vz: 0, vy: -3 - Math.random() * 2, g: 0, a: Math.random() * 6, r: 3 })); },
    // はこから 星が とびだす
    burst() { if (calm) return; stars.t = 3; stars.visible = true; stars.bits.forEach((b, i) => { const o = L.b[i % nBox]; Object.assign(b, { x: o[0] + Math.random() * 2 - 1, y: .4, z: o[1] + Math.random() - .5, vx: Math.random() * 9 - 4.5, vz: Math.random() * 5 - 2, vy: 6 + Math.random() * 6, g: 13, a: Math.random() * 6, r: 4 + Math.random() * 5 }); }); },
    balloon() { if (calm) return; const w = L.guest[0] * 2.2; balloons.forEach((b, i) => { b.visible = true; b.v = 3 + Math.random() * 1.8; b.position.set((i / 11 - .5) * w * 1.6 + Math.random() * .5, -2 - Math.random() * 2.5, i % 2 ? -1.95 : -2.6); }); },
    dance() { if (calm) return; packed.forEach((c, i) => { c.dance = -i * .06; }); },
    spin() { if (calm) return; [boss, guest, ...guests.filter(g => g !== guest && g.par > 0)].forEach((g, i) => { if (g) { g.spin = TURN + i * .09; g.cheer = Math.max(g.cheer, g.spin + .3); } }); },   // すこしずつ ずれて 回りはじめる
    // どうぶつ みんなが カウンターの うしろから とびだす
    parade() {
      lineUp(); fest = 3.4; leaving = null;
      guests.forEach((g, i) => { if (g === guest) return; const q = spots[g.kind]; g.visible = true; g.par = 3.4; g.hop = 3; g.cheer = 3.6; g.scale.setScalar(q.s); g.position.set(q.x, calm ? q.y : q.y - 5 - i * .3, q.z); });
      boss.hop = 3; boss.cheer = 3.6; if (guest) { guest.par = 0; guest.hop = 3; guest.cheer = 3.6; }
    },
  
  };
  const ray = new T.Raycaster();
  cv.addEventListener('pointerdown', e => {
    if (!api.onTap) return; ray.setFromCamera({ x: e.clientX / innerWidth * 2 - 1, y: 1 - e.clientY / innerHeight * 2 }, cam);
    const hit = ray.intersectObjects(list, true)[0]; if (!hit) return; let o = hit.object; while (o.parent !== scene) o = o.parent; if (o.movable) api.onTap(o, packed.includes(o));
  });
  api.view('home'); return api;
})();
