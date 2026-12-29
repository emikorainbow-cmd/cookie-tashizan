{
const $ = i => document.getElementById(i), show = (i, on) => $(i).hidden = !on;
const rnd = n => Math.floor(Math.random() * n), mix = a => { a = [...a]; for (let i = a.length; i--;) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const range = (a, b) => Array.from({ length: Math.max(0, b - a + 1) }, (_, i) => a + i);
const starSvg = '<svg viewBox="0 0 24 24" class="C"><path d="M12 1.800l3.100 6.500 7.100.900-5.200 4.900 1.300 7.100L12 17.700l-6.300 3.500 1.300-7.100L1.800 9.200l7.100-.9z"/></svg>';
const stars = n => '<span class="st" aria-label="ほし ' + n + 'こ">' + [1, 2, 3].map(i => starSvg.replace('C', i <= n ? 'on' : '')).join('') + '</span>';

/* ---------- だんかい（レッスン） ---------- */
const sums = (as, bs, ok) => as.flatMap(a => bs.filter(b => ok(a, b)).map(b => ({ a, b })));
const d = range(1, 9);
const STAGES = [
  { name: '5までの たしざん', ex: '2 + 3', pool: sums(d, d, (a, b) => a + b <= 5) },
  { name: '10までの たしざん', ex: '6 + 2', pool: sums(d, d, (a, b) => a + b > 5 && a + b <= 10) },
  { name: '10を つくろう', ex: '7 + □ = 10', pool: d.map(a => ({ a, b: 10 - a, fill: true })) },
  { name: '10と いくつ', ex: '10 + 3', pool: d.map(b => ({ a: 10, b })) },
  { name: '10いくつの たしざん', ex: '12 + 3', pool: sums(range(11, 18), d, (a, b) => a + b < 20) },
  { name: 'くりあがり 9と8', ex: '9 + 4', up: true, pool: sums([9, 8], d, (a, b) => a + b > 10) },
  { name: 'くりあがり いろいろ', ex: '7 + 5', up: true, pool: sums(range(2, 7), d, (a, b) => a + b > 10) },
  { name: 'なんでも やさん', ex: 'ぜんぶ まぜて', up: true, pool: [] }
];
STAGES[7].pool = [1, 4, 5, 6].flatMap(i => STAGES[i].pool);
const key = q => q.fill ? 'f' + q.a : q.a + '+' + q.b;
const byKey = {}; STAGES.slice(0, 7).forEach((s, i) => s.pool.forEach(q => { q.st = i; byKey[key(q)] = q; }));
const carry = q => !q.fill && q.a < 10 && q.b < 10 && q.a + q.b > 10;

/* ---------- きろく ---------- */
const KEY = 'cookie-tashizan-v1', blank = () => ({ epoch: 0, stars: {}, seen: {}, facts: {}, days: {}, all: false });
let S = blank(), saveDoc = null, dirty = false, busy = false;
try { S = { ...S, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch (e) {}
// ぼうけん：t は おわった ちずの かず、done は いまの ちずで すすんだ ばしょ。まえからの きろくは 星2つの レッスンを すすんだ ことに する
const oldAdv = st => { const done = {}; for (const k in st || {}) if (st[k] >= 2) done[k] = 1; return { t: 0, done }; };
const adv = () => S.adv = S.adv || oldAdv(S.stars);
function merge(o) {   // べつの たんまつの きろくと あわせる（おおきい ほうを のこす）
  if (!o || typeof o !== 'object') return;
  if ((o.epoch || 0) > S.epoch) { S = { ...blank(), ...JSON.parse(JSON.stringify(o)) }; return; }
  if ((o.epoch || 0) < S.epoch) return;
  for (const k in o.stars || {}) S.stars[k] = Math.max(S.stars[k] || 0, +o.stars[k] || 0);
  for (const k in o.seen || {}) S.seen[k] = 1;
  for (const k in o.days || {}) S.days[k] = Math.max(S.days[k] || 0, +o.days[k] || 0);
  for (const k in o.facts || {}) if (byKey[k] && (!S.facts[k] || o.facts[k].t > S.facts[k].t)) S.facts[k] = { ...o.facts[k] };
  S.all = S.all || !!o.all; const A = S.adv || oldAdv(S.stars), B = o.adv || oldAdv(o.stars); S.adv = B.t > A.t ? { t: +B.t || 0, done: { ...B.done } } : { t: A.t, done: B.t === A.t ? { ...A.done, ...B.done } : A.done };
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} dirty = true; push(); }
async function push() {
  if (!saveDoc || busy || !dirty) return; busy = true;
  while (dirty) { dirty = false; try { await saveDoc.set(JSON.parse(JSON.stringify(S))); saved = true; } catch (e) { saved = false; break; } await new Promise(r => setTimeout(r, 1500)); }
  busy = false;
}
let saved = false;
(async () => {
  try {
    if (!window.claude?.use) return;
    const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]); if (!db || !user) return;
    const id = await user.id(); if (!id) return;
    const doc = db.doc('data/users/' + id + '/save'); const snap = await doc.get();
    if (snap.metadata?.fromCache && !snap.exists) return;
    if (snap.exists) merge(snap.data());
    saveDoc = doc; saved = true; save(); if (!$('home').hidden) home();
  } catch (e) {}
})();
const today = (o = 0) => { const t = new Date(); t.setDate(t.getDate() - o); return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); };
function note(q, good) {
  const k = key(q), f = S.facts[k] || { n: 0, w: 0, box: 0 }; f.n++; if (!good) f.w++;
  f.box = good ? Math.min(3, f.box + 1) : 0; f.t = Date.now(); S.facts[k] = f; S.days[today()] = (S.days[today()] || 0) + 1; save();
}
const weak = () => Object.keys(S.facts).filter(k => byKey[k] && S.facts[k].w && S.facts[k].box < 2).sort((a, b) => S.facts[a].box - S.facts[b].box || S.facts[b].w - S.facts[a].w).map(k => byKey[k]);
const open = i => S.all || i === 0 || (S.stars[i - 1] || 0) >= 2 || (S.stars[i] || 0) > 0;

