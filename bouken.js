// ぼうけんの ちず。絵は img/map/（Gemini で作った絵）。game.js が window.Bouken を つかう
const Bouken = (() => {
  const $ = i => document.getElementById(i), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  /* ---------- せかい ----------
     spots: 8つの まるい 台（絵の 中の ％）、start: 出発の ばしょ、goal: おしろの 入り口、via: 台と 台の あいだの まがり角（つぎの 台の 番号ごと） */
  const WORLDS = window.BOUKEN_WORLDS;
  const TIMES = [{ name: '', cls: '' }, { name: 'ゆうやけの ', cls: 'eve' }, { name: 'よるの ', cls: 'night' }];
  const W = WORLDS.length, trip = t => ({ w: WORLDS[t % W], wi: t % W, lap: Math.floor(t / W), time: TIMES[Math.floor(t / W) % TIMES.length] });
  const treasure = t => { const k = t % (W * 3), wi = k % W, n = Math.floor(k / W); return { id: wi * 3 + n, name: WORLDS[wi].items[n] }; };
  // 台ごとの ちいさな ごほうび。2かいめ（ゆうやけ）は ぎん、3かいめ（よる）は きんの わっかが つく
  const RING = ['', 'gin', 'kin'], RNAME = ['', 'ぎんの わっかの ', 'きんの わっかの '];
  const gift = (t, i) => { const { w, wi, lap } = trip(t), r = Math.min(2, lap); return { src: `img/map/mini${wi * 8 + i}.webp`, name: w.gifts[i], ring: RING[r], full: RNAME[r] + w.gifts[i] }; };
  const title = t => trip(t).time.name + trip(t).w.name;

  const box = $('mBox'), world = $('mWorld'), cv = $('mCv'), cx = cv.getContext('2d'), bear = $('mBear');
  const CW = cv.width = 1920, CH = cv.height = 1080, buf = document.createElement('canvas'); buf.width = CW; buf.height = CH; const bx = buf.getContext('2d');
  const gray = document.createElement('canvas'); gray.width = CW; gray.height = CH;
  let run = 0, st = null, api = null, img = null, open = [], base = { w: 1, h: 1, s: 1 }, cam = { x: 50, y: 50, z: 1 };
  const wait = ms => { const r = run; return new Promise(ok => setTimeout(() => r === run && ok(), ms)); };
  const ease = k => k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2;
  // k が 0→1 に すすむ うごき。とちゅうで 画面が かわると 止まる
  const anim = (ms, f) => { const r = run; if (calm) { f(1); return wait(200); } return new Promise(ok => { const t0 = performance.now(); const go = () => { if (r !== run) return; const k = Math.min(1, (performance.now() - t0) / ms); f(k); k < 1 ? requestAnimationFrame(go) : ok(); }; go(); }); };
  const kept = {}, load = src => kept[src] = kept[src] || new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => { delete kept[src]; ok(null); }; i.src = src; });

  /* ---------- カメラ ---------- */
  function fit() {
    const w = box.clientWidth, h = box.clientHeight; if (!w) return;
    const s = Math.max(w / 16, h / 9); base = { w: s * 16, h: s * 9 }; world.style.width = base.w + 'px'; world.style.height = base.h + 'px'; place();
  }
  function place() {
    const w = box.clientWidth, h = box.clientHeight, bw = base.w * cam.z, bh = base.h * cam.z;
    const x = Math.min(0, Math.max(w - bw, w / 2 - bw * cam.x / 100)), y = Math.min(0, Math.max(h - bh, h / 2 - bh * cam.y / 100));
    world.style.transform = `translate(${x}px,${y}px) scale(${cam.z})`;
    if (st?.held) { cam.x = (w / 2 - x) / bw * 100; cam.y = (h / 2 - y) / bh * 100; }
  }
  const look = (x, y, z, ms = 900) => { const a = { ...cam }; return anim(ms, k => { const e = ease(k); cam = { x: a.x + (x - a.x) * e, y: a.y + (y - a.y) * e, z: a.z + (z - a.z) * e }; place(); }); };
  let drag = null, moved = 0;
  box.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; moved = 0; });
  box.addEventListener('pointermove', e => {
    if (!drag || !st || st.busy) return; const dx = e.clientX - drag[0], dy = e.clientY - drag[1]; moved += Math.abs(dx) + Math.abs(dy); if (moved < 8) return; drag = [e.clientX, e.clientY];
    st.held = true; cam.x -= dx / (base.w * cam.z) * 100; cam.y -= dy / (base.h * cam.z) * 100; place(); st.held = false;
  });
  for (const t of ['pointerup', 'pointercancel', 'pointerleave']) box.addEventListener(t, () => { drag = null; });
  addEventListener('resize', fit);

  /* ---------- ちずの 色 ---------- */
  // まだの ところは ふるい 紙の いろ、すすんだ ところは 絵の いろ
  function prep() {
    const g = gray.getContext('2d'); g.globalCompositeOperation = 'source-over'; g.drawImage(img, 0, 0, CW, CH);
    g.globalCompositeOperation = 'saturation'; g.fillStyle = '#808080'; g.fillRect(0, 0, CW, CH);
    g.globalCompositeOperation = 'multiply'; g.fillStyle = '#e2c493'; g.fillRect(0, 0, CW, CH);
    g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgba(243,222,180,.38)'; g.fillRect(0, 0, CW, CH);
  }
  function paint() {
    if (!img) return; const w = trip(st.t).w, pts = [w.start, ...w.spots, w.goal];
    bx.globalCompositeOperation = 'source-over'; bx.clearRect(0, 0, CW, CH);
    open.forEach((k, i) => { if (!k) return; const [x, y] = pts[i], r = (i === 9 ? 740 : i ? 390 : 300) * k, g = bx.createRadialGradient(x * CW / 100, y * CH / 100, r * .45, x * CW / 100, y * CH / 100, r); g.addColorStop(0, '#000'); g.addColorStop(1, 'transparent'); bx.fillStyle = g; bx.fillRect(0, 0, CW, CH); });
    if (open[9] === 1) { bx.fillStyle = '#000'; bx.fillRect(0, 0, CW, CH); }
    bx.globalCompositeOperation = 'source-in'; bx.drawImage(img, 0, 0, CW, CH); cx.drawImage(gray, 0, 0); cx.drawImage(buf, 0, 0);
  }

  /* ---------- 画面を つくる ---------- */
  const mini = i => { const g = gift(st.t, i); return `<span class="mi ${g.ring}"><img src="${g.src}" alt=""></span>`; };
  const isOpen = (i, d) => !!d[i] || Array.from({ length: i }, (_, j) => d[j]).every(Boolean);
  const upto = d => { let n = 0; while (n < 8 && d[n]) n++; return n; };          // 出発から つづけて おわった かず
  const left = d => 8 - Array.from({ length: 8 }, (_, i) => d[i]).filter(Boolean).length;   // おしろまで あと いくつ
  const pos = n => { const w = trip(st.t).w; return n === 0 ? w.start : n <= 8 ? w.spots[n - 1] : w.goal; };
  function setBear(x, y, up = 0) { bear.style.left = x + '%'; bear.style.top = y + '%'; bear.firstElementChild.style.transform = `translateY(${-up}%)`; }
  function draw() {
    const { w } = trip(st.t), d = st.done, n = upto(d);
    $('mName').textContent = title(st.t); $('mCount').textContent = `たからもの ${st.t}こ`;
    $('mSpots').innerHTML = w.spots.map(([x, y], i) => `<button data-s="${i}" class="${d[i] ? 'ok' : i === n ? 'now' : 'far'}" style="left:${x}%;top:${y}%" aria-label="${i + 1}ばん ${api.names[i]}${d[i] ? '（すすんだ）' : ''}">${i + 1}${d[i] ? mini(i) : ''}</button>`).join('')
      + (n === 8 ? `<button data-s="goal" class="goal" style="left:${w.spots[7][0] - (w.id === 'yuki' && box.clientWidth > 700 ? 8 : 0)}%;top:${w.spots[7][1] + 10.5}%">おしろに はいる</button>` : '');
    // くも：まだの ところに かかる
    const cl = [...w.spots.map((p, i) => [p, i]), [w.castle, 8]];
    $('mFog').innerHTML = cl.map(([[x, y], i]) => { const hide = i < 8 ? !d[i] && i !== n : n < 8; return hide ? `<img src="img/map/cloud${i % 2}.webp" alt="" data-c="${i}" class="${i === 8 ? 'big' : ''}" style="left:${x + (i % 3 - 1) * 1.5}%;top:${y - 2}%;animation-delay:${-i * 1.7}s">` : ''; }).join('');
    open = [1, ...w.spots.map((_, i) => d[i] ? 1 : 0), n === 8 ? 1 : 0]; if (n < 8) open[n + 1] = open[n + 1] || .55; paint();
    const [bxx, by] = pos(n); setBear(bxx, by);
    $('mSay').textContent = n === 8 ? 'おしろに ついたよ！ なかに なにが あるかな？' : n === 0 ? `${w.hello} 8つの ばしょを すすもう！` : `おしろまで、あと ${left(d)}つだよ。つぎは ${n + 1}ばん「${api.names[n]}」。`;
    $('mGo').textContent = n === 8 ? 'おしろに はいる' : st.demo ? 'すすんでみる' : `${n + 1}ばんに ちょうせん`;
    return n;
  }
  const busy = on => { st.busy = on; $('map').classList.toggle('busy', on); };
  async function walk(from, to) {                                                  // from ばんめから to ばんめへ、みちに そって あるく
    const w = trip(st.t).w, pts = [pos(from), ...(w.via?.[to] || []), pos(to)], len = []; let sum = 0;
    for (let i = 1; i < pts.length; i++) { const l = Math.hypot((pts[i][0] - pts[i - 1][0]) * 1.78, pts[i][1] - pts[i - 1][1]); len.push(l); sum += l; }
    const z = cam.z, hops = Math.max(3, Math.round(sum / 5)); let last = -1;
    bear.classList.toggle('left', pts[pts.length - 1][0] < pts[0][0]);
    await anim(500 + hops * 330, k => {
      let s = k * sum, i = 0; while (i < len.length - 1 && s > len[i]) s -= len[i++]; const q = len[i] ? Math.min(1, s / len[i]) : 1, x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * q, y = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * q;
      const h = Math.floor(k * hops); if (h !== last && k < 1) { last = h; api.tone([523 + h % 5 * 65]); }
      setBear(x, y, Math.abs(Math.sin(k * hops * Math.PI)) * 22); cam = { x, y, z }; place();
    });
  }
  async function show(o) {
    const id = ++run; st = { ...o, done: { ...o.done }, busy: false }; const { w, time } = trip(st.t); $('map').className = 'view ' + time.cls; $('mGoalBox').hidden = $('mGift').hidden = true; bear.hidden = false;
    const adv = o.from; if (adv !== undefined) delete st.done[adv];
    if (img?.of !== w.id) { cx.fillStyle = '#e6cd9d'; cx.fillRect(0, 0, CW, CH); $('mSpots').innerHTML = $('mFog').innerHTML = ''; img = null; bear.hidden = true; }
    fit(); $('mName').textContent = title(st.t); if (!img) { busy(true); const i = await load(`img/map/${w.id}.webp`); if (id !== run) return; img = i; busy(false); if (img) { img.of = w.id; prep(); } } bear.hidden = false;
    const n = draw(), p = pos(n), wide = box.clientWidth > box.clientHeight * 1.4; const zoom = wide ? 1 : 1.05; cam = { x: p[0], y: p[1], z: zoom }; place();
    if (adv === undefined) return;
    // 1つ すすむ
    busy(true); $('mSay').textContent = 'すすめ、すすめ！'; await look(p[0], p[1], wide ? 1.7 : 1.35, 800);
    const q = w.spots[adv]; if (adv !== n) await look(q[0], q[1], cam.z, 700);
    if (adv === n) await walk(n, n + 1);
    st.done[adv] = 1; sparkle(q[0], q[1]); const btn = $('mSpots').querySelector(`[data-s="${adv}"]`); if (btn) { btn.className = 'ok pop'; } api.tone([784, 988, 1175, 1568]);
    $('mFog').querySelector(`[data-c="${adv}"]`)?.classList.add('go'); await anim(1000, k => { open[adv + 1] = Math.max(open[adv + 1], .55 + .45 * k); paint(); }); await present(adv, btn);
    let m = upto(st.done); if (m > n + 1) { for (let j = n + 1; j < m; j++) await walk(j, j + 1); }
    if (m === 8) { $('mFog').querySelector('.big')?.classList.add('go'); await Promise.all([look(w.castle[0], w.castle[1], 1.35, 1400), anim(1700, k => { open[9] = Math.min(.999, k); paint(); })]); st.busy = false; draw(); busy(true); await walk(8, 8); wait(api.music(true) * 1000 + 200).then(() => { if (!st.busy && $('mGoalBox').hidden) api.arrive(0); }); await wait(900); }   // おんがくの あとで いう
    else { const f = $('mFog').querySelector(`[data-c="${m}"]`); if (f) { const c = pos(m + 1); await look(c[0], c[1], cam.z, 700); f.classList.add('go'); await wait(900); } }
    draw(); const e = pos(Math.min(8, m)); await look(e[0], e[1], zoom, 900); busy(false); if (m < 8) api.arrive(left(st.done));
  }
  // 台に つくと プレゼントの はこが おちてくる。タッチすると あいて、ごほうびは ちずの 台に のこる
  async function present(i, btn) {
    const g = gift(st.t, i), r = run, P = $('mGift'), b = $('qBox'); P.hidden = false; P.className = g.ring; b.className = ''; $('qGet').hidden = true; $('mSay').textContent = `${i + 1}ばんの ごほうびだよ！ はこを タッチしてね。`; api.tone([784, 659, 523]);
    load(g.src); b.focus({ preventScroll: true }); await new Promise(ok => { P.onclick = ok; }); P.onclick = null; if (r !== run) return;
    b.className = 'shake'; api.tone([392, 440, 494, 523]); await wait(600); await load(g.src);
    b.className = 'opened'; $('qItem').src = g.src; $('qItem').alt = g.full; $('qName').textContent = g.full; $('qGet').hidden = false; $('mSay').textContent = `「${g.full}」を もらったよ！`; confetti(P, 30); const s = api.music(false); await wait(Math.max(2300, s * 1000 + 500));
    P.classList.add('out'); await wait(350); P.hidden = true;
    if (btn) { btn.insertAdjacentHTML('beforeend', mini(i)); btn.lastElementChild.classList.add('in'); } const [x, y] = trip(st.t).w.spots[i]; sparkle(x, y); api.tone([1047, 1319]); await wait(700);
  }
  function sparkle(x, y) { if (calm) return; for (let i = 0; i < 14; i++) { const s = document.createElement('i'); s.className = 'spk'; s.style.cssText = `left:${x}%;top:${y}%`; $('mSpots').append(s); const a = i / 14 * Math.PI * 2, r = 50 + Math.random() * 50; s.animate([{ transform: 'translate(-50%,-50%) scale(.3)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(a) * r}px),calc(-50% + ${Math.sin(a) * r}px)) scale(1) rotate(200deg)`, opacity: 0 }], { duration: 900 + Math.random() * 400, easing: 'ease-out' }).onfinish = () => s.remove(); } }

  /* ---------- おしろと たからばこ ---------- */
  async function enter() {
    if (st.busy) return; busy(true); const { w, time } = trip(st.t), got = treasure(st.t); hush(); api.tone([523, 659, 784]);
    const scene = load(`img/map/${w.id}-goal.webp`); await look(w.castle[0], w.castle[1], 3, 1300); await scene;
    const g = $('mGoalBox'); g.className = time.cls; $('gBg').src = `img/map/${w.id}-goal.webp`; g.hidden = false; $('gBox').hidden = false; $('gBox').className = ''; $('gGet').hidden = true; $('gText').textContent = `${w.goalSay} たからばこを タッチしてね！`; $('gNext').hidden = true; busy(false);
    $('gBox').focus({ preventScroll: true });
    $('gBox').onclick = async () => {
      $('gBox').onclick = null; $('gBox').className = 'shake'; api.tone([392, 440, 494, 523, 587]); await wait(900);
      $('gBox').className = 'opened'; $('gItem').src = `img/map/item${got.id}.webp`; $('gItem').alt = got.name; $('gName').textContent = got.name; $('gGet').hidden = false; confetti(); const sec = api.music(true);
      $('gText').textContent = `「${got.name}」を みつけた！`; const nt = st.t + 1, nx = trip(nt), fin = nt % W === 0; await wait(sec * 1000); confetti();
      $('gText').textContent = `「${got.name}」を みつけた！ ` + (fin ? 'これで ぼうけんは ぜんぶ おしまい。みんなが まっているよ！' : `つぎは「${title(nt)}」の ぼうけんだよ。`); $('gNext').textContent = fin ? 'おいわいの ひろばへ' : 'つぎの ぼうけんへ'; $('gNext').hidden = false; $('gNext').focus({ preventScroll: true });
      load(`img/map/${nx.w.id}.webp`);
    };
    api.won(st.t);                                                                 // きろくは ここで のこす（とちゅうで とじても なくならない）
  }
  const hush = () => api.hush();
  function confetti(to = $('mGoalBox'), n = 70) { if (calm) return; const c = ['#ff5d8a', '#ffd02e', '#58bfe0', '#fff', '#7cc96b', '#b98be0']; for (let i = 0; i < n; i++) { const s = document.createElement('i'); s.className = 'cft'; s.style.cssText = `left:${Math.random() * 100}%;background:${c[i % 6]};${i % 3 ? '' : 'border-radius:50%'}`; to.append(s); s.animate([{ transform: 'translateY(-5vh) rotate(0)' }, { transform: `translate(${Math.random() * 160 - 80}px,108vh) rotate(${Math.random() * 1400}deg)` }], { duration: 2600 + Math.random() * 2400, delay: Math.random() * 900, easing: 'cubic-bezier(.3,.2,.6,1)', fill: 'backwards' }).onfinish = () => s.remove(); } }
  $('gNext').onclick = () => { const t = st.t + 1, go = () => { if (st?.demo) show({ t, done: {}, demo: true }); else api.next(); }; if (t % W) go(); else finale(t, go, `「${title(t)}」へ`); };
  // 4つの せかいを ぜんぶ まわった おいわい（finale.js）。n = あつめた たからものの かず。3かいめは 12こ ぜんぶ そろう
  function finale(n, next, label) {
    hush(); const k = n - W, all = n % (W * 3) === 0, items = Array.from({ length: all ? W * 3 : W }, (_, i) => { const x = treasure(all ? i : k + i); return { src: `img/map/item${x.id}.webp`, name: x.name }; });
    Finale.play({ worlds: WORLDS.map((w, i) => ({ id: w.id, name: w.name, item: `img/map/item${treasure(k + i).id}.webp` })), items, all, music: api.grand, voice: api.praise, next: () => { hush(); next(); }, label });
  }

  /* ---------- たからものの へや ---------- */
  function room(n, d = {}) {
    let got = 0; $('tList').innerHTML = WORLDS.map((w, wi) => {
      const big = [0, 1, 2].map(k => { const t = wi + k * W, on = t < n, it = treasure(t); return fig(on, `img/map/item${it.id}.webp`, it.name); }).join('');
      const small = w.gifts.map((_, i) => { const on = [0, 1, 2].map(k => wi + k * W).filter(t => t < n || (t === n && d[i])).pop(), g = gift(on ?? wi, i); if (on !== undefined) got++; return fig(on !== undefined, g.src, g.name, g.ring); }).join('');
      return `<h3>${w.name}</h3><div class="tb">${big}</div><div class="ts">${small}</div>`; }).join('');
    $('tSay').textContent = `おしろの たからもの ${Math.min(n, W * 3)}/${W * 3}　ちいさな ごほうび ${got}/${W * 8}`; $('tFin').hidden = n < W; $('tFin').onclick = () => { $('tRoom').hidden = true; finale(Math.floor(n / W) * W, () => {}, 'ちずに もどる'); }; $('tRoom').hidden = false; $('tRoom').scrollTop = 0; $('tClose').focus({ preventScroll: true });
  }
  const fig = (on, src, name, ring = '') => `<figure class="${on ? ring : 'no'}"><img src="${src}" alt="${on ? name : 'まだ ひみつ'}"><figcaption>${on ? name : '？'}</figcaption></figure>`;
  $('tClose').onclick = () => { $('tRoom').hidden = true; }; $('mCount').onclick = () => room(st.t, st.done);

  function choose(i) {
    if (!st || st.busy) return; if (i === 'goal') return enter(); const n = upto(st.done);
    if (!isOpen(i, st.done)) { api.tone([392, 349]); $('mSay').textContent = `さきに ${n + 1}ばんへ すすもう。`; return; }
    if (st.demo) { if (!st.done[i]) show({ t: st.t, done: { ...st.done, [i]: 1 }, from: i, demo: true }); return; }
    api.tone([660]); api.play(i);
  }
  $('mSpots').onclick = e => { const b = e.target.closest('button'); if (b && moved < 8) choose(b.dataset.s === 'goal' ? 'goal' : +b.dataset.s); };
  $('mGo').onclick = () => { if (st) { const n = upto(st.done); choose(n === 8 ? 'goal' : n); } };
  return { set api(a) { api = a; }, show, room, finale, leave() { run++; st = null; Finale.stop(); $('mGift').hidden = true; }, upto, title, isOpen, total: W * 3 };
})();
