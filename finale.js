// ぼうけんの さいごの おいわい。4つの せかいを ぜんぶ まわると、game.js と bouken.js から Finale.play を よぶ
const BEAT = .42;                                // 1ぱくの びょうすう。おんがくと うごきは、これに あわせる
/* ---------- ファンファーレ（この ゲームの ために つくった きょく。音は ぜんぶ その場で つくる） ----------
   [はじまる はく, おとの たかさ(MIDI), ながさ] */
const GRAND = {
  lead: [[0, 67, .3], [.33, 67, .3], [.67, 67, .3], [1, 72, 1.8], [3, 67, .3], [3.33, 67, .3], [3.67, 67, .3], [4, 72, .9], [5, 76, .9], [6, 79, 2],
    [8, 81, 1.4], [9.5, 79, .45], [10, 77, .9], [11, 81, .9], [12, 79, 2.6], [15, 79, .3], [15.33, 79, .3], [15.67, 79, .3],
    [16, 84, 1.4], [17.5, 83, .45], [18, 81, .9], [19, 79, .9], [20, 77, .9], [21, 81, .9], [22, 79, .9], [23, 74, .9],
    [24, 79, .45], [24.5, 81, .45], [25, 83, .9], [26, 86, 1.9], [28, 84, .3], [28.33, 84, .3], [28.67, 84, .3], [29, 88, 5]],
  // 2はくごとの わおん（いちばん ひくい おと, ほかの おと）
  chord: [[48, 64, 67, 72], [48, 64, 67, 72], [48, 64, 67, 72], [43, 62, 67, 71], [41, 65, 69, 72], [41, 65, 69, 72], [48, 64, 67, 72], [43, 62, 67, 71],
    [45, 64, 69, 72], [40, 64, 67, 71], [41, 65, 69, 72], [43, 62, 67, 71], [43, 62, 67, 71], [43, 65, 67, 71], [48, 64, 67, 72]],
  drum: [1, 4, 6, 8, 12, 16, 20, 24, 26, 28, 28.33, 28.67, 29], cymbal: [1, 8, 16, 24, 29], roll: [[6, 8], [14, 16], [22, 24], [26, 28], [29, 31.5]]
};
function grand(ac) {                             // 音を よやくして、とめる ための 出口を かえす
  const t0 = ac.currentTime + .06, at = b => t0 + b * BEAT, hz = n => 440 * 2 ** ((n - 69) / 12), sr = ac.sampleRate;
  const out = ac.createGain(), comp = ac.createDynamicsCompressor(), dry = ac.createGain(), hall = ac.createConvolver(), wet = ac.createGain();
  comp.threshold.value = -16; comp.ratio.value = 5; out.gain.value = .8; wet.gain.value = .3; dry.connect(comp); dry.connect(hall).connect(wet).connect(comp); comp.connect(out).connect(ac.destination);
  const ir = ac.createBuffer(2, sr * 1.9, sr); for (const c of [0, 1]) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3; } hall.buffer = ir;
  const noise = ac.createBuffer(1, sr * 3, sr), nd = noise.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  const brass = (n, b, len, v) => {               // きんかんがっき
    const t = at(b), e = t + len * BEAT, f = ac.createBiquadFilter(), g = ac.createGain(), h = hz(n); f.type = 'lowpass'; f.Q.value = .8;
    f.frequency.setValueAtTime(h * 1.5, t); f.frequency.linearRampToValueAtTime(Math.min(7000, h * 6), t + .06); f.frequency.linearRampToValueAtTime(h * 3.5, Math.max(t + .1, e));
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .035); g.gain.setValueAtTime(v, Math.max(t + .04, e - .05)); g.gain.exponentialRampToValueAtTime(.0005, e + .12); f.connect(g).connect(dry);
    for (const c of [-5, 5]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = h; o.detune.value = c; o.connect(f); o.start(t); o.stop(e + .15); }
  };
  const sine = (f0, f1, t, len, v) => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + .12); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0005, t + len); o.connect(g).connect(dry); o.start(t); o.stop(t + len); };
  const hiss = (t, len, v, type, fr) => { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; f.type = type; f.frequency.value = fr; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0005, t + len); s.connect(f).connect(g).connect(dry); s.start(t, Math.random() * .4, len); };
  for (const [b, n, l] of GRAND.lead) {
    const c = GRAND.chord[Math.min(14, Math.floor(b / 2))], under = [...c.slice(1), ...c.slice(1).map(x => x + 12)].filter(x => x < n - 2).slice(-2);
    brass(n, b, l, .2); for (const u of under) brass(u, b, l, .085); if (b >= 16) sine(hz(n + 12), hz(n + 12), at(b), .7, .07);
  }
  GRAND.chord.forEach((c, i) => { const last = i === 14, len = last ? 6 : 1.9; brass(c[0], i * 2, len, .15); brass(c[0] - 12, i * 2, len, .1); for (const n of c.slice(1)) brass(n - 12, i * 2, len, .04); });
  for (const b of GRAND.drum) { sine(130, 65, at(b), .75, .6); hiss(at(b), .09, .16, 'lowpass', 900); }                                // たいこ
  for (const b of GRAND.cymbal) { hiss(at(b), 2.2, b === 29 ? .3 : .2, 'highpass', 5200); }                                             // シンバル
  for (const [a, z] of GRAND.roll) { const n = Math.round((z - a) * 6); for (let i = 0; i < n; i++) hiss(at(a + i / 6), .1, .03 + .1 * i / n, 'bandpass', 2200); }  // こだいこ
  [84, 88, 91, 96, 100, 103, 108].forEach((n, i) => sine(hz(n), hz(n), at(29.5 + i / 4), .9, .06));                                      // さいごの きらきら
  return out;
}