/* ---------- おと と こえ ---------- */
let snd = true, ac = null, voice = null, lastV = '', pace = .85, pickV = '';
try { snd = localStorage.getItem(KEY + '-snd') !== '0'; pace = +localStorage.getItem(KEY + '-pace') || .85; pickV = localStorage.getItem(KEY + '-voice') || ''; } catch (e) {}
const synth = window.speechSynthesis;
// 日本語の こえを、しぜんに きこえる ものから じゅんに ならべる
const rank = v => /natural|neural/i.test(v.name) ? 0 : /premium|enhanced|siri|拡張|プレミアム/i.test(v.name) ? 1 : /google/i.test(v.name) ? 2 : v.localService ? 4 : 3;
const jaVoices = () => (synth?.getVoices() || []).filter(v => v && v.name && /^ja/i.test(v.lang)).sort((a, b) => rank(a) - rank(b));
const findVoice = () => { const all = jaVoices(); voice = all.find(v => v.voiceURI === pickV) || all[0] || null; if (!$('recs').hidden) voiceUi(); };
if (synth) { findVoice(); synth.addEventListener?.('voiceschanged', findVoice); }
// ろくおんした 店長の こえ（voice.js）。文を かたまりに わけて、ぜんぶ そろっている 文だけ つかう
const CLIP = {}, GUEST = {};                     // GUEST: お客さん（どうぶつ）ごとの こえ（okyaku.js）
for (const [f, to] of [...(window.VOICE || []).map(f => [f, CLIP]), ...Object.entries(window.OKYAKU || {}).map(([k, f]) => [f, GUEST[k] = {}])]) try {
  const bin = atob(f.src), u = new Uint8Array(bin.length); for (let i = 0; i < u.length; i++) u[i] = bin.charCodeAt(i);
  new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 1, 44100).decodeAudioData(u.buffer, buf => { for (const k in f.clips) to[k] = [buf, ...f.clips[k]]; }, () => {});
} catch (e) {}
function segs(t) {                             // voice/build.py の segs と おなじ きまり
  let m; const n = NUM.indexOf(t); if (n > 0) return [n + '。']; if (t === 'し' || t === 'じゅうし') return [t + '。'];
  if (m = t.match(/^(\d+)個と、?(\d+)個ください！$/)) return [m[1] + '個と、', m[2] + '個ください！'];
  if (m = t.match(/^(\d+)、?(?:足す|たす)、?(\d+)は、?(\d+)[。！]$/)) return [m[1] + '足す、', m[2] + 'は、', m[3] + '。'];
  if (m = t.match(/^(\d+)たす(\d+)。$/)) return [m[1] + '足す、', m[2] + '。'];
  if (m = t.match(/^答えは、(\d+)。$/)) return ['答えは、', m[1] + '。'];
  return [t.replace('10かな？', '10？')];
}
// ぶんごとに くぎって よむ。よみおわると とける やくそく（Promise）を かえす
let cur = Promise.resolve(), held = null, playing = [], turn = 0;
const later = ms => new Promise(ok => setTimeout(ok, ms));
function hush() { turn++; synth?.cancel(); for (const s of playing) try { s.stop(); } catch (e) {} playing = []; }
function playClips(keys, from = CLIP) {
  ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); const t0 = ac.currentTime + .02; let t = t0, last;
  playing = keys.map(k => { const [buf, a, b] = from[k], s = ac.createBufferSource(); s.buffer = buf; s.connect(ac.destination); s.start(t, a, b - a); t += b - a - .1; return last = s; });
  return Promise.race([later((t - t0) * 1000 + 900), new Promise(ok => { last.onended = ok; })]);
}
function device(t) {
  if (!synth) return later(500 + t.length * 110);
  const u = held = new SpeechSynthesisUtterance(t.replace(/(\d+)たす(\d+)は、?/g, '$1、足す、$2は、')); u.lang = 'ja-JP'; if (voice) u.voice = voice; u.rate = pace;
  return Promise.race([later((voice ? 2500 : 1000) + t.length * (voice ? 380 : 150) / pace), new Promise(ok => { u.onend = u.onerror = ok; synth.speak(u); })]);
}
function speak(t, quiet) {
  if (!quiet) lastV = t; hush(); const id = turn; if (!snd) return cur = later(500 + t.length * 110);
  return cur = (async () => { for (const p of t.match(/[^。！？]+[。！？]*/g) || [t]) { if (id !== turn) return; const k = segs(p), g = /ください！$|^10個入りの箱にしてね。$/.test(p) && GUEST[World.who]; let c = null;   // ちゅうもんは お客さんの こえ
    if (g && k.every(x => g[x])) try { c = playClips(k, g); World.talk(); } catch (e) {}
    if (!c && k.every(x => CLIP[x])) try { c = playClips(k); } catch (e) {} await (c || device(p)); } })();
}
async function spoken(rest = 0) { const r = run; let p; do { p = cur; await p; } while (p !== cur); if (r !== run) await new Promise(() => {}); await wait(rest); }
const NUM = ['', 'いち', 'に', 'さん', 'よん', 'ご', 'ろく', 'なな', 'はち', 'きゅう', 'じゅう']; for (let i = 11; i < 20; i++) NUM[i] = 'じゅう' + NUM[i - 10];
const callNum = async n => { speak(n === 4 ? 'し' : n === 14 ? 'じゅうし' : NUM[n], true);   // かぞえるときの 4・14は「し」「じゅうし」。こたえや 式では「よん」「じゅうよん」
  await spoken(450); };
function tone(notes, type = 'triangle', gap = .09, len = .22, vol = .16) {
  if (!snd) return; try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume();
    notes.forEach((f, i) => { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * gap; o.type = type; o.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len); });
  } catch (e) {}
}
// せいかいの おんがく。すうじは おとの たかさ（0は やすみ）、base は ばんそうの ねっこの おと
const TUNES = [
  { m: [72, 76, 79, 84, 0, 83, 84], b: [48, 55] }, { m: [76, 79, 84, 79, 81, 83, 84], b: [48, 53] }, { m: [77, 81, 84, 81, 82, 84, 89], b: [53, 48] },
  { m: [74, 79, 83, 86, 84, 88, 84], b: [43, 48] }, { m: [72, 74, 76, 79, 81, 79, 84], b: [48, 53] }
];
const FANFARE = { m: [72, 0, 72, 76, 79, 0, 76, 79, 84, 0, 83, 86, 88, 0, 91, 96], b: [48, 48, 55, 48] };
let bus = null;
function music(tune, step = .135) {             // なりおわるまでの びょうすうを かえす
  const len = tune.m.length * step + .75; if (!snd) return .9; try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); bus = score(ac, tune, step);
  } catch (e) {} return len;
}
function score(ac, tune, step) {
  const out = ac.createDynamicsCompressor(), vol = ac.createGain(), t0 = ac.currentTime + .03, hz = n => 440 * 2 ** ((n - 69) / 12); vol.gain.value = .55; vol.connect(out).connect(ac.destination);
  const note = (f, t, len, type, v) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .012); g.gain.exponentialRampToValueAtTime(.0008, t + len); o.connect(g).connect(vol); o.start(t); o.stop(t + len + .02); };
  tune.m.forEach((n, i) => { if (!n) return; const t = t0 + i * step, end = i === tune.m.length - 1, l = end ? .8 : .34; note(hz(n), t, l, 'triangle', .3); note(hz(n) * 2, t, l * .7, 'sine', .1); note(hz(n) * 4, t, .12, 'sine', .04); if (end) { note(hz(n - 5), t, .8, 'triangle', .16); note(hz(n - 8), t, .8, 'triangle', .16); } });
  tune.b.forEach((n, i) => { const t = t0 + i * 4 * step; note(hz(n), t, .5, 'triangle', .3); for (const k of [12, 16, 19]) note(hz(n + k), t + step * 2, .3, 'sine', .09); });
  return out;
}
const sTap = () => tone([660 + World.packed * 35]), sGood = () => tone([523, 659, 784, 1047]), sTen = () => tone([784, 988, 1175], 'sine', .07, .4), sHmm = () => tone([392, 349], 'sine', .14, .25);
function sndUi() { for (const b of ['bSnd1', 'bSnd2']) $(b).textContent = snd ? 'おと あり' : 'おと なし'; }
for (const b of ['bSnd1', 'bSnd2']) $(b).onclick = () => { snd = !snd; if (!snd) hush(); try { localStorage.setItem(KEY + '-snd', snd ? '1' : '0'); } catch (e) {} sndUi(); };
sndUi();
$('bSay').onclick = () => speak(lastV);