const Finale = (() => {
  const $ = i => document.getElementById(i), calm = matchMedia('(prefers-reduced-motion: reduce)').matches, box = $('fin'), cv = $('fCv'), g = cv.getContext('2d');
  const FRIENDS = ['frog', 'chick', 'rabbit', 'bear', 'cat', 'pig'], COL = ['#ff7aa5', '#ffd84d', '#7fe0ff', '#b7f27c', '#d9a6ff', '#ffb066'];
  let timers = [], raf = 0, bits = [], rockets = [], end = null;
  const at = (b, f) => timers.push(setTimeout(f, b * BEAT * 1000));
  function clear() { timers.forEach(clearTimeout); timers = []; cancelAnimationFrame(raf); raf = 0; bits = []; rockets = []; end?.(); end = null; box.querySelectorAll('.cft').forEach(x => x.remove()); }
  function stop() { clear(); box.hidden = true; }

  /* ---------- はなび ---------- */
  function rocket(x = Math.random(), y = .12 + Math.random() * .3, big = 1) { if (!calm) rockets.push({ x: x * cv.width, y: cv.height, to: y * cv.height, big, c: COL[Math.floor(Math.random() * 6)] }); }
  function burst(r) { const n = Math.round(70 * r.big), sp = cv.height * .0085 * r.big, c2 = COL[Math.floor(Math.random() * 6)]; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, s = sp * (i % 2 ? 1 : .6) * (.92 + Math.random() * .16); bits.push({ x: r.x, y: r.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, l: 1, c: i % 2 ? r.c : c2 }); } }
  let tick = 0;
  function sky(t) {
    raf = requestAnimationFrame(sky); const k = Math.min(3, (t - tick) / 16.7 || 1); tick = t; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, cv.width, cv.height); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
    rockets = rockets.filter(r => { r.y -= cv.height * .022 * k; g.strokeStyle = '#ffe9b0'; g.lineWidth = 3; g.beginPath(); g.moveTo(r.x, r.y); g.lineTo(r.x, r.y + 26); g.stroke(); if (r.y > r.to) return true; burst(r); return false; });
    const drag = .965 ** k; bits = bits.filter(b => { b.x += b.vx * k; b.y += b.vy * k; b.vx *= drag; b.vy = b.vy * drag + .045 * k; b.l -= .0125 * k; if (b.l <= 0) return false; g.globalAlpha = Math.min(1, b.l * 1.6); g.strokeStyle = b.c; g.lineWidth = 2 + b.l * 3; g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(b.x - b.vx * 3.5, b.y - b.vy * 3.5); g.stroke(); return true; }); g.globalAlpha = 1;
  }
  function paper(n) { if (calm) return; for (let i = 0; i < n; i++) { const s = document.createElement('i'); s.className = 'cft'; s.style.cssText = `left:${Math.random() * 100}%;background:${COL[i % 6]};${i % 3 ? '' : 'border-radius:50%'}`; box.append(s); s.animate([{ transform: 'translateY(-5vh)' }, { transform: `translate(${Math.random() * 160 - 80}px,108vh) rotate(${Math.random() * 1400}deg)` }], { duration: 3200 + Math.random() * 2600, delay: Math.random() * 1200, easing: 'cubic-bezier(.3,.2,.6,1)', fill: 'backwards' }).onfinish = () => s.remove(); } }

  /* ---------- ばめん ----------
     o = { worlds: [{ id, name, item }], items: [{ src, name }], all: 12こ ぜんぶ か, music: () => 音を とめる しごと, voice: () => 店長の こえ, next: つぎへ, label: つぎの ボタン } */
  async function play(o) {
    clear(); box.hidden = false; box.className = o.all ? 'all' : ''; cv.width = Math.min(1600, box.clientWidth); cv.height = Math.round(cv.width * box.clientHeight / box.clientWidth);
    $('fWorlds').innerHTML = o.worlds.map(w => `<figure><img src="img/map/${w.id}.webp" alt=""><img class="it" src="${w.item}" alt=""><figcaption>${w.name}</figcaption></figure>`).join('');
    $('fItems').innerHTML = o.items.map((x, i) => `<img src="${x.src}" alt="${x.name}" style="--i:${i}">`).join('');
    $('fCast').className = ''; $('fCast').innerHTML = FRIENDS.map((f, i) => `<span class="${f}" style="--i:${i}"><img src="img/${f}Y.webp" alt=""></span>`).join('');
    $('fText').textContent = o.all ? 'おしろの たからものを 12こ ぜんぶ あつめたよ！ きみは すごい ぼうけんか だね！' : '4つの せかいを ぜんぶ まわったよ！ さいごまで よく がんばったね！';
    $('fNext').textContent = o.label; $('fNext').onclick = () => { stop(); o.next(); }; $('fAgain').onclick = () => play(o); $('fBtns').hidden = $('fTalk').hidden = true;
    const token = timers; await Promise.race([Promise.all([...box.querySelectorAll('img')].map(i => i.decode().catch(() => {}))), new Promise(ok => setTimeout(ok, 6000))]); if (token !== timers) return;   // 絵が そろってから はじめる
    const last = () => { box.classList.add('show', 'cast', 'name', 'big'); $('fTalk').hidden = false; $('fBtns').hidden = false; $('fCast').style.setProperty('--up', $('fTalk').offsetHeight - 24 + 'px'); $('fCast').className = 'up'; $('fNext').focus({ preventScroll: true }); };
    end = o.music(); if (calm) { last(); at(33, o.voice); return; }
    tick = performance.now(); raf = requestAnimationFrame(sky); const F = [...$('fWorlds').children];
    [0, 2, 4, 6].forEach((b, i) => at(b + (i ? 0 : .1), () => F[i].classList.add('in')));                                                 // 4つの せかいを ふりかえる
    at(8, () => { box.classList.add('show'); paper(40); rocket(.2, .2); rocket(.8, .2); }); at(9, () => box.classList.add('cast'));       // ひろばに みんなが あつまる
    for (const b of [10.8, 12.8, 13.8]) at(b, () => rocket());
    at(16, () => { box.classList.add('name'); paper(60); }); for (let b = 15.2; b < 27; b += 1) at(b, () => rocket());
    at(28.2, () => [.12, .32, .5, .68, .88].forEach((x, i) => rocket(x, i % 2 ? .16 : .27, 1.5))); at(29, () => { box.classList.add('big'); paper(120); });
    for (let b = 30; b < 40; b += .8) at(b, () => rocket(undefined, undefined, 1.2)); at(34, () => { last(); o.voice(); });
    for (let b = 42; b < 130; b += 3) at(b, () => rocket());
  }
  return { play, stop };
})();