/* ---------- すすめかたの どうぐ ---------- */
let run = 0, now = null;                       // run が かわると、まえの ながれは とまる
const wait = ms => { const r = run; return new Promise(ok => setTimeout(() => r === run && ok(), ms)); };
const say = (t, v) => { $('say').textContent = t; speak(v || t); };
function eq(q, o = {}) {                       // しき と さくらんぼ
  const ch = p => p ? `<div class="ch"><svg viewBox="0 0 108 24"><path d="M54 0L27 24M54 0L81 24"/></svg><em>${p[0]}</em><em>${p[1]}</em></div>` : '';
  const ans = o.ans ?? '', Q = (o.done ? `<span>${ans}</span>` : `<span class="Q${o.ghost ? ' ghost' : ''}">${ans}</span>`);
  $('eq').innerHTML = `<span class="A">${q.a}${ch(o.ca)}</span>+` + (q.fill ? (o.done ? `<span class="B">${ans}</span>` : Q) + '=<span>10</span>' : `<span class="B">${q.b}${ch(o.cb)}</span>=` + Q);
  $('eq').classList.toggle('open', !!(o.ca || o.cb)); eq.last = [q, o]; World.layout();
}
const typed = v => { const [q, o] = eq.last; if (!o.hold) eq(q, { ...o, ans: v, ghost: false }); };
let onNum = null, pad = 'ten', buf = '';
function drawPad(mode) {
  const p = $('pad'); buf = '';
  if (mode === 'none') p.innerHTML = '';
  if (mode === 'next') p.innerHTML = '<button class="go one" data-n="next">つぎへ</button>';
  if (mode === 'tap') p.innerHTML = '<button class="one" data-n="tap">1こ いれる</button>';
  if (mode === 'ten') p.innerHTML = range(1, 10).map(n => `<button data-n="${n}">${n}</button>`).join('');
  if (mode === 'digits') p.innerHTML = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map(n => `<button data-n="${n}">${n}</button>`).join('') + '<button class="w" data-n="del">けす</button><button class="w go" data-n="ok">こたえる</button>';
  p.dataset.m = mode; World.layout();
}
function press(n) {
  const m = $('pad').dataset.m, f = onNum; if (!f) return;
  if (m === 'next' || m === 'tap') { if (n === m) f(n); return; }
  if (m === 'ten') { if (+n) f(+n); return; }
  if (n === 'del') buf = buf.slice(0, -1); else if (n === 'ok') { if (buf) { const v = +buf; buf = ''; f(v); } return; } else if (buf.length < 2 && !(buf === '' && n === '0')) buf += n;
  typed(buf);
}
$('pad').onclick = e => { const b = e.target.closest('button'); if (b) press(b.dataset.n); };
addEventListener('keydown', e => {
  if ($('play').hidden || !$('done').hidden) return; const m = $('pad').dataset.m;
  if (/^\d$/.test(e.key)) press(m === 'ten' && e.key === '0' ? '10' : e.key); else if (e.key === 'Backspace') press('del');
  else if (e.key === 'Enter' && !e.target.closest('button')) press(m === 'digits' ? 'ok' : m);
});
const getNum = mode => new Promise(ok => { drawPad(mode); onNum = v => { onNum = null; ok(v); }; });
const next = async () => { await getNum('next'); };
// クッキーを n こ はこへ うごかしてもらう
const taps = n => new Promise(ok => {
  let left = n; const one = c => { if (left <= 0) return; if (c) World.put(c); else if (!World.move()) return; left--; World.packed === 10 ? sTen() : sTap(); if (!left) { World.onTap = null; onNum = null; drawPad('none'); ok(); } };
  drawPad('tap'); onNum = () => one(); World.onTap = (c, inBox) => { if (!inBox) one(c); };
});
const free = on => World.onTap = on ? (c, inBox) => { if (inBox) { World.back(c); sTap(); } else { World.put(c); World.packed === 10 ? sTen() : sTap(); } } : null;
async function count(from, to, start = 1) {    // 1つずつ、こえに あわせて かぞえる
  for (let i = from; i < to; i++) { const n = i - from + start, p = World.screen(i); if (p) { const c = $('count'); c.textContent = n; c.style.transform = `translate(${p[0]}px,${p[1]}px)`; show('count', true); } World.pop(i); await callNum(n); }
  await wait(400); show('count', false);
}
let lstreak = 0;                                // おしえる じかんの つづけて せいかいの かず
async function quiz(v, mode, hint) {           // おしえる じかんの しつもん
  const ask = $('say').textContent, askV = lastV;
  for (let miss = 1; ; miss++) {
    const a = await getNum(mode); if (a === v) {
      drawPad('none'); lstreak = miss > 1 ? 0 : lstreak + 1;
      if (lstreak && lstreak % 3 === 0) { World.happy(true); parade(); World.burst(); mark(`${lstreak}もん つづけて せいかい！`); await wait(music(FANFARE) * 1000); show('hana', false); }
      else { sGood(); World.happy(); World.dance(); await wait(650); }
      return;
    }
    sHmm(); lstreak = 0; typed(''); say('おしい！ もういちど みてみよう。', 'おしい！もう一度見てみよう。'); drawPad('none'); await spoken(400); if (hint) await hint();
    if (miss > 1) say(`こたえは ${v}。${v}を おしてみよう。`, `答えは、${v}。ボタンを押してみよう。`); else say(ask, askV);   // しつもんを もういちど
  }
}

/* ---------- おしえる じかん ---------- */
const A = n => Array(n).fill('A'), B = n => Array(n).fill('B');
async function teachJoin(q, second) {
  World.set(A(q.a), q.b, 'B', false); eq(q);
  if (!second) { say(`はこに ピンクの クッキーが ${q.a}こ。おさらに きいろが ${q.b}こ あるよ。`, `箱にピンクのクッキーが${q.a}個。お皿に黄色が${q.b}個あるよ。`); await next(); }
  say(`きいろを ぜんぶ はこに いれよう。クッキーを タッチしてね。`, '黄色を全部、箱に入れよう。クッキーをタッチしてね。'); await taps(q.b); await wait(500);
  say('ぜんぶで なんこに なったかな？', '全部で何個になったかな？'); await quiz(q.a + q.b, 'ten', () => count(0, q.a + q.b));
  eq(q, { ans: q.a + q.b, done: true }); say(`${q.a}と ${q.b}を あわせると ${q.a + q.b}。これが たしざんだよ。`, `${q.a}と${q.b}を合わせると${q.a + q.b}。これが、たし算だよ。`); await next();
}
async function teachFill(a) {
  const q = { a, b: 10 - a, fill: true }, b = q.b; World.set(A(a), 9, 'B', false); eq(q);
  say(`この はこは 10こで いっぱい。いま ${a}こ はいっているよ。`, `この箱は10個でいっぱい。今、${a}個入っているよ。`); await next();
  World.glow(a, 10); say('ひかっている ところに クッキーを いれて、いっぱいに しよう。', '光っているところにクッキーを入れて、いっぱいにしよう。'); await taps(b); World.happy(); await wait(600);
  say('きいろの クッキーは なんこ いれた？', '黄色のクッキーは何個入れた？'); await quiz(b, 'ten', () => count(a, 10));
  eq(q, { ans: b, done: true }); say(`${a}は あと ${b}で 10。10を つくる なかまだね！`, `${a}は、あと${b}で10。10を作る仲間だね！`); await next();
}
async function teachTen(b) {
  const q = { a: 10, b }; World.set(A(10), b, 'B', true); eq(q);
  say('はこが 1つ いっぱい。これで 10こだよ。かぞえなくても わかるね。', '箱が一つ、いっぱい。これで10個だよ。数えなくてもわかるね。'); await next();
  say(`のこりの ${b}こは、となりの はこに いれよう。`, `残りの${b}個は、隣の箱に入れよう。`); await taps(b); await wait(500);
  say(`10と ${b}で いくつ？`, `10と${b}で、いくつ？`); await quiz(10 + b, 'digits', () => count(10, 10 + b, 11));
  eq(q, { ans: 10 + b, done: true }); say(`10と ${b}で ${10 + b}！`, `10と${b}で、${10 + b}！`); await next();
}
async function teachTeens(a, b) {
  const q = { a, b }, r = a - 10; World.set(A(a), b, 'B', true); eq(q);
  say(`${a}は、10と ${r}に わけられるね。`, `${a}は、10と${r}に分けられるね。`); eq(q, { ca: [10, r] }); await next();
  say(`10の はこは そのまま。${r}の ほうに ${b}こ いれよう。`, `10の箱はそのまま。${r}のほうに、${b}個入れよう。`); await taps(b); await wait(500);
  say(`${r}と ${b}で いくつ？`, `${r}と${b}で、いくつ？`); eq(q, { ca: [10, r], hold: true }); await quiz(r + b, 'ten', () => count(10, a + b));
  say(`10と ${r + b}で いくつ？`, `10と${r + b}で、いくつ？`); eq(q, { ca: [10, r] }); await quiz(a + b, 'digits', () => count(10, a + b, 11));
  eq(q, { ans: a + b, done: true, ca: [10, r] }); say(`${a}たす ${b}は ${a + b}！`, `${a}たす${b}は、${a + b}！`); await next();
}
// くりあがり：おおきい ほうを はこに いれて、ちいさい ほうを わける
const split = q => { const big = Math.max(q.a, q.b), aBig = q.a >= q.b, small = aBig ? q.b : q.a, need = 10 - big; return { big, small, need, rest: small - need, box: aBig ? A(big) : B(big), k: aBig ? 'B' : 'A', ch: aBig ? { cb: [need, small - need] } : { ca: [need, small - need] } }; };
async function teachCarry(q) {
  const s = split(q), sum = q.a + q.b, col = s.k === 'B' ? ['きいろ', '黄色'] : ['ピンク', 'ピンク'];
  World.set(s.box, s.small, s.k, true); eq(q, { hold: true });
  if (q.a < q.b) say(`${q.a}たす ${q.b}。${q.b}の ほうが 10に ちかいから、さきに はこに いれたよ。`, `${q.a}たす${q.b}。${q.b}のほうが10に近いから、先に箱に入れたよ。`);
  else say(`${q.a}たす ${q.b}。はこに ${q.a}こ はいっているよ。10こで いっぱいだね。`, `${q.a}たす${q.b}。箱に${q.a}個入っているよ。10個でいっぱいだね。`);
  await next();
  World.glow(s.big, 10); say(`${s.big}は、あと いくつで 10かな？`, `${s.big}は、あといくつで10かな？`); await quiz(s.need, 'ten', async () => { for (let i = s.big; i < 10; i++) await count(i, i + 1, i - s.big + 1); });
  say(`そう、あと ${s.need}！ ${col[0]}を ${s.need}こ いれて、10に しよう。`, `そう、あと${s.need}！${col[1]}を${s.need}個入れて、10にしよう。`); await taps(s.need); World.happy(); World.glow(0, 0); await wait(500);
  say(`10が できた！ ${s.small}こから ${s.need}こ つかったよ。のこりは なんこ？`, `10ができた！${s.small}個から${s.need}個使ったよ。残りは何個？`); await quiz(s.rest, 'ten');
  eq(q, { ...s.ch, hold: true }); say(`${s.small}を、${s.need}と ${s.rest}に わけたんだね。さくらんぼの かたちで かくよ。`, `${s.small}を、${s.need}と${s.rest}に分けたんだね。さくらんぼの形で書くよ。`); await next();
  say(`のこりを となりの はこへ。`, '残りを、隣の箱へ。'); await taps(s.rest); await wait(400);
  eq(q, s.ch); say(`10と ${s.rest}で いくつ？`, `10と${s.rest}で、いくつ？`); await quiz(sum, 'digits', () => count(10, sum, 11));
  eq(q, { ans: sum, done: true, ...s.ch }); say(`${q.a}たす ${q.b}は ${sum}！ 10を つくると かんたんだね。`, `${q.a}たす${q.b}は${sum}！10を作ると、簡単だね。`); await next();
}
const LESSON = [
  async () => { await teachJoin({ a: 2, b: 3 }); await teachJoin({ a: 1, b: 3 }, true); },
  async () => { await teachJoin({ a: 6, b: 2 }); await teachJoin({ a: 5, b: 4 }, true); },
  async () => { await teachFill(7); await teachFill(4); },
  async () => { await teachTen(3); await teachTen(6); },
  async () => { await teachTeens(12, 3); await teachTeens(14, 5); },
  async () => { await teachCarry({ a: 9, b: 4 }); await teachCarry({ a: 8, b: 5 }); },
  async () => { await teachCarry({ a: 7, b: 5 }); await teachCarry({ a: 3, b: 9 }); },
  async () => { await teachCarry({ a: 6, b: 7 }); await teachTeens(13, 4); }
];
function enter(st, mode) { run++; onNum = null; World.onTap = null; hush(); now = { st, mode }; for (const i of ['home', 'pick', 'done', 'count', 'hana', 'map', 'tRoom']) show(i, false); Bouken.leave(); World.pause(false); show('play', true); World.noGuest(); World.view('play'); $('pips').innerHTML = ''; }
async function lesson(i) {
  enter(i, 'learn'); await LESSON[i](); S.seen[i] = 1; save(); parade(); World.rain(); await wait(music(FANFARE) * 1000); say('よく できました！ じゃあ、おみせを あけるよ。', 'よくできました！じゃあ、お店を開けるよ。'); await next(); shop(i);
}

/* ---------- おみせ（れんしゅう） ---------- */
function choose(i) {
  if (i === 'review') return mix(weak().slice(0, 8));
  const pool = STAGES[i].pool, w = weak(), out = mix(w.filter(q => pool.includes(q))).slice(0, 3);
  out.push(...mix(w.filter(q => q.st < i && !pool.includes(q))).slice(0, 2));                    // まえの にがてを まぜる
  const src = i === 7 ? [...mix(STAGES[5].pool).slice(0, 3), ...mix(STAGES[6].pool).slice(0, 3), ...mix(STAGES[4].pool).slice(0, 1), ...mix(STAGES[1].pool).slice(0, 1), ...mix(pool)] : mix(pool);
  for (const q of src) if (out.length < 8 && !out.includes(q)) out.push(q);
  return mix(out);
}
function setup(q) {
  const sum = q.a + q.b; World.glow(0, 0);
  if (q.fill) World.set(A(q.a), 0, 'B', false); else if (carry(q)) { const s = split(q); World.set(s.box, s.small, s.k, true); } else World.set(A(q.a), q.b, 'B', q.a >= 10 || now.st === 7 || now.st === 'review');
  eq(q);
}
// せいかいの おいわい。まいかい ちがう しかけが おきる
let streak = 0, shown = rnd(4);
// 回る おいわいは 2かいに 1かい。こうしんの ときは、みんなで いっしょに 回る
const TRICKS = [() => { World.spin(); setTimeout(() => World.burst(), 1000); }, () => World.balloon(), () => { World.spin(); World.dance(); World.rain(); }, () => World.burst()];
function parade() { World.parade(); setTimeout(() => World.spin(), 700); }
function mark(text) { const h = $('hana'); h.querySelector('b').textContent = text; show('hana', false); void h.offsetWidth; show('hana', true); }
async function party(first) {
  streak = first ? streak + 1 : 0; const big = streak > 0 && streak % 3 === 0; World.happy(true);
  if (big) { parade(); World.burst(); } else TRICKS[shown % TRICKS.length]();
  mark(big ? `${streak}もん つづけて せいかい！` : first ? 'せいかい！' : 'できたね！');
  const sec = music(big ? FANFARE : TUNES[shown % TUNES.length]); shown++; await wait(sec * 1000);
}
function pips(list, i) { $('pips').innerHTML = list.map((q, j) => `<i class="${q.r || (j === i ? 'cur' : '')}"></i>`).join(''); }
async function hint(q) {
  drawPad('none'); World.onTap = null; const sum = q.a + q.b;
  if (q.fill) { World.glow(q.a, 10); say('あいている ところを かぞえてみよう。', '空いているところを数えてみよう。'); await spoken(300); await count(q.a, 10); say(`${q.a}は あと いくつで 10？`, `${q.a}は、あといくつで10？`); return; }
  if (carry(q)) {
    const s = split(q); World.glow(s.big, 10); say(`${s.big}は あと ${s.need}で 10。${s.small}を ${s.need}と ${s.rest}に わけよう。`, `${s.big}は、あと${s.need}で10。${s.small}を、${s.need}と${s.rest}に分けよう。`); eq(q, s.ch); await spoken(300);
    for (let n = 1; World.packed < 10; n++) { World.move(); await callNum(n); } World.glow(0, 0); sTen(); await wait(700); while (World.move()) { sTap(); await wait(550); } await wait(400); say(`10と ${s.rest}で いくつ？`, `10と${s.rest}で、いくつ？`); return;
  }
  say('いっしょに かぞえてみよう。', '一緒に数えてみよう。'); await spoken(200); while (World.move()) { sTap(); await wait(450); } await wait(600);
  if (q.a >= 10) { if (q.a > 10) eq(q, { ca: [10, q.a - 10] }); await count(10, sum, 11); } else await count(0, sum); say('ぜんぶで なんこ？', '全部で何個？');
}
async function shop(i) {
  const list = choose(i).map(q => ({ q, r: '' })), base = list.length; enter(i, 'play'); streak = 0; let good = 0, extra = 0;
  for (let j = 0; j < list.length; j++) {
    const it = list[j], q = it.q, ans = q.fill ? q.b : q.a + q.b; pips(list, j); World.guest(); setup(q);
    const mode = i !== 'review' && i < 3 || q.fill ? 'ten' : 'digits';
    if (q.fill) say(`10こ いりの はこに してね。あと なんこ いれる？`, `10個入りの箱にしてね。あと何個入れる？`); else say(`${q.a}こと ${q.b}こ ください！ ぜんぶで なんこ？`, `${q.a}個と、${q.b}個ください！全部で何個？`);
    let miss = 0;
    for (;;) {
      free(true); const a = await getNum(mode); World.onTap = null;
      if (a === ans) break; miss++; sHmm(); typed('');
      if (miss === 1) { say('おしい！ ヒントを だすね。', 'おしい！ヒントを出すね。'); drawPad('none'); await spoken(300); await hint(q); }
      else { const c = carry(q) ? split(q).ch : {}; eq(q, { ...c, ans, ghost: true }); say(`こたえは ${ans}。${ans}を おしてみよう。`, `答えは、${ans}。ボタンを押してみよう。`); }
    }
    drawPad('none'); const first = !miss; note(q, first); it.r = first ? 'ok' : 'ng'; if (j < base && first) good++;
    if (!first && extra < 3 && !it.again) { extra++; list.splice(Math.min(list.length, j + 3), 0, { q, r: '', again: true }); }  // すこし あとで もういちど
    pips(list, j);
    eq(q, { ans, done: true }); while (World.move()); if (q.fill && World.packed < 10) World.drop(q.b, 'B'); World.glow(0, 0); await party(first);   // おんがくの あとで こたえを よむ
    say(q.fill ? `せいかい！ ${q.a}と ${q.b}で 10。` : `せいかい！ ${q.a}たす ${q.b}は ${ans}。`, q.fill ? `正解！${q.a}と${q.b}で10。` : `正解！${q.a}たす${q.b}は、${ans}。`); await spoken(900); show('hana', false);           // よみおわるまで つぎへ すすまない
  }
  finish(i, list, base);
}
function finish(i, list, base) {
  const firstTry = list.filter(x => !x.again), good = firstTry.filter(x => x.r === 'ok').length, n = good >= base * .87 ? 3 : good >= base * .6 ? 2 : 1;
  World.noGuest(); World.clear(); World.rain(); World.balloon(); parade(); const sec = music(FANFARE);
  const rev = i === 'review', had = S.stars[i] || 0, A = adv(), go = !rev && n >= 2 && !A.done[i]; if (!rev) { S.stars[i] = Math.max(had, n); if (go) A.done[i] = 1; save(); }
  $('dStars').innerHTML = stars(n); const prize = !rev && n === 3 && had < 3;
  $('dMsg').textContent = n === 3 ? 'すばらしい！ よく できたね！' : n === 2 ? 'よく できました！' : 'さいごまで できたね！';
  $('dSub').textContent = `${base}もんの うち ${good}もん、1かいで できたよ。` + (prize ? ' ごほうびの クッキーが たなに かざられました。' : '') + (!rev && !go && !A.done[i] ? ' ほしを 2つ あつめると、ちずを すすめるよ。' : '');
  const up = !rev && i < 7 && open(i + 1); show('dNext', go || up || (!rev && n < 2)); $('dNext').textContent = go ? 'ちずを すすむ！' : up ? 'つぎの レッスンへ' : 'もういちど おしえてもらう';
  $('dNext').onclick = () => go ? map(i) : up ? pick(i + 1) : lesson(i); show('dAgain', !rev || weak().length > 0); $('dAgain').onclick = () => shop(i);
  now = null; const id = run; setTimeout(() => { if (id !== run) return; show('done', true); speak(n === 3 ? 'すばらしい！よくできたね！' : n === 2 ? 'よくできました！' : '最後までできたね！'); }, sec * 1000 + 500); 
}

/* ---------- がめん ---------- */
function home() {
  run++; onNum = null; World.onTap = null; now = null; hush(); for (const i of ['play', 'pick', 'done', 'count', 'recs', 'hana', 'map', 'tRoom']) show(i, false); Bouken.leave(); World.pause(false); show('home', true); $('bMap').textContent = `ぼうけんの ちず ${Bouken.upto(adv().done)}/8`;
  const cur = STAGES.findIndex((_, i) => open(i) && (S.stars[i] || 0) < 2);
  $('stages').innerHTML = STAGES.map((s, i) => `<button data-i="${i}" class="${s.up ? 'up ' : ''}${open(i) ? '' : 'lock '}${i === cur ? 'now' : ''}"><b>${i + 1}</b><span>${s.name}</span>${open(i) ? stars(S.stars[i] || 0) : '<small>まだ ひらかないよ</small>'}</button>`).join('');
  show('bReview', weak().length >= 2); $('shelf').innerHTML = STAGES.map((s, i) => { const on = S.stars[i] === 3; return `<img src="img/prize${i}.webp" class="${on ? '' : 'no'}" alt="${s.name}の ごほうび${on ? '' : '（まだ）'}">`; }).join(''); World.view('home');
}
// ぼうけんの ちず（bouken.js）。from を わたすと、その ばしょまで すすむ ようすを みせる
function map(from, demo) {
  run++; onNum = null; World.onTap = null; now = null; hush(); for (const i of ['home', 'play', 'pick', 'done', 'count', 'recs', 'hana', 'tRoom']) show(i, false); show('map', true); World.pause(true);
  const A = demo ? { t: demo.t, done: {} } : adv(); Bouken.show({ t: A.t, done: A.done, from: typeof from === 'number' ? from : undefined, demo: !!demo });
}
let demoOn = false;
const TREASURE = { m: [67, 72, 76, 79, 0, 76, 79, 84, 0, 81, 84, 89, 88, 0, 86, 83, 84, 0, 88, 91, 96], b: [48, 48, 53, 55, 48] };
Bouken.api = {
  names: STAGES.map(s => s.name), tone: n => tone(n), hush, music: big => music(big ? TREASURE : TUNES[shown++ % TUNES.length]),
  grand: () => { if (!snd) return null; try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); const o = grand(ac); return () => { try { o.disconnect(); } catch (e) {} }; } catch (e) { return null; } },
  praise: () => speak('すばらしい！よくできました！', true),
  arrive: n => speak(n ? `お城まで、あと${n}つだよ。` : 'お城に着いたよ！中に、何があるかな？', true),   // ちずを すすんだ あとの こえ
  play: i => { pick(i); }, next: () => map(), won: t => { if (!demoOn && adv().t === t) { S.adv = { t: t + 1, done: {} }; save(); } }
};
$('bMap').onclick = () => { demoOn = false; tone([660, 880]); map(); }; $('mBack').onclick = () => { demoOn = false; home(); };
$('rFin').onclick = () => { show('recs', false); World.pause(true); Bouken.finale(4, records, 'きろくに もどる'); };
$('rDemo').onclick = () => { demoOn = true; map(undefined, { t: 0 }); };
function pick(i) { home(); const s = STAGES[i]; $('pName').textContent = s.name; $('pEx').textContent = 'たとえば　' + s.ex; $('pLearn').onclick = () => lesson(i); $('pPlay').onclick = () => shop(i); const seen = S.seen[i]; $('pLearn').className = seen ? '' : 'go'; $('pPlay').className = seen ? 'go' : ''; show('pick', true); $(seen ? 'pPlay' : 'pLearn').focus({ preventScroll: true }); }
$('stages').onclick = e => { const b = e.target.closest('button'); if (!b) return; const i = +b.dataset.i; tone([660]); if (open(i)) pick(i); else speak('前のレッスンで、星を二つ集めると開くよ。'); };
$('pNo').onclick = $('dHome').onclick = $('bHome').onclick = home; $('dMap').onclick = () => map(); $('bReview').onclick = () => shop('review');
let sure = false;
function records() {
  const all = Object.values(S.days).reduce((a, b) => a + b, 0), ds = range(0, 13).reverse().map(o => [today(o), S.days[today(o)] || 0]), mx = Math.max(8, ...ds.map(x => x[1]));
  $('rN').textContent = all; $('rD').textContent = Object.keys(S.days).length; $('rS').textContent = Object.values(S.stars).reduce((a, b) => a + b, 0) + '/24';
  $('rDays').innerHTML = ds.map(([k, n]) => `<div>${n || ''}<i style="height:${n / mx * 70}%"></i><small>${+k.slice(8)}</small></div>`).join('');
  $('weak').innerHTML = weak().slice(0, 10).map(q => `<span>${q.fill ? q.a + ' + □ = 10' : q.a + ' + ' + q.b}</span>`).join('') || '<p>まだ ありません。まちがえた式が出ると、ここに並びます。</p>';
  $('where').textContent = saveDoc && saved ? '記録は、このページを開いているClaudeのアカウントに保存されています。' : '記録は、この端末のこのブラウザだけに保存されています。';
  $('rAll').checked = S.all; sure = false; $('rReset').textContent = '記録を消す'; show('recs', true); voiceUi();
}
function voiceUi() {
  const all = jaVoices(); $('vSel').replaceChildren(...all.map(v => { const o = document.createElement('option'); o.value = v.voiceURI; o.textContent = v.name + (rank(v) === 0 ? '（自然な声）' : ''); return o; }));
  show('vRow', all.length > 0); if (voice) $('vSel').value = voice.voiceURI; $('vPace').value = String(pace);
  $('vNote').textContent = (Object.keys(CLIP).length ? '声の版：12月29日の第35版。店長の声は、録音した声です。録音を鳴らせないときだけ、上で選んだ声が読みます。' : '') + (!all.length ? 'この端末には、日本語の声が見つかりませんでした。' : all.some(v => rank(v) === 0) ? '「自然な声」と書かれたものがおすすめです。' : 'この画面で使える声は、機械的に聞こえることがあります。Microsoft Edge（マイクロソフト エッジ）でこのページを開くと、より自然な声が選べることがあります。');
}
const keepV = () => { try { localStorage.setItem(KEY + '-voice', pickV); localStorage.setItem(KEY + '-pace', pace); } catch (e) {} };
const tryV = () => { const was = lastV, on = snd; snd = true; speak('9個と4個ください！全部で何個？9たす4は、13。'); snd = on; lastV = was; };
$('vSel').onchange = e => { pickV = e.target.value; findVoice(); keepV(); tryV(); }; $('vPace').onchange = e => { pace = +e.target.value; keepV(); tryV(); }; $('vTry').onclick = tryV;
$('bRec').onclick = records; $('rClose').onclick = home; $('rAll').onchange = e => { S.all = e.target.checked; save(); };
$('rReset').onclick = () => { if (!sure) { sure = true; $('rReset').textContent = '本当に消す（元に戻せません）'; return; } S = { ...blank(), epoch: S.epoch + 1 }; save(); records(); };

const hot = window.claude?.hot; hot?.snapshot?.(() => ({ now }));
const start = s => { home(); if (s?.now) s.now.mode === 'learn' ? lesson(s.now.st) : shop(s.now.st); };
hot?.ready ? hot.ready(start) : start(hot?.data);
}
