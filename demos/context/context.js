import { createDots } from './dots.js';
import { landscape, resample, between } from './landscape.js';
import { createNetwork, SOUND, SECONDS as SHOWN } from './network.js';
import { createThreads } from './threads.js';
import { createBrain } from './brain.js';
import { createListener } from './listen.js';
import { canListen } from './mic.js';
import { createTrial } from './trial.js';

const $ = id => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const stage = $('stage'), canvas = $('scene'), layer = $('dots-layer'), over = $('net-layer'), ctx = canvas.getContext('2d'); let card = null; try { card = createThreads(over); } catch (e) { console.warn(e.message); }
const panels = [...document.querySelectorAll('.panel')], LAST = panels.length - 1;
const [DAY, RECORD, NETWORK, CONTEXT, BETTER, WHERE, FIELD, SWAP, MAP, DISTANCE, FOUR, GAIN, RATE, FREQ, SHAPE, PEOPLE, TRY, FLEXIBLE, PAPER] = panels.keys();

// Color. Blue is sound, orange is the room, purple is the two together. Behaviors and aspects keep their colors from Figs. 3 and 4.
const INK = '#26272b', SOFT = '#6d6873', LINE = '#d9d4db', WIRE = '#b3acb6', BLUE = '#0b72ad', ORANGE = '#d2600f', PURPLE = '#8442a3', SLATE = '#47525f';
const BEHAVIORS = ['spoken', 'task', 'unattended', 'phone', 'rest'], HUE = { spoken: '#E4572E', task: '#EE62A3', unattended: '#CDB071', phone: '#98A31A', rest: '#22A39A' };
const NAMES = { spoken: 'being spoken to', task: 'doing a task', unattended: 'idle', phone: 'on their phone', rest: 'resting, eyes closed' };
const ASPECTS = ['gain', 'rate', 'freq', 'shape'], TONE = { gain: '#a3173f', rate: '#e07416', freq: '#229a55', shape: '#2e6fac' };
const TITLE = { gain: 'Gain', rate: 'Modulation rate', freq: 'Frequency tuning', shape: 'Divergence' };
const SHORT = { spoken: 'spoken to', task: 'doing a task', unattended: 'idle', phone: 'on their phone', rest: 'resting' }, TINY = { spoken: 'spoken to', task: 'task', unattended: 'idle', phone: 'phone', rest: 'resting' }, DARK = { spoken: '#ca4823', task: '#ce3580', unattended: '#8a7036', phone: '#71790f', rest: '#16817a' };
const SMALL = { [ORANGE]: '#bb560d', [TONE.rate]: '#b25c12', [TONE.freq]: '#1d8449' };   // small labels need a little more contrast than headings and dots

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); }, ease = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), rgba = (c, a) => `rgba(${hex(c).join()},${a})`;
const blend = (a, b, t) => { const A = hex(a), B = hex(b); return '#' + A.map((v, i) => Math.round(mix(v, B[i], t)).toString(16).padStart(2, '0')).join(''); };
const shade = s => s < .5 ? blend('#0a6199', '#ebe7ea', s * 2) : blend('#ebe7ea', '#cb560b', s * 2 - 1);
const box = (x, y, w, h, a = 1) => ({ x, y, w, h, a });
const glide = (A, B, t) => { const o = {}; for (const k in A) o[k] = typeof A[k] === 'number' ? mix(A[k], B[k], t) : A[k]; return o; };

/* ---------- Scroll. Each panel holds still, then hands over to the next. ---------- */
const hold = panels.map(() => .5), move = panels.map(() => .5); hold[DAY] = .85; hold[RECORD] = .55; for (const i of [NETWORK, CONTEXT, SWAP, MAP, DISTANCE]) hold[i] = .7; for (const i of [GAIN, RATE, FREQ, SHAPE]) hold[i] = .42; for (const i of [GAIN, RATE, FREQ]) move[i] = .4; move[CONTEXT] = .66; hold[TRY] = .7; hold[LAST] = .12;
const start = [0]; for (let i = 1; i <= LAST; i++) start[i] = start[i - 1] + hold[i - 1] + move[i - 1];
$('story').style.setProperty('--screens', (start[LAST] + hold[LAST] + 1).toFixed(3));
let W = 0, H = 0, dpr = 1, zoom = 1, phone = false, squat = false, narrow = false, p = 0, held = 0, active = -1, now = 0, last = 0, dirty = true, L = null;
const since = panels.map(() => null);
function locate() {
  const x = Math.max(0, scrollY / Math.max(1, stage.offsetHeight)); let i = LAST; while (i > 0 && x < start[i]) i--;
  const over = x - start[i] - hold[i]; p = i < LAST && over > 0 ? i + Math.min(1, over / move[i]) : i; held = clamp((x - start[i]) / hold[i]); if (reduced.matches) p = Math.round(p);
}
const arrived = i => since[i] == null ? 0 : (now - since[i]) / 1000;
// Seconds a panel has been building. It is finished once the reader has gone on, and keeps its state while it fades when the reader goes back up.
const reading = panels.map(() => 0), clockOf = i => reduced.matches ? 99 : reading[i];
const leftAt = panels.map(() => 0), tick = () => panels.forEach((_, i) => {   // a slide that is left early hurries through what remains during the first third of the way
  const q = p - i; if (!q) reading[i] = leftAt[i] = arrived(i); else if (q > .35) reading[i] = leftAt[i] = 99; else if (q > 0) reading[i] = leftAt[i] > 90 ? 99 : mix(leftAt[i], Math.max(leftAt[i], 10), q / .35); else if (q < -.62) reading[i] = leftAt[i] = 0;
});

/* ---------- Data ---------- */
let sites, order272, day, dots, fig4, fields, swap, results, sentence, moments, net, pulse, swapSound, scenes, contexts, people, img = {};
const get = async (f, as) => { const r = await fetch('data/' + f); if (!r.ok) throw Error(f); return r[as](); };
const image = f => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(Error(f)); i.src = 'assets/' + f; });
async function load() {
  let failed = false; $('trouble').hidden = true; const all = jobs => Promise.all(jobs.map(j => j.catch(e => { console.warn('Could not load', e.message); failed = true; }).then(() => { dirty = true; })));
  // What the first slide shows comes first.
  await all([
    Promise.all([get('day.bin', 'arrayBuffer'), get('aspects.bin', 'arrayBuffer'), get('figure4.json', 'json'), get('most.bin', 'arrayBuffer'), get('day.json', 'json'), get('moments.json', 'json')]).then(setDay), image('situations.webp').then(v => { img.situations = v; }),
    Promise.all([get('scenes.json', 'json'), get('scenes.bin', 'arrayBuffer')]).then(([v, b]) => { const a = new Uint8Array(b), one = i => resample(Float32Array.from(a.subarray(i * 640, (i + 1) * 640), q => q / 255), 40, 16, 170, 42); scenes = { ...v, sound: v.order.map((k, i) => one(i)), features: a.subarray(3200) }; })
  ]);
  await all([
    get('sites.json', 'json').then(setSites), image('brain.webp').then(v => { img.brain = v; }), Promise.all([get('net.json', 'json'), get('net.bin', 'arrayBuffer')]).then(([v, b]) => { net = createNetwork(v, b, { sound: BLUE, context: ORANGE, both: PURPLE }); pulse = Array(272).fill(-1); v.sites.forEach((n, j) => { pulse[n] = j; }); }),
    Promise.all([get('brain.json', 'json'), get('brain.bin', 'arrayBuffer')]).then(([v, b]) => makeBrain(v, b)).catch(e => console.warn('The brain stays a picture', e.message)), image('room-illustration.webp').then(v => { img.room = v; }), get('results.json', 'json').then(v => { results = v; }), get('fields.bin', 'arrayBuffer').then(setFields),
    Promise.all([get('sentence.json', 'json'), get('sentence.bin', 'arrayBuffer')]).then(setSentence), get('swap.json', 'json').then(v => { swap = v; }), get('swap-context.bin', 'arrayBuffer').then(b => { contexts = new Uint8Array(b); }), listener.load().then(able => { if (!able) silent(sounds, 3); placed = ''; }), get('swap-sound.bin', 'arrayBuffer').then(b => { swapSound = resample(Float32Array.from(new Uint8Array(b), v => v / 255), 60, 16, 420, 42); }), get('people.bin', 'arrayBuffer').then(b => { people = new Uint8Array(b); }), trial.load().then(async () => { if (!canListen() || !trial.able() || !await get('encoder-context.json', 'json').then(() => true, () => false)) silent(picks, 17); })
  ]);
  $('trouble').hidden = !failed; reel(); prepare();
}
$('retry').addEventListener('click', load);

function setDay([points, aspects, f, most, clock, m]) {
  fig4 = f; moments = m; const d = new DataView(points), n = points.byteLength / 5, A = new Int8Array(aspects), [x0, x1, y0, y1] = f.edges, winner = new Uint8Array(most);
  day = { x: new Float32Array(n), y: new Float32Array(n), label: new Uint8Array(n), speech: new Uint8Array(n), layer: new Uint8Array(n), sure: new Uint8Array(n), most: new Uint8Array(n), col: new Uint16Array(n), row: new Uint8Array(n) }; for (const k of ASPECTS) day[k] = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = day.x[i] = d.getUint16(i * 5, true) / 65535, y = day.y[i] = d.getUint16(i * 5 + 2, true) / 65535, b = d.getUint8(i * 5 + 4); day.label[i] = b & 7; day.speech[i] = b >> 3 & 3; day.sure[i] = b >> 5; day.layer[i] = (b & 7) === 5 ? 0 : (b & 7) === 2 ? 1 : 2;
    const cx = clamp(Math.floor((x - x0) / (x1 - x0) * 100), 0, 99), cy = clamp(Math.floor((y - y0) / (y1 - y0) * 100), 0, 99); ASPECTS.forEach((k, j) => { const v = A[j * 1e4 + cy * 100 + cx]; day[k][i] = v === -128 ? -2 : v / 127; }); day.most[i] = winner[(99 - cy) * 100 + cx];
  }
  for (const k of ['gain', 'rate', 'freq']) { let all = 0, count = 0; for (let i = 0; i < n; i++) if (day.label[i] === 2 && day.sure[i] && day.speech[i] === 1 && day[k][i] > -1.5) { all += day[k][i]; count++; } for (let i = 0; i < n; i++) if (day[k][i] > -1.5) day[k][i] = clamp(day[k][i] - all / count, -1, 1); }   // zero is the average idle second, as for the rows
  let at = 0; clock.clips.forEach((count, c) => { for (let k = 0; k < count; k++, at++) { day.col[at] = c; day.row[at] = clock.first + k; } }); day.hours = clock.hours; day.night = clock.night; day.gaps = clock.gaps; day.born = performance.now();
  const make = () => { dots = createDots(layer, day, { behavior: BEHAVIORS.map(b => HUE[b]), aspect: ASPECTS.map(a => TONE[a]), sound: BLUE }); }; make(); again(layer, make); if (L) size();
}
function setFields(b) {
  const a = Float32Array.from(new Int8Array(b), v => v / 127), at = (i, from = 0) => resample(a.subarray(i * 1250, (i + 1) * 1250), 25, 50, 58, 74, from);
  fields = { pair: Object.fromEntries(ASPECTS.map((k, i) => [k, [at(i * 2, i === 3 ? 9 : 12), at(i * 2 + 1, i === 3 ? 9 : 12)]])), near: [at(8), at(9)], far: [at(10), at(11)], usual: at(12, 6), unusual: at(13, 6) };
}
function setSites(v) {
  sites = v; v.color = v.share.map(q => shade(Math.min(1, q / .6))); v.rim = v.color.map(c => blend(c, INK, .32)); const n = v.sound.length, d = v.y.map((y, i) => Math.hypot(y + 22, v.z[i] - 10)), rank = [...d.keys()].sort((a, b) => d[a] - d[b]); v.near = Array(n); rank.forEach((k, i) => { v.near[k] = i / n; });
  order272 = [...v.share.keys()].sort((a, b) => Math.abs(v.share[a] - .3) - Math.abs(v.share[b] - .3));
}
function setSentence([v, b]) { sentence = v; v.level = new Uint8Array(b); v.map = resample(Float32Array.from(new Uint8Array(b), x => x / 255), v.frames, v.bands, 190, 62); }
/* ---------- Layout. Every panel is measured, then centered as one block. ---------- */
const TRIO = ['spoken', 'task', 'unattended'], ASPECT = 2459 / 1869, CLIPS = 358, LABELED = 30, ROWS = 82;   // the day has 358 clips; speech is labeled from second 30, and every clip lasts to second 111
const inRows = (x, y, w, h, lines, first, rows, gap, pause = 0) => { const per = Math.ceil(CLIPS / lines), u = Math.min((w - pause) / per, (h - gap * (lines - 1)) / rows / lines), W1 = per * u + pause, H1 = (rows * u) * lines + gap * (lines - 1); return { x: x + (w - W1) / 2, y: y + (h - H1) / 2, px: u, py: u, per, first, rows, gap, pause, lines, w: W1, h: H1 }; };
const column = (G, c) => { const l = Math.floor(c / G.per); return [G.x + (c - l * G.per + .5) * G.px + (day && c >= day.night ? G.pause : 0), G.y + l * (G.rows * G.py + G.gap)]; };   // where a clip stands
function size() { canvas.width = layer.width = over.width = Math.round(W * dpr); canvas.height = layer.height = over.height = Math.round(H * dpr); layer.cleared = (layer.cleared || 0) + 1; }
function layout() {
  W = stage.clientWidth; H = stage.clientHeight; phone = W <= 760; squat = H <= 520 && W >= 560; narrow = W < 1000 && !squat; zoom = phone || squat ? 1 : clamp(Math.min(W / 1440, H / 900), Math.min(.86, W / 1160), 1.5); stage.style.setProperty('--u', zoom.toFixed(3)); dpr = Math.min(devicePixelRatio || 1, phone ? 2.5 : 2); size();
  const top = squat ? 12 : phone ? 48 : 44, bottom = squat ? 10 : phone ? 38 : 42, small = phone && !squat;
  const block = (i, want, { control = 0, least = 120, wide = 1080, share = .86, foot = bottom, head: fixed = 0, note: gap = 24 } = {}) => {
    const head = panels[i].querySelector('h1,h2'), note = panels[i].querySelector('.second'), hh = Math.max(fixed, head.offsetHeight), nh = note ? note.offsetHeight : 0, g1 = squat ? 10 : phone ? 20 : Math.min(44 * zoom, H * .048), g2 = squat ? 7 : phone ? 12 : gap, gc = squat ? 5 : phone ? 12 : 22, rest = hh + g1 + (control ? gc + control : 0) + (nh ? g2 + nh : 0);
    const h = Math.max(least, Math.min(want * zoom, H - top - foot - rest)), w = Math.min(wide * zoom, W * share, phone ? W - 32 : 1e4); let y = top + Math.max(0, (H - top - foot - rest - h) * .47); head.style.top = y + (hh - head.offsetHeight) + 'px'; y += hh + g1; const f = { x: (W - w) / 2, y, w, h, cx: W / 2, cy: y + h / 2 }; y += h; if (control) { f.control = y + gc; y += gc + control; } if (nh) note.style.top = y + g2 + 'px'; return f;
  };
  const brainIn = (cx, cy, w, a = 1) => box(cx - w / 2, cy - w / ASPECT / 2, w, w / ASPECT, a), z = zoom, tabsH = $('tabs').offsetHeight;
  L = { brain: {}, map: {} };
  // One day
  const lines = H > W * 1.15 ? 2 : 1, dayW = Math.min(1180 * z, small ? W - 32 : W * .86), axis = small ? 27 : squat ? 22 : 38 * z, pause = small ? 7 : 16 * z, tw = small ? (W - 48) / 3 : squat ? 92 : 236 * z, th = tw * .625, rise = small ? 14 : squat ? 8 : 24 * z, tall_ = lines > 1 ? (dayW - pause) / Math.ceil(CLIPS / lines) * ROWS * lines + axis : squat ? 52 : 150 * z;
  let f = block(DAY, (tall_ + axis + rise + th) / z, { wide: 1180, foot: phone ? 66 : 58, note: 18 * z }); const bandH = f.h - axis - rise - th;
  L.band = lines > 1 ? inRows(f.x, f.y, f.w, bandH, lines, LABELED, ROWS, axis, pause) : { ...box(f.x, f.y, f.w, bandH), px: (f.w - pause) / CLIPS, py: bandH / ROWS, per: CLIPS, first: LABELED, rows: ROWS, gap: 0, pause, lines: 1 }; L.axis = axis;
  { const r = stage.getBoundingClientRect(), c = [...panels[DAY].querySelectorAll('.second em')].map(e => { const q = e.getBoundingClientRect(); return q.left + q.width / 2 - r.left; }), d = tw + (small ? 8 : 18 * z); if (small) c.splice(0, 3, 16 + tw / 2, W / 2, W - 16 - tw / 2); c[1] = clamp(c[1] || W / 2, W / 2 - 40 * z, W / 2 + 60 * z); if (!small) { c[0] = Math.max(f.x + tw / 2 - 4, Math.min(c[0] || 0, c[1] - d)); c[2] = Math.min(f.x + f.w - tw / 2, Math.max(c[2] || 0, c[1] + d)); } L.trio = Object.fromEntries(TRIO.map((k, i) => [k, box(c[i] - tw / 2, f.y + bandH + axis + rise, tw, th)])); }
  // Fifty seconds of it: what the camera sees, what the room sounds like, and four recording sites, joined to their places on the brain
  f = block(RECORD, small ? 372 : squat ? 214 : 596, { wide: 1220, share: .91 }); { const side = small ? 0 : (squat ? 84 : 122 * z), bw = small ? 0 : f.w * .26, x = f.x + side, w = f.w - side - (small ? 0 : bw + f.w * .06), line = small ? 18 : squat ? 12 : 30 * z, open = small ? 34 : squat ? 16 : 44 * z, n = 5, g = small ? 4 : 8 * z, fw = Math.min((w - g * (n - 1)) / n, squat ? 74 : 1e3), fh = fw * .625, words = small ? 22 : squat ? 16 : 28 * z, lab = small ? 20 : 0, rest = f.h - line - open - fh - words - 3 * lab - (small ? 6 : squat ? 14 : 44 * z) - (small || squat ? 0 : 24 * z), hs = rest * .33;
    L.timeline = { ...box(x, f.y, w, line), px: (w - pause * .3) / CLIPS, py: line / ROWS, per: CLIPS, first: LABELED, rows: ROWS, gap: 0, pause: pause * .3, lines: 1 }; let y = f.y + line + open + lab; L.frames = { x, y, w: fw, h: fh, step: (w - fw) / (n - 1), n }; y += fh; L.words = box(x, y + (small ? 5 : 8 * z), w, words); y += words + (small ? 2 : squat ? 4 : 18 * z) + lab; L.hearing = box(x, y, w, hs); y += hs + (small ? 4 : squat ? 8 : 26 * z) + lab; L.activity = box(x, y, w, rest - hs); L.side = side; if (bw) L.brain[RECORD] = brainIn(f.x + f.w - bw / 2, mix(L.hearing.y, y + rest - hs, .34), bw); }
  // The network, then the network with context. Both share one size and differ only in height, so nothing jumps.
  { const row = $('sounds').offsetHeight, curve = small ? 78 : 0, a = block(NETWORK, small ? 104 : squat ? 150 : 270, { wide: 1240, share: .92, control: row + curve, note: 40 * z }), b = block(CONTEXT, small ? 300 : squat ? 236 : 580, { wide: 1240, share: .92 }); let u = Math.min(a.w / 1234, a.h / 262), up = Math.min(330 * u, b.h - 222 * u); if (up < 240 * u) { u = b.h / 462; up = 240 * u; } const x = (W - 1234 * u) / 2, y = [a.y + a.h / 2, b.y + b.h - 126 * u - Math.max(0, b.h - up - 222 * u) / 2]; L.net = { u, up, x, y, row: a.control + curve, reply: small ? box(W * .3, a.control + 14, W * .7 - 20, 42) : box(x + 976 * u, a.control + (squat ? -4 : -3 * z), 258 * u, squat ? 28 : 75 * z) }; for (const [i, k] of [[NETWORK, 0], [CONTEXT, 1]]) L.brain[i] = brainIn(x + 1069 * u, y[k] - 6 * u, 330 * u); }
  // Accuracy, and where
  f = block(BETTER, small ? 280 : squat ? 200 : 420, { wide: 1200, share: .88, note: 30 * z });
  L.plot = box(f.x, f.y + (small ? 40 : 56 * z), f.w, f.h - (small ? 74 : 108 * z)); swarmed = null;
  f = block(WHERE, small ? 320 : squat ? 210 : 590, { note: 26 * z });
  let bw = Math.min(f.w, f.h * ASPECT, 800 * z); L.brain[WHERE] = brainIn(f.cx, f.cy, bw);
  // The day arranged by context, with a picture for each behavior beside the place where it gathers
  f = block(MAP, small ? 400 : squat ? 200 : 590, { wide: 1220, share: .9, note: 20 * z });
  { const s = Math.min(f.h - (small ? 66 : 0), f.w); L.map[MAP] = box(f.cx - s / 2, f.y, s, s); const w = Math.min(small ? W - 32 : W * .86, 1180 * z); L.band2 = inRows((W - w) / 2, f.y, w, f.h, lines, 2, 110, lines > 1 ? 10 : 0, pause);
    const ph = small ? 0 : Math.min((squat ? 60 : 136) * z, (f.w - s - 120 * z) / 2 * .625, f.h / 3 - (squat ? 6 : 34 * z)), pw = ph * 1.6, step_ = (f.h - ph - 26 * z) / 2, xl = f.x + 4 * z, xr = f.x + f.w - pw - 4 * z; L.around = small ? Object.fromEntries(['rest', 'phone', 'task', 'spoken', 'unattended'].map((k, i) => { const w = (W - 32 - 4 * 6) / 5; return [k, box(16 + i * (w + 6), f.y + s + 8, w, w * .625)]; })) : pw < 60 ? null : { phone: box(xl, f.y + step_, pw, ph), task: box(xl, f.y + 2 * step_, pw, ph), rest: box(xr, f.y, pw, ph), unattended: box(xr, f.y + step_, pw, ph), spoken: box(xr, f.y + 2 * step_, pw, ph) }; }
  // The receptive field, then the swap. The brain keeps its place.
  f = block(FIELD, small ? 270 : squat ? 170 : 410, { wide: 1220, share: .9, control: $('say').offsetHeight, note: 20 * z }); L.say = f.control;
  { const b = small ? 0 : 262 * z, x = f.x + (b ? b + 62 * z : 0), w = f.x + f.w - x - (b ? 58 * z : 0), words = small ? 22 : 34 * z, h = f.h - words; L.sound = box(x, f.y + words, w, h * .66); L.reply = box(x, f.y + words + h * .74, w, h * .26); if (b) L.brain[FIELD] = brainIn(f.x + b / 2, L.sound.y + L.sound.h / 2 + 6 * z, b); }
  f = block(SWAP, small ? 340 : squat ? 200 : 540, { wide: 1240, share: .91, note: 30 * z });
  if (small) { const x = f.x, lab = 16, top_ = 34, gap = 10, q = (f.h - 3 * lab - top_ - 2 * gap) / 2, fw = f.w * .25, g = 8, tx = x + 2 * fw + g + 12, tw = f.x + f.w - tx; let y = f.y + lab; L.clouds = [0, 1].map(i => box(x + i * (fw + g), y, fw, top_)); L.same = box(tx, y, tw, top_); y += top_ + gap; L.rowsOf = ['near', 'far'].map(k => { y += lab; const r = { k, nx: x, ny: y - lab * .52, A: box(x, y, fw, q), B: box(x + fw + g, y, fw, q), trace: box(tx, y, tw, q) }; y += q + gap; return r; }); L.bands = null; for (const r of L.rowsOf) { r.A = whole(r.A); r.B = whole(r.B); } L.same = whole(L.same); }
  else { const b = squat ? 150 : 290 * z, name = squat ? 84 : 122 * z, x = f.x + b + name + (squat ? 24 : 40 * z), head = squat ? 26 : 46 * z, top_ = squat ? 26 : 62 * z, foot = squat ? 16 : 34 * z, gap = squat ? 6 : 18 * z, q = (f.h - head - top_ - foot - 2 * gap) / 2, fw = clamp(q * .98, 48, 168 * z), g = squat ? 16 : 34 * z, tx = x + 2 * fw + g + (squat ? 24 : 46 * z), tw = f.x + f.w - tx; let y = f.y + head;
    L.clouds = [0, 1].map(i => box(x + i * (fw + g), y, fw, top_)); L.same = box(tx, y, tw, top_); y += top_ + gap; L.rowsOf = ['near', 'far'].map(k => { const r = { k, nx: x - (squat ? 12 : 24 * z), ny: y + q / 2, name, A: box(x, y, fw, q), B: box(x + fw + g, y, fw, q), trace: box(tx, y, tw, q) }; y += q + gap; return r; }); for (const r of L.rowsOf) { r.A = whole(r.A); r.B = whole(r.B); } L.same = whole(L.same); L.bands = L.clouds.map(c => box(c.x - g * .32, f.y - 4 * z, fw + g * .64, f.h - foot + 14 * z)); L.brain[SWAP] = brainIn(f.x + b / 2, (L.rowsOf[0].A.y + L.rowsOf[1].A.y + q) / 2, b); }
  // Distance between contexts: the map, the two situations being swapped, and how much the field changes
  f = block(DISTANCE, small ? 380 : squat ? 210 : 500, { wide: 1220, share: .9, note: 22 * z });
  if (small) { const s = Math.min(214, f.h * .55); L.map[DISTANCE] = box(f.cx - s / 2, f.y, s, s); L.dose = box(f.x + 34, f.y + s + 34, f.w - 58, f.h - s - 66); L.pair = null; }
  else { const s = Math.min(f.h, f.w * .4), pw = squat ? 90 : 196 * z, ph = pw * .625, px = f.x + s + 34 * z, dx = px + pw + 92 * z; L.map[DISTANCE] = box(f.x, f.y + (f.h - s) / 2, s, s); L.pair = [box(px, f.cy - ph - 40 * z, pw, ph), box(px, f.cy + 26 * z, pw, ph)]; L.dose = box(dx, f.y + (squat ? 26 : 50 * z), f.x + f.w - dx - (squat ? 30 : 46 * z), f.h - (squat ? 66 : 112 * z)); }
  // Four ways to change
  f = block(FOUR, small ? 400 : squat ? 200 : 470, { wide: 1220, share: .9, note: 30 * z });
  L.four = ASPECTS.map((a, i) => { if (small) { const h = (f.h - 46) / 4, y = f.y + i * (h + 11), w = Math.min(h * 1.02, f.w * .3); return { x: f.x, y: y + h * .3, F: box(f.x + f.w - w - 30, y, w, h) }; } const g = 64 * z, pad = squat ? 0 : Math.max(0, 80 * z - f.x), c = (f.w - pad - 3 * g) / 4, x = f.x + pad + i * (c + g), t = squat ? 34 : 70 * z, foot = squat ? 24 : 92 * z, h_ = f.h - t - foot, w = Math.min(c, h_ * .93), h = Math.min(h_, w / .93); return { x: x + (c - w) / 2, y: f.y + 10 * z, F: whole(box(x + (c - w) / 2, f.y + t, w, h)) }; });
  // Each aspect on the map. The four panels share one place. Beside the map, or below it on phones, the five situations in order.
  const tall = Math.max(...[GAIN, RATE, FREQ, SHAPE].map(i => panels[i].querySelector('h2').offsetHeight)); for (const i of [GAIN, RATE, FREQ, SHAPE]) f = block(i, small ? 440 : squat ? 212 : 600, { wide: 1220, share: .9, control: tabsH, head: tall }); L.tabs = f.control;
  if (small) {
    const s = Math.min(f.w * .72, f.h * .5), bar = f.y + s + 30, y = bar + 8, pitch = (f.y + f.h - y) / 5, th = Math.min(pitch - 5, 34), tw = th * 1.6, cx = f.x + tw + 104, cw = f.x + f.w - cx; L.map[GAIN] = box(f.cx - s / 2, f.y, s, s);
    L.order = { x: f.x, w: f.w, y, pitch, tw, th, name: f.x + tw + 9, bar, x0: cx, cw, cx: cx + cw / 2, half: cw / 2 - 4 }; L.legend = box(cx, bar - 2, cw, 4); L.legendLow = box(f.cx - s * .3, f.y + s + 6, s * .6, 4); const fh = f.y + f.h - (f.y + s + 58), fw = Math.min(fh * .95, f.w * .42); L.A = whole(box(f.cx - fw - 16, f.y + s + 58, fw, fh)); L.B = whole(box(f.cx + 16, f.y + s + 58, fw, fh));
  }
  else {
    const s = Math.min(f.h, f.w * .4), x = f.x + s + (squat ? 24 : 64 * z), w = f.x + f.w - x, bar = f.y + (squat ? 24 : 50 * z), y = bar + (squat ? 8 : 14 * z), pitch = (f.y + f.h - y) / 5, th = Math.min(pitch - (squat ? 3 : 13 * z), 98 * z), tw = th * 1.6, cx = x + tw + (squat ? 100 : 162 * z), cw = x + w - cx;
    L.map[GAIN] = box(f.x, f.y + (f.h - s) / 2, s, s); L.order = { x, w, y, pitch, tw, th, name: x + tw + (squat ? 8 : 16 * z), bar, x0: cx, cw, cx: cx + cw / 2, half: cw / 2 - 8 * z }; L.legend = box(cx, bar - 3 * z, cw, 6 * z); { const m = L.map[GAIN]; L.legendLow = box(m.x + m.w * .03, m.y + m.h * .95, squat ? m.w * .5 : Math.max(m.w * .5, 240 * z), 6 * z); }
    const fw = Math.min(Math.min(f.h * .62, 350 * z) * .93, w * .4), fh = fw / .93, g = Math.min(136 * z, w - 2 * fw), fx = x + (w - 2 * fw - g) / 2, fy = f.y + (f.h - fh) / 2 + 6 * z; L.A = box(fx, fy, fw, fh); L.B = box(fx + fw + g, fy, fw, fh); L.A = whole(L.A); L.B = whole(L.B);
  }
  // Everyone
  f = block(PEOPLE, small ? 350 : squat ? 214 : 640, { wide: 1120 }); { const c = squat ? 6 : 3, r = 6 / c, lab = small ? 16 : 22 * z, foot = 4, g = small ? 8 : 26 * z, fit = Math.min((f.w - (c - 1) * g) / c, (f.h - foot - r * lab - (r - 1) * g * .4) / r), s = fit, x0 = f.cx - (c * s + (c - 1) * g) / 2; const snap = v => Math.round(v * dpr) / dpr; L.slots = [...Array(6).keys()].map(i => box(snap(x0 + (i % c) * (s + g)), snap(f.y + (f.h - foot - r * lab - (r - 1) * g * .4 - r * s) / 2 + lab + (i / c | 0) * (s + lab + g * .4)), s, s)); }
  // The reader's own context and sound: the map, then the sound above the response to it, then the brain
  f = block(TRY, small ? 400 : squat ? 214 : 452, { wide: 1240, share: .92, note: 26 * z }); {
    const row = $('again').offsetHeight || 40, name = small ? 14 : squat ? 14 : 24 * z;
    if (small) { const s = Math.min(f.w * .52, f.h * .5), y = f.y + s + 30, h = f.y + f.h - y - row - 10; L.map[TRY] = box(f.x, f.y, s, s); L.brain[TRY] = brainIn(f.x + f.w - f.w * .22, f.y + s * .52, f.w * .44); L.try = { strip: box(f.x, y, f.w, h * .36), curve: box(f.x, y + h * .36 + 20, f.w, h * .64 - 22), row: y + h + 8, x: (W - $('again').offsetWidth) / 2 }; }
    else { const s = Math.min(f.h - name, f.w * .36), bw = f.w * .285, gap = f.w * .05, x = f.x + s + gap, w = f.w - s - bw - 2 * gap, body = f.h - row - name - (squat ? 6 : 26 * z), top = f.y + name; L.map[TRY] = box(f.x, top, s, s); L.brain[TRY] = brainIn(f.x + f.w - bw / 2, top + body * .5, bw); L.try = { strip: box(x, top, w, body * .38), curve: box(x, top + body * .38 + (squat ? 18 : 40 * z), w, body * .62 - (squat ? 18 : 40 * z)), row: f.y + f.h - row, x: x - (squat ? 0 : 9.5 * z) }; }
  }
  // Slow and fast sites, then the paper
  f = block(FLEXIBLE, small ? 320 : squat ? 210 : 480, { wide: 1100, note: 26 * z }); L.scatter = box(f.x + (small ? 34 : 56 * z), f.y + (small ? 18 : 26 * z), f.w - (small ? 40 : 64 * z), f.h - (small ? 44 : 92 * z)); L.brain.pass = brainIn(f.cx, f.cy, Math.min(f.w * .92, f.h * ASPECT));
  {
    const s = panels[PAPER], head = s.querySelector('h2'), d = s.querySelector('.details'), hh = head.offsetHeight, dh = d.offsetHeight, g = squat ? 8 : phone ? 20 : 34 * z, h = Math.max(70, Math.min(squat ? 96 : phone ? 190 : 330 * z, H - top - bottom - hh - dh - 2 * g)); let y = top + Math.max(0, (H - top - bottom - hh - dh - h - 2 * g) * .47);
    head.style.top = y + 'px'; y += hh + g; L.brain[PAPER] = brainIn(W / 2, y + h / 2, h * ASPECT); y += h + g; d.style.top = y + 'px';
  }
  { const r = stage.getBoundingClientRect(); L.tabAt = tabs.map(b => { const q = b.getBoundingClientRect(); return [q.left + q.width / 2 - r.left, L.tabs + tabsH / 2]; }); }
  L.spots = L.clouds.map(c => [c.x + c.w / 2, c.y + c.h / 2]);
  L.small = small; brains = null; prepare(); dirty = true;
}
// An object that exists in neighboring panels glides between its places; otherwise it fades.
function track(places) {
  const i = Math.floor(p), t = p - i, A = places[i], B = places[i + 1]; if (!t) return A || null;
  if (A && B) return glide(A, B, travel(t)); if (A) return t < .5 ? { ...A, a: (A.a ?? 1) * (1 - smooth(.02, .48, t)) } : null; return B && t > .46 ? { ...B, a: (B.a ?? 1) * smooth(.46, .94, t) } : null;
}
const travel = t => smooth(.1, .97, t);
const at = i => { const d = p - i; return d < 0 ? smooth(-.54, -.06, d) : 1 - smooth(.03, .49, d); };

/* ---------- Drawing helpers ---------- */
function text(s, x, y, { size = phone || squat ? 12 : 13.5, color = SOFT, align = 'left', weight = 420, base = 'middle', a = 1, halo = false } = {}) {
  if (a <= .01) return; ctx.save(); ctx.globalAlpha *= a; ctx.font = `${weight} ${(squat ? Math.min(size, 12) : size * zoom).toFixed(2)}px Sans, Arial, sans-serif`; ctx.textAlign = align; ctx.textBaseline = base; if (halo) { ctx.lineJoin = 'round'; ctx.lineWidth = 4 * zoom; ctx.strokeStyle = 'rgba(255,255,255,.92)'; ctx.strokeText(s, x, y); } ctx.fillStyle = size < 18 && SMALL[color] || color; ctx.fillText(s, x, y); ctx.restore();
}
function line(points, color, width = 1, dash) { ctx.beginPath(); points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.strokeStyle = color; ctx.lineWidth = width < 3.1 ? width * Math.max(1, 1 + (zoom - 1) * .6) : width; ctx.lineCap = ctx.lineJoin = 'round'; if (dash) ctx.setLineDash(dash); ctx.stroke(); if (dash) ctx.setLineDash([]); }
function dot(x, y, r, fill, rim, w = 1) { r *= 1 + (zoom - 1) * .7; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (rim) { ctx.strokeStyle = rim; ctx.lineWidth = w; ctx.stroke(); } }
function wire(P, { color = WIRE, pulse = null, phase = 0, a = 1, head = true, width = 1 } = {}) {   // a hairline along points, with a pulse that travels it
  if (a <= .01) return; ctx.save(); ctx.globalAlpha *= a; line(P, color, width); const [x0, y0] = P.at(-2), [x1, y1] = P.at(-1), n = Math.atan2(y1 - y0, x1 - x0), s = 5; if (head) line([[x1 - s * Math.cos(n - .5), y1 - s * Math.sin(n - .5)], [x1, y1], [x1 - s * Math.cos(n + .5), y1 - s * Math.sin(n + .5)]], color, 1.1);
  if (pulse && !reduced.matches) { const len = P.slice(1).map((q, i) => Math.hypot(q[0] - P[i][0], q[1] - P[i][1])), all = len.reduce((u, v) => u + v, 0), on = d => { d = clamp(d, 0, all); let i = 0; while (i < len.length - 1 && d > len[i]) d -= len[i++]; const t = d / (len[i] || 1); return [mix(P[i][0], P[i + 1][0], t), mix(P[i][1], P[i + 1][1], t)]; }, u = ((now / 2600 + phase) % 1) * 1.6 * all, S = []; if (u < all * 1.1) { for (let i = 0; i <= 8; i++) S.push(on(u - 14 * i / 8)); ctx.globalAlpha *= smooth(0, all * .1, u) * (1 - smooth(all * .92, all * 1.1, u)); line(S, pulse, 1.9); } }
  ctx.restore();
}
const stamps = new Map();
function stamp(key, map, w, h, options) {
  const id = `${key}|${Math.round(w * dpr)}|${Math.round(h * dpr)}`; let c = stamps.get(id); if (!c) { c = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w * dpr)), height: Math.max(1, Math.round(h * dpr)) }); const g = c.getContext('2d'); g.scale(c.width / w, c.height / h); landscape(g, map, box(0, 0, w, h), options); if (stamps.size > 40) stamps.delete(stamps.keys().next().value); stamps.set(id, c); } return c;
}
// A contour map that no longer changes is drawn once and reused.
const whole = b => { const r = v => Math.round(v * dpr) / dpr; return { ...b, x: r(b.x), y: r(b.y), w: r(b.w), h: r(b.h) }; };
function settled(key, map, b, options) { ctx.drawImage(stamp(key, map, b.w, b.h, options), b.x, b.y, b.w, b.h); }
function filled(P, base, color, a = .3) { ctx.beginPath(); ctx.moveTo(P[0][0], base); for (const q of P) ctx.lineTo(...q); ctx.lineTo(P.at(-1)[0], base); ctx.closePath(); ctx.fillStyle = rgba(color, a); ctx.fill(); }

/* ---------- Things that ease toward a target ---------- */
let moving = false;
const soft = (v, to, rate) => { const n = reduced.matches ? to : v + (to - v) * (1 - Math.exp(-(now - last) / 1000 * rate)); if (Math.abs(n - to) < 5e-4) return to; moving = true; return n; };
const Eased = (rate, v = 0) => ({ v, goal: v, to(g) { if (g !== this.goal) { this.goal = g; dirty = true; } return this; }, step() { return this.v = soft(this.v, this.goal, rate); } });
const watched = [Eased(9), Eased(9)], lit = Eased(6), glow = Eased(8), turn_ = Eased(6, 1), dimmed = Object.fromEntries(BEHAVIORS.map(k => [k, Eased(8, 1)])), pin = [...Array(5)].map(() => Eased(7));

/* ---------- What the reader controls ---------- */
let touched = {}, kept = -1, picked = -1, shown = -1, step = 0, scrub = null;
const keys = [...document.querySelectorAll('#keys button')], pins = [...document.querySelectorAll('#pins button')], tabs = [...document.querySelectorAll('#tabs button')];
function pick(i, by) { picked = i; if (i >= 0) shown = i; lit.to(i >= 0 ? 1 : 0); keys.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i))); if (by) { touched[active] = true; if (i >= 0) $('live').textContent = `Showing: ${NAMES[BEHAVIORS[i]]}.`; } dirty = true; }
// Pointing at a behavior shows it alone. A click keeps it, and a second click lets it go.
keys.forEach((b, i) => { b.addEventListener('click', () => { kept = kept === i ? -1 : i; pick(kept, true); }); b.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') pick(i, true); }); b.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') pick(kept); }); });
const small_ = (a, b) => phone || squat ? a : b;
const average = i => results ? results.swap.reduce((s, q) => s + q.mean[i], 0) / 6 : 0;
function setStep(i, by) { step = i; pin.forEach((q, k) => q.to(+(k === i))); pins.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i))); if (by) { touched[DISTANCE] = true; $('live').textContent = `Context ${i + 1} of 5: the receptive field changed by ${Math.round(100 * average(i))}% on average.`; } dirty = true; }
pins.forEach(b => b.addEventListener('click', () => setStep(+b.dataset.pin, true)));
tabs.forEach((b, i) => b.addEventListener('click', () => go(GAIN + i)));
const audio = new Audio('audio/snow.mp3'); audio.preload = 'none'; const playing = () => !audio.paused && !audio.ended;
$('say').addEventListener('click', () => { if (audio.paused) { scrub = null; audio.currentTime = 0; audio.play().catch(() => {}); } else audio.pause(); });
for (const e of ['play', 'pause', 'ended']) audio.addEventListener(e, () => { $('say').classList.toggle('is-playing', playing()); if (e === 'ended') heardAt = now; dirty = true; }); let heardAt = 0;

// The sounds that the reader plays to the model. The room's recording gives way to them, and returns once the reader has left the slide.
const silent = (row, slide) => { row.at(-1).hidden = true; const said = document.querySelector(`[data-with-mic="${slide}"]`); if (said) said.hidden = true; };   // no microphone here
const sounds = [...document.querySelectorAll('#sounds button')], live = Eased(7), CALLED = { speech: 'speech', piano: 'piano', rain: 'rain', tone: 'rising tone', mic: 'your voice' }; let excuse = 0; const PRIVATE = 'The sound stays on this device.';
const listener = createListener({ get, color: BLUE, levels: SOUND, changed: problem => {
  const on = listener.on; sounds.forEach(b => b.setAttribute('aria-pressed', String(on?.name === b.dataset.sound))); const beside = $('private'), show = s => { beside.hidden = !s; if (s) beside.textContent = s; placed = ''; dirty = true; }; clearTimeout(excuse); excuse = 0; show(on?.name === 'mic' ? PRIVATE : problem); { const m = sounds.at(-1), hears = on?.name === 'mic' && !on.asking; m.querySelector('span').textContent = hears ? 'Stop' : 'Your voice'; m.classList.toggle('is-live', hears); }
  if (problem) { $('live').textContent = problem; excuse = setTimeout(() => { excuse = 0; show(); }, 6000); } else if (on && !on.asking) $('live').textContent = on.name === 'mic' ? 'The model hears your microphone.' : `Playing: ${CALLED[on.name]}.`; else if (listener.strong) $('live').textContent = `The model predicted a strong response at ${listener.strong} of 45 sites.`; dirty = true;
} });
sounds.forEach(b => { b.addEventListener('click', () => { touched[NETWORK] = true; listener.choose(b.dataset.sound); }); b.addEventListener('pointerenter', () => listener.ready()); }); { const m = sounds.at(-1), tell_ = on => { if (listener.on?.name === 'mic' || excuse) return; $('private').hidden = !on; $('private').textContent = PRIVATE; placed = ''; dirty = true; }; for (const [e, on] of [['pointerenter', 1], ['focus', 1], ['pointerleave', 0], ['blur', 0]]) m.addEventListener(e, q => { if (q.pointerType === 'touch') return; tell_(on); if (on) listener.prepare(); }); }   // the model is fetched as soon as it may be needed if (!canListen()) silent(sounds, 3);
document.addEventListener('visibilitychange', () => { if (document.hidden) listener.stop(); });
// Once a sound has ended, the slide goes back to its strongest moment. The reader can then move through it.
const back = Eased(4), calm = Eased(1.5, 1); let quietFor = 0, soundFor = 0, chosenTime = null, held_ = null; const looksBack = () => quietFor > .35;
// What the network shows eases from one state into the next, so that nothing blinks on the way. Looking back, every stage shows the same moment.
function nowHeard() {
  if (live.v <= 0 || !listener.used) return held_ = null; const dt = Math.min(.1, (now - last) / 1000), want = looksBack() ? listener.look(0, back.goal) : listener.look(LAG), k = !held_ || reduced.matches ? 1 : looksBack() ? 1 - Math.exp(-dt * (chosenTime == null ? 4 : 15)) : soundFor < .5 ? 1 - Math.exp(-dt * 12) : 1;
  held_ ||= { layers: want.layers.map(a => a.slice()), sites: want.sites.slice(), sound: want.sound.slice() }; let far = 0; [...want.layers, want.sites, want.sound].forEach((w, i) => { const h = [...held_.layers, held_.sites, held_.sound][i]; for (let n = 0; n < w.length; n++) { const d = w[n] - h[n]; h[n] += d * k; if (Math.abs(d) > far) far = Math.abs(d); } }); if (far > .004 && k < 1) moving = true; return held_;
}
let mine = 6;   // one of the 45 sites, in their middle and typical of them
// On a later slide the reader chooses the context as well. The same buttons serve there.
const again_ = $('sounds').cloneNode(true); again_.id = 'again'; $('sounds').after(again_); const picks = [...again_.children];
const trial = createTrial({ get, changed: (problem, quietly) => {
  if (quietly) return void (dirty = true); const beside = $('private'), hears = !!trial.mic; clearTimeout(excuse); excuse = 0; const show = s => { beside.hidden = !s; if (s) beside.textContent = s; placed = ''; dirty = true; }; show(hears || trial.asking ? PRIVATE : problem);
  const m = picks.at(-1); m.querySelector('span').textContent = hears ? 'Stop' : 'Your voice'; m.classList.toggle('is-live', hears); if (problem) { $('live').textContent = problem; excuse = setTimeout(() => { excuse = 0; show(); }, 6000); } if (hears) { if (tried.sound !== 'mic') tried.last = tried.sound; tried.sound = 'mic'; } else if (tried.sound === 'mic' && !trial.own) { tried.sound = tried.last || 'tone'; tried.chosen = false; } press(); dirty = true;
} });
const tried = { k: -1, old: -1, over: -1, sound: 'tone', t: 0, playing: false, begun_: 0, chosen: false, site: 15, sure: 1, now: null, before: null, seen: 0 }, tunes = {}, tuneOf = n => tunes[n] ||= Object.assign(new Audio(`audio/${n}.mp3`), { preload: 'auto' });
const press = () => picks.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.sound === 'mic' ? trial.asking || !!trial.mic : tried.playing && tried.sound === b.dataset.sound)), picks.forEach(b => b.classList.toggle('is-loaded', tried.sound === b.dataset.sound)));
function hush() { for (const a of Object.values(tunes)) a.pause(); tried.playing = false; if (trial.mic || trial.asking) trial.stop(); press(); }
function put_on(name) {   // a sound for the chosen square
  touched[TRY] = true; const same = tried.sound === name && (tried.playing || trial.mic || trial.asking); hush(); if (same) return; tried.chosen = false; if (name === 'mic') { trial.record(tried.k); return; }
  tried.sound = name; tried.t = 0; tried.playing = true; tried.begun_ = 0; const a = tuneOf(name); a.currentTime = 0; a.play().catch(() => {}); press(); $('live').textContent = `Playing: ${CALLED[name]}.`; dirty = true;
}
picks.forEach(b => { b.addEventListener('click', () => put_on(b.dataset.sound)); b.addEventListener('pointerenter', e => { if (b.dataset.sound !== 'mic') return tuneOf(b.dataset.sound); if (e.pointerType !== 'touch') trial.prepare(); }); });
function settle(k) { if (k < 0 || k === tried.k) return; tried.old = tried.k; tried.k = k; if (tried.sound === 'mic') { if (trial.mic) trial.stop(); trial.again(k); } dirty = true; }   // the square chosen before stays for comparison
const square = () => tried.over >= 0 && !trial.mic ? tried.over : tried.k, lengthOf = () => { const r = trial.response(tried.sound, square()); return r ? r.frames / r.fps : 5; }, bestOf = () => { if (tried.sound === 'mic') { const r = trial.own?.last; if (!r) return 0; let best = 0, at = 0; for (let f = 0; f < r.known; f++) { const v = r.v[f * 45 + tried.site]; if (v > best) { best = v; at = f; } } return at / r.fps; } return trial.data.sounds.find(q => q.name === tried.sound).turn[tried.site] / trial.data.fps; };
const TOUR = 2.3; function wander() {   // until the reader takes over, the choice moves through four situations
  const D = trial.data; if (!D) return; if (tried.k < 0) { tried.k = D.tour[0]; tried.t = bestOf(); } if (active !== TRY || p !== TRY || touched[TRY] || reduced.matches) return; const i = Math.floor(Math.max(0, arrived(TRY) - 1.6) / TOUR) % D.tour.length; settle(D.tour[i]);
}
function tryOut(dt) {   // once for every picture
  if (!trial.data) return; const here = Math.abs(p - TRY) < .14; if (!here && (tried.playing || trial.mic || trial.asking)) hush(); wander(); if (trial.tick()) dirty = true;
  if (trial.mic) tried.t = Math.max(0, trial.own.seconds - .12); else if (tried.playing) { const a = tunes[tried.sound], real = !a.paused && a.currentTime > 0; tried.begun_ += dt; if (real || tried.t > 0 || tried.begun_ > .9) tried.t += dt; if (real && Math.abs(a.currentTime - tried.t) > .05) tried.t += (a.currentTime - tried.t) * (Math.abs(a.currentTime - tried.t) > .3 ? 1 : .15); if (tried.t >= lengthOf()) { tried.playing = false; press(); } dirty = true; }
  else if (!tried.chosen) { const g = bestOf(), n = soft(tried.t, g, 4); if (n !== tried.t) { tried.t = n; dirty = true; } }
}
function listen() {   // once for every picture, before it is drawn
  const near_ = Math.abs(p - NETWORK) < .14, dt = (now - last) / 1000; if (!near_ && listener.on) listener.stop(); if (listener.tick(dt)) dirty = true; live.to(near_ && listener.used ? 1 : 0); if (!near_ && live.v < .01 && listener.used) listener.wipe();
  if (active === NETWORK && arrived(NETWORK) > 1.2) listener.ready(); if (listener.active || !listener.used) { quietFor = 0; soundFor = listener.active ? soundFor + dt : 0; chosenTime = null; back.to(0); } else { soundFor = 0; quietFor += dt; if (looksBack()) { back.to(chosenTime ?? listener.strongest()); if (chosenTime != null) back.v = chosenTime; } } calm.to(near_ && listener.used || p > PEOPLE && p < FLEXIBLE ? 0 : 1);
}
const predicted = (j, k) => { const m = live.v, a = m < 1 ? net.site(j, netTime(), k) : 0; return m > 0 && heardNow ? mix(a, clamp(heardNow.sites[j] / TOP), m * (1 - k)) : a; }; let heardNow = null;
const TOP = 1.25, LAG = .15;   // the top of every site's scale, which only the strongest reach, and the seconds from one stage to the next

/* ---------- The dots of the day ---------- */
// Which situation is lit. When it changes, one fades into the other.
const spot = { from: 0, to: 0 };
function aim(i, amount) { if (i >= 0 && i !== spot.to) { spot.from = amount > .05 ? spot.to : i; spot.to = i; turn_.v = amount > .05 ? 0 : 1; turn_.goal = 1; } return { lit: spot.from, lit2: spot.to, swap: turn_.step(), litBy: amount }; }
let passed = false;   // the first time through, the day fills in from morning to night
function swept() { if (dots?.still) passed = true; if (passed || reduced.matches || p > DAY) return 1; const t = clamp(((now - day.born) / 1000 - .5) / 4.2), v = Math.max(t, smooth(.06, .36, held)); if (v >= 1) passed = true; return v; }
// Once the day has filled in, or the reader scrolls, the three phrases come one by one. Each brings its picture and lights up its moments.
let told = null; const story = () => p > DAY || reduced.matches ? 9 : told == null ? 0 : (now - told) / 1250;
function tell() { if (p !== DAY) return; if (held < .12 && !passed) told = null; if (told == null && (held > .3 || (passed && (now - day.born) / 1000 > 5))) told = now; }
function drawTrio() {
  if (!L.trio || p >= DAY + .98 || !scenes) return; const s = story(), t = clamp(p - DAY), e = smooth(.05, .96, t);
  TRIO.forEach((k, i) => { const q = smooth(i, i + .4, s); if (q <= 0) return; const A = L.trio[k], j = scenes.order.indexOf(k), F = L.frames, b = glide({ ...A, y: A.y + 12 * (1 - q) * zoom }, box(F.x + j * F.step, F.y, F.w, F.h), e); b.y += [-54, 40, 0][i] * zoom * Math.sin(Math.PI * e); situation(k, b, q, { rim: mix(2.2, 1, e), color: blend(HUE[k], blend('#ffffff', ORANGE, .6), e) }); });
}
const HOURS = { 12: 'noon', 15: '3 pm', 18: '6 pm', 21: '9 pm', 7: '7 am' };
function drawClock() {
  const a = p <= DAY ? 1 : 1 - smooth(0, .3, p - DAY); if (a <= 0 || !day || p > DAY + .3) return; const G = L.band, under = G.rows * G.py + (phone ? 7 : 10 * zoom), at_ = swept() * (CLIPS + 8), s = phone ? 11.5 : 13.5; ctx.save(); ctx.globalAlpha = a;
  for (let l = 0; l < G.lines; l++) { const first = l * G.per, end = Math.min(CLIPS, first + G.per) - 1, y = column(G, first)[1] + under, cuts = [...day.gaps, day.night].filter(c => c > first && c <= end).sort((q, r) => q - r); let from = column(G, first)[0]; for (const c of cuts) { const u = column(G, c - 1)[0], v = column(G, c)[0], m = (u + v) / 2, w = Math.max((v - u) / 2, 6 * zoom); line([[from, y], [m - w, y]], WIRE); for (const k of [-1, 0, 1]) dot(m + w * k / 2, y, .9, SOFT); from = m + w; } line([[from, y], [column(G, end)[0], y]], WIRE); }
  for (const [h, c] of day.hours) { if (!c) continue; const [x, y] = column(G, c), name = HOURS[h], q = smooth(c - 1, c + 9, at_); line([[x, y + under], [x, y + under + (name ? 6 : 3.5)]], name ? blend(WIRE, INK, q) : WIRE); if (name) text(name, x, y + under + (phone ? 14 : 18 * zoom), { align: 'center', color: INK, weight: 500, size: s, a: q }); }
  if (at_ < CLIPS) { const [x, y] = column(G, Math.floor(at_)); line([[x, y - 5], [x, y + under]], INK, 1.3); dot(x, y + under, phone ? 2.6 : 3.4, INK); } ctx.restore();
}
const thin = () => { const G = L.timeline; return G.px * 1.25 / (Math.min(G.px, G.py * 1.6) * .92); };
function dayState() {
  const S = { day: L.band, night: day.night, map: L.map[MAP], go: 0, a: 1, b: 1, mix: 0, lit: shown, litBy: 0, size: (phone ? 1.5 : 2) * zoom, alpha: 1 }, t = p - Math.floor(p);
  if (p <= DAY) { const s = story(); return { ...S, a: 0, mix: smooth(0, .3, s), lit: clamp(Math.floor(s) - 1, 0, 2), lit2: clamp(Math.floor(s), 0, 2), swap: s < 3 ? smooth(0, .35, s % 1) : 1, litBy: smooth(0, .3, s) * (1 - smooth(3.2, 3.8, s)), reveal: swept() * (CLIPS + 8) }; }
  if (p <= RECORD) return { ...S, a: 1, day2: L.timeline, shift: ease(p === RECORD ? 1 : t), even: p === RECORD ? 1 : smooth(.3, 1, t), grow: mix(1, thin(), p === RECORD ? 1 : t) };
  if (p < NETWORK) return { ...S, day: L.timeline, even: 1, grow: thin(), alpha: 1 - smooth(0, .4, t) };
  if (p < SWAP + .28) return null;
  if (p <= MAP) { const u = p === MAP ? 1 : t; return { ...S, day: L.band2, even: 1, alpha: smooth(.28, .42, u), go: clamp((u - .4) / .6), ...aim(shown, (p === MAP ? lit : lit.to(0)).step()) }; }
  if (p <= DISTANCE) { const e = p === DISTANCE ? 1 : travel(t); return { ...S, go: 1, map: glide(L.map[MAP], L.map[DISTANCE], e), size: S.size * mix(1, .92, e), alpha: mix(1, .6, e), ...aim(shown, lit.step() * (1 - e)) }; }
  if (p < FOUR) return { ...S, go: 1, map: L.map[DISTANCE], size: S.size * .92, alpha: .6 * (1 - smooth(0, .46, t)) };
  if (p < FOUR + .36) return null;
  if (p <= GAIN) return { ...S, go: 1, a: 2, b: 2, map: L.map[GAIN], alpha: smooth(.36, .86, p === GAIN ? 1 : t), strict: true, ...aim(above, glow.step()) };
  if (p <= SHAPE) { const i = Math.min(Math.floor(p), SHAPE - 1), u = p - i; return { ...S, go: 1, a: 2 + i - GAIN, b: 3 + i - GAIN, mix: smooth(.2, .8, u), map: L.map[GAIN], strict: true, ...aim(above, glow.step()) }; }
  if (p <= PEOPLE) { const u = p === PEOPLE ? 1 : t, e = ease(clamp((u - .36) / .5)); return { ...S, go: 1, a: 5, b: 6, mix: smooth(.02, .34, u), map: glide(L.map[GAIN], L.slots[1], e), size: mix(S.size, Math.max(1.1, L.slots[1].w / 100 * .95), e), alpha: 1 - smooth(.92, 1, u) }; }
  if (p <= TRY) { const u = p === TRY ? 1 : t, e = ease(clamp((u - .12) / .7)); return { ...S, go: 1, a: 6, b: 1, mix: smooth(.3, .8, u), map: glide(L.slots[1], L.map[TRY], e), size: mix(Math.max(1.1, L.slots[1].w / 100 * .95), S.size * .95, e), alpha: smooth(0, .06, u) * mix(1, .8, e) * (1 - tiled()) }; }
  return null;
}

/* ---------- The room. Five illustrated situations, six seconds each, staged with the 3D figures of Fig. 2C. No recording of a participant is shown. ---------- */
const SIX = 6, STILLS = 12, HZ = 12; let shown_ = 0, clip = null;
const elapsed = () => reduced.matches ? 2 * SIX + .6 : (now - shown_) / 1000 + 2 * SIX, sceneTime = () => elapsed() % (5 * SIX), sceneAt = t => scenes.order[Math.floor(t / SIX) % 5];   // begins with being spoken to
// The clip is decoded here, picture by picture, so that it keeps exact time with the page and needs no video player. Where that is not possible, the stills stand in.
async function reel() {
  const config = { codec: 'vp09.00.21.08', codedWidth: 640, codedHeight: 400, hardwareAcceleration: 'prefer-software', optimizeForLatency: true };
  try {
    if (clip || !('VideoDecoder' in window) || !(await VideoDecoder.isConfigSupported(config)).supported) return; const r = await fetch('assets/room-illustration.ivf'); if (!r.ok) throw Error(r.status); const b = await r.arrayBuffer(), d = new DataView(b), packets = []; for (let o = 32; o + 12 <= b.byteLength;) { const n = d.getUint32(o, true); packets.push(new Uint8Array(b, o + 12, n)); o += n + 12; }
    const c = { packets, config, next: -1, now: 0, out: [], failed: false }; c.decoder = new VideoDecoder({ output: f => { if (f.timestamp <= c.now) c.out.splice(0).forEach(o => o.close()); c.out.push(f); }, error: e => { console.warn('The room clip stopped', e.message); c.failed = true; } }); clip = c;
  } catch (e) { console.warn('Could not load the room clip', e.message); }
}
const opens = q => !(clip.packets[q][0] & 4);   // whether a packet is a complete picture
function picture() {   // the picture for this moment, or null
  if (!clip || clip.failed || reduced.matches) return null; const c = clip, n = c.packets.length, q = c.now = Math.floor(elapsed() * HZ);
  if (c.next < 0 || q < c.from || q > c.next + 2 * HZ) { release(); let k = q; while (!opens(k % n)) k--; c.decoder.configure(c.config); c.next = c.from = k; }
  while (c.next <= q + 4 && c.decoder.decodeQueueSize < 24) { c.decoder.decode(new EncodedVideoChunk({ type: opens(c.next % n) ? 'key' : 'delta', timestamp: c.next, data: c.packets[c.next % n] })); c.next++; }
  while (c.out.length > 1 && c.out[1].timestamp <= q) c.out.shift().close(); return c.out[0] && c.out[0].timestamp <= q && q - c.out[0].timestamp < HZ / 2 ? c.out[0] : null;
}
function release() { if (!clip || clip.next < 0) return; clip.out.splice(0).forEach(f => f.close()); if (clip.decoder.state === 'configured') clip.decoder.reset(); clip.next = -1; }
function still(k, b) { const q = img.room, w = q.width / STILLS, h = q.height / 5; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(q, k % STILLS * w, (k / STILLS | 0) * h, w, h, b.x, b.y, b.w, b.h); }   // twelve stills for each scene
function speaking(t, b, live) {   // sound leaves whoever is talking
  if (!scenes) return; const k = clamp(b.w / 257, .56, 1.4); for (const [x, y, a, v] of scenes.voices[Math.floor(t * 4) % scenes.voices.length]) for (let n = 0; n < 3; n++) { ctx.save(); ctx.globalAlpha *= v * (live ? .3 + .7 * Math.max(0, Math.sin(now / 150 - n * 1.1)) : [.95, .7, .45][n]); ctx.beginPath(); ctx.arc(b.x + x * b.w, b.y + y * b.h, (9 + 6 * n) * k, a - .5, a + .5); ctx.strokeStyle = BLUE; ctx.lineWidth = Math.max(1.15, 1.9 * k); ctx.lineCap = 'round'; ctx.stroke(); ctx.restore(); }
}
// The 512 context values, once a second for each scene.
function feature(i, t) { const s = Math.floor(t / SIX) % 5, u = t % SIX, j = Math.min(5, Math.floor(u)), F = scenes.features, v = mix(F[(s * 6 + j) * 512 + i], F[(s * 6 + Math.min(5, j + 1)) * 512 + i], Math.min(1, u - j)); return mix(v, F[((s + 1) % 5) * 3072 + i], smooth(SIX - .45, SIX, u)) / 255; }
// One of the five situations as a still, framed in the color of its behavior.
function situation(k, b, a = 1, { rim = 1.8, color = HUE[k] } = {}) {
  if (a <= .01 || !img.situations || !scenes) return; const i = scenes.order.indexOf(k), q = img.situations, w = q.width / 5, u = b.w / 257, edge = () => { ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, Math.min(10, b.h * .07)); };
  ctx.save(); ctx.globalAlpha *= a; edge(); ctx.fillStyle = '#fff'; ctx.fill(); ctx.save(); ctx.clip(); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(q, i * w, 0, w, q.height, b.x, b.y, b.w, b.h); ctx.restore();
  for (const [x, y, d] of scenes.faces[i]) for (let n = 0; n < 3; n++) { ctx.save(); ctx.globalAlpha *= [.95, .7, .45][n]; ctx.beginPath(); ctx.arc(b.x + x * b.w, b.y + y * b.h, (9 + 6 * n) * clamp(u, .56, 1.4), d - .5, d + .5); ctx.strokeStyle = BLUE; ctx.lineWidth = Math.max(1.15, 1.9 * u); ctx.lineCap = 'round'; ctx.stroke(); ctx.restore(); }
  edge(); ctx.strokeStyle = color; ctx.lineWidth = rim; ctx.stroke(); ctx.restore();
}
function videoFrame(b, a, rim, paint) { if (a <= .01) return; const edge = () => { ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, Math.min(9, b.h * .07)); }; ctx.save(); ctx.globalAlpha *= a; edge(); ctx.fillStyle = '#fff'; ctx.fill(); ctx.save(); ctx.clip(); paint(); ctx.restore(); edge(); ctx.strokeStyle = blend('#ffffff', ORANGE, rim > 1 ? 1 : .6); ctx.lineWidth = rim; ctx.stroke(); ctx.restore(); }

/* ---------- Panels ---------- */
function drawRecording() {
  const a = at(RECORD), go = p > RECORD ? p - RECORD : 0; if (p <= RECORD - .54 || go >= .84 || !scenes || !net || !day) return; const clock = (clockOf(RECORD) - .4) / 1.3, tl = L.timeline, F = L.frames, S = L.hearing, A = L.activity, X = i => F.x + i * F.step, tight = L.small || squat; ctx.save(); ctx.globalAlpha = a;
  const name = (s, b, c, more, bold = 600) => { if (L.small) return text(s, b.x, b.y - 10, { color: c, weight: 600, size: 12.5 }); const y = b.y + b.h / 2, d = more && !squat ? 9.5 * zoom : 0; text(s, b.x - 20 * zoom, y - d, { color: c, weight: 600, size: 15.5, align: 'right' }); if (d) text(more, b.x - 20 * zoom, y + d, { color: c, weight: bold, size: bold > 500 ? 15.5 : 13.5, align: 'right' }); };
  name(L.small ? 'Video, illustrated' : 'Video', F, ORANGE, 'illustrated', 440); name(L.small ? 'Audio, examples' : 'Audio', S, BLUE, 'examples', 440); name(L.small ? 'Brain activity, examples' : 'Brain activity', A, INK, 'examples', 440); if (!L.small) name('One day', tl, INK);
  scenes.order.forEach((k, i) => {   // each situation takes its turn: its place in the day, its picture, and what was recorded
    const t = clock - i, x = X(i), b = box(x, F.y, F.w, F.h), m = column(tl, scenes.marks[i])[0], there = TRIO.includes(k) && !L.small, q = there ? 1 : smooth(0, .16, t), settled = t <= 0 ? 1 : smooth(1, 1.25, t); if (t <= 0 && (!there || p < RECORD)) return; if (t <= 0) return situation(k, b, 1, { rim: 1, color: blend('#ffffff', ORANGE, .6) }); ctx.save(); ctx.globalAlpha *= q; line([[m, tl.y - 6], [m, tl.y - .5]], INK, 1.5); line([[m, tl.y + tl.h + .5], [m, tl.y + tl.h + 5]], INK, 1.5); line([[m, tl.y + tl.h + 5], [mix(m, x + F.w / 2, smooth(0, .2, t)), mix(tl.y + tl.h + 5, F.y - (L.small ? 24 : 6), smooth(0, .2, t))]], WIRE, 1.1); ctx.restore();
    const gliding = p < RECORD && TRIO.includes(k); if (img.room && !gliding) videoFrame(b, q, 1, () => { const u = Math.min(.999, t); if (settled < 1) { still(i * STILLS + Math.floor(u * STILLS), b); speaking(i * SIX + u * SIX, b); } }); if (settled > 0 && !gliding) situation(k, b, settled, { rim: 1, color: blend('#ffffff', ORANGE, .6) });
    line([[x + 1.5, L.words.y], [mix(x + 1.5, x + F.w - 1.5, smooth(0, .4, t)), L.words.y]], HUE[k], phone ? 2.4 : 3.2 * zoom); text(tight ? TINY[k] : NAMES[k], x + F.w / 2, L.words.y + (phone ? 11 : 15 * zoom), { align: 'center', color: DARK[k], weight: 600, a: q, size: phone ? 11 : 13.5 });
    // On the way to the network, the sound becomes its input.
    ctx.save(); let c = box(x, S.y, F.w, S.h); if (go) { const g = netPlace(L.net.y[0]).sound; c = glide(c, box(g.x + i * g.w / 5, g.y, g.w / 5 + .5, g.h), ease(clamp(go / .8))); ctx.globalAlpha = 1 - smooth(.5, .84, go); } ctx.beginPath(); ctx.rect(c.x, c.y, c.w * clamp(t), c.h); ctx.clip(); ctx.drawImage(stamp('scene' + i, scenes.sound[i], F.w, S.h, { up: BLUE, down: null, levels: SOUND, lines: .6 }), c.x, c.y, c.w, c.h); ctx.restore();
    if (t < 1) line([[x + F.w * t, F.y], [x + F.w * t, A.y + A.h]], rgba(INK, .35));
  });
  // Each trace folds into its place on the brain.
  const B = track(L.brain), row = A.h / 4; scenes.traces.forEach((v, n) => { const y0 = A.y + row * (n + .7), site = net.meta.traceSites[n], to = B && sites ? siteXY(B, site) : null, e = go ? ease(clamp((go - .04 * n) / .6)) : 0; ctx.save(); ctx.globalAlpha = go ? 1 - smooth(.42, .7, go) : a; ctx.beginPath();
    for (let i = 0; i < 5; i++) { const m = Math.round(100 * clamp(clock - i)); for (let j = 0; j < m; j++) { let x = X(i) + j / 99 * F.w, y = y0 - v[i * 100 + j] * row * .122; if (e && to) { x = mix(x, to[0], e); y = mix(y, to[1], e); } j ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } } ctx.strokeStyle = INK; ctx.lineWidth = phone ? 1 : 1.5; ctx.lineJoin = 'round'; ctx.stroke(); ctx.restore(); });
  if (!tight) { const y = A.y + A.h + 9 * zoom, q = smooth(.6, 1, clock); ctx.globalAlpha = a * q; line([[F.x, y - 4], [F.x, y + 4]], INK, 1.1); line([[F.x, y], [F.x + F.w, y]], INK, 1.1); line([[F.x + F.w, y - 4], [F.x + F.w, y + 4]], INK, 1.1); text('10 seconds', F.x + F.w / 2, y + 15 * zoom, { align: 'center', color: INK, weight: 500 }); } ctx.restore();
}
function drawLinks() {   // each trace belongs to a place on the brain
  const B = L.brain[RECORD]; if (!net || !sites || !B || p <= RECORD - .54 || p >= RECORD + .3) return; const A = L.activity, T = clamp((clockOf(RECORD) - 6.4) / .9), a = p > RECORD ? 1 - smooth(0, .22, p - RECORD) : at(RECORD); if (T <= 0) return; ctx.save(); ctx.globalAlpha = a; ctx.lineCap = 'round';
  net.meta.traceSites.forEach((n, k) => { const y0 = A.y + A.h / 4 * (k + .7), x0 = A.x + A.w + 9, [x1, y1] = siteXY(B, n), P = []; for (let i = 0; i <= 40 * T; i++) { const t = i / 40, u = 1 - t, xa = mix(x0, x1, .45), xb = mix(x0, x1, .55); P.push([u ** 3 * x0 + 3 * u * u * t * xa + 3 * u * t * t * xb + t ** 3 * x1, u ** 3 * y0 + 3 * u * u * t * y0 + 3 * u * t * t * y1 + t ** 3 * y1]); } line(P, 'rgba(255,255,255,.85)', 3.4); line(P, INK, 1.2); }); ctx.restore();
}
// The network's places, for a given height of its main row. The row above it stands still.
const netPlace = y => { const { u, up, x } = L.net, c = L.net.y[1] - up; return { u, y, R: 118 * u, sound: box(x, y - 92 * u, 258 * u, 184 * u), discs: [380, 578, 776].map(v => x + v * u), video: box(x + 16 * u, c - 78 * u, 250 * u, 156.25 * u), context: { x: x + 530 * u, y: c, rx: 200 * u, ry: 52 * u }, feature: i => feature(i, sceneTime()), paint: b => videoFrame(b, 1, 1.4, () => { const t = sceneTime(), f = picture(); if (f) ctx.drawImage(f, b.x, b.y, b.w, b.h); else if (img.room) still(Math.floor(t * 2), b); speaking(t, b, !reduced.matches); }) }; };
let begun = 0;   // the model always starts as someone walks up and a conversation begins
const netTime = () => reduced.matches ? 28.6 : (now - begun) / 1000 + 20.6, withContext = () => smooth(NETWORK + .25, CONTEXT - .04, p);
function drawNetwork() {
  if (!net || !scenes || !sites || p <= RECORD + .46 || p >= CONTEXT + .55) return; const a = p < NETWORK ? smooth(.46, .94, p - RECORD) : p > CONTEXT ? 1 - smooth(.02, .55, p - CONTEXT) : 1, B = track(L.brain), k = withContext(), g = netPlace(mix(...L.net.y, travel(clamp(p - NETWORK)))), t = netTime(); if (!B) return; ctx.save(); ctx.globalAlpha = a;
  const m = live.v * (1 - k), who = net.meta.sites.map(n => siteXY(B, n)); net.draw(ctx, g, t, k, who, dpr, phone, card, m > 0 && heardNow ? { m, now: heardNow, strip: listener.strip } : null); drawReply(g, m); const s = L.small ? 12 : 15.5, under = L.small ? 12 : 21 * zoom, foot = L.small || squat ? g.sound.y + g.sound.h + under : g.y + g.R + 17 * zoom; text('sound', g.sound.x, foot, { color: BLUE, weight: 600, size: s }); if (!L.small && !squat) text(k < .5 ? 'encoding model' : 'sound encoding model', g.discs[1], foot, { color: blend(BLUE, PURPLE, k), weight: 600, size: s, align: 'center', a: Math.abs(k - .5) * 2 }); if (L.small) text('predicted response', L.net.reply.x + L.net.reply.w, L.net.reply.y - 3, { color: BLUE, weight: 600, size: s, align: 'right', a: besideNet() }); else text('predicted response', B.x + B.w, foot, { color: blend(BLUE, PURPLE, k), weight: 600, size: s, align: 'right' });
  if (k > 0) { ctx.globalAlpha = a * k; const V = g.video, y = V.y + V.h + under, now_ = scenes ? sceneAt(sceneTime()) : null; text('video', V.x, y, { color: ORANGE, weight: 600, size: s }); if (now_ && !L.small) text(NAMES[now_], V.x + V.w, y, { color: DARK[now_], weight: 600, size: 13.5, align: 'right' }); const top = g.context.y + g.context.ry, low = g.y - g.R; text('features', mix(g.context.x + g.context.rx, g.discs[1] + g.R * .4, .5) + (L.small ? 8 : 22 * zoom), mix(top, low, .5), { color: ORANGE, weight: 600, size: s }); if (!squat) text('world model', g.context.x, g.context.y - g.context.ry - (L.small ? 9 : 17 * zoom), { color: ORANGE, weight: 600, size: s, align: 'center' }); } ctx.restore();
}

// The ringed site and its predictions over the last few seconds. The dot on the curve is what the brain shows now, and once a sound has ended it can be moved.
function drawReply(g, m) {
  const a = besideNet(), R = L.net.reply, S = g.sound, y = R.y + R.h, t = netTime(), off = back.v / SHOWN, size = L.small ? 11 : 14, under = L.small ? 9 : 14 * zoom; if (a <= 0) return; ctx.save(); ctx.globalAlpha *= a; for (const b of [R, S]) { const Y = b.y + b.h, f = ctx.createLinearGradient(b.x, 0, b.x + b.w * .3, 0); f.addColorStop(0, 'rgba(207,222,233,0)'); f.addColorStop(1, '#cfdee9'); line([[b.x, Y], [b.x + b.w, Y]], f, 1.2); }
  const curve = (value, q, dotAt) => { if (q <= .01) return; const P = [], n = Math.ceil(R.w / 1.6), Y = v => y - clamp(v / TOP) * R.h; for (let i = 0; i <= n; i++) P.push([R.x + R.w * i / n, Y(value(SHOWN * (1 - i / n)))]); ctx.save(); ctx.globalAlpha *= q; filled(P, y, BLUE, .16); const fade = ctx.createLinearGradient(R.x, 0, R.x + R.w * .25, 0); fade.addColorStop(0, rgba(BLUE, .3)); fade.addColorStop(1, BLUE); line(P, fade, L.small ? 1.6 : 2.2); dot(R.x + R.w * (1 - dotAt), Y(value(SHOWN * dotAt)), L.small ? 3.4 : 5, BLUE, '#fff', 1.6); ctx.restore(); };
  curve(ago => TOP * net.site(mine, t - ago, 0), 1 - m, 0); if (listener.used) curve(ago => listener.reply(4 * LAG + ago, mine), m, Math.max(0, back.v - 4 * LAG) / SHOWN);
  // the moment that is shown, on the picture of the sound
  { const q = m * smooth(.02, .25, back.v), x = S.x + S.w * (1 - off); if (q > 0) { ctx.save(); ctx.globalAlpha *= q; line([[x, S.y - 3], [x, S.y + S.h + 3]], 'rgba(255,255,255,.9)', 4); line([[x, S.y - 3], [x, S.y + S.h + 3]], INK, 1.4); if (chosenTime == null && !L.small) { const r = 9.5 * zoom, Y = S.y + S.h; dot(x, Y, r / (1 + (zoom - 1) * .7), '#fff', INK, 1.4); for (const d of [-1, 1]) line([[x + d * r * .22, Y - r * .32], [x + d * r * .56, Y], [x + d * r * .22, Y + r * .32]], INK, 1.5); } ctx.restore(); } }
  // the name of each sound, above its picture and under the response to it, for as long as any of it is in view
  ctx.font = `560 ${squat ? 12 : size * zoom}px Sans, Arial, sans-serif`; const named = (list, b, Y, shift, q) => { let next = Infinity; for (const n of [...list].reverse()) { const from = b.x + b.w * (1 - (n.from - shift) / SHOWN), to = b.x + b.w * (1 - Math.max(0, n.to - shift) / SHOWN), w = ctx.measureText(n.called).width, x = clamp(from, b.x, b.x + b.w - w); if (n.from < shift || to < b.x + Math.min(w, 26)) continue; text(n.called, x, Y, { color: BLUE, weight: 560, size, a: q * smooth(0, .25, n.from - shift) * smooth(b.x, b.x + 40, to) * (x + w + 8 > next ? 0 : 1) }); next = x; } };
  const list = m > 0 ? listener.names.map(n => ({ ...n, called: CALLED[n.name] })) : [], top = S.y - (L.small ? 9 : 13 * zoom); named(list, S, top, 0, m); if (!squat) named(list, R, y + under, 4 * LAG, m); text('hospital room', S.x, top, { color: BLUE, weight: 560, size, a: 1 - m });
  ctx.restore();
}

// The brain turns a little from side to side. At rest it is seen exactly from the left, like the picture that stands in for it.
const MNI = { y: 74.9702, z: 84.1684, w: 184.425, h: 140.175 }, EDGE = 9, SWING = 11 * Math.PI / 180; let solid = null, MID = [-38, -17.2], turned3 = 0, swing = 0;
const onBrain = (b, y, z, x = -58) => { const v = Math.sin(turned3) * (x - MID[0]) + Math.cos(turned3) * (y - MID[1]) + MID[1]; return [b.x + (MNI.y - v) / MNI.w * b.w, b.y + (MNI.z - z) / MNI.h * b.h]; }, siteXY = (b, n) => onBrain(b, sites.y[n], sites.z[n], sites.x[n]);
const HEADS = [RECORD, NETWORK, CONTEXT, WHERE, FIELD, SWAP, PAPER], sways = () => solid && !reduced.matches && HEADS.includes(active) && !(active === WHERE && peek >= 0);
// The browser may take the graphics card away, for example after sleep. What it drew is made again once it returns, and the picture stands in for the brain until then.
const again = (canvas, make, lost) => { canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost?.(); dirty = true; }); canvas.addEventListener('webglcontextrestored', () => { make(); dirty = true; }); };
function makeBrain(v, b) { solid = createBrain(v, b, { ...MNI, y: MNI.y + EDGE, w: MNI.w + 2 * EDGE }); if (!solid) return; MID = v.mid; solid.born = performance.now(); again(solid.canvas, () => makeBrain(v, b), () => { solid = null; }); }
again(over, () => { card = createThreads(over); });
function sway() { if (sways()) swing += Math.min(60, now - last) / 1000; turned3 = solid && !reduced.matches ? SWING * Math.sin(swing / 15 * 2 * Math.PI) * calm.step() : 0; }   // it holds still while the reader compares sounds
const scatterXY = i => { const b = L.scatter; return [b.x + Math.log(sites.rate[i] / .6) / Math.log(6.2 / .6) * b.w, b.y + b.h * (1 - sites.change[i] / 1.25)]; };
// The bar shows what the sound-only model can do on average, and ends at zero on the scale below. Every site starts there. Then context is added, each
// site moves by the change in its accuracy, and the bar grows by their average.
const RANGE = [-.076, .125], alongX = v => L.plot.x + (v - RANGE[0]) / (RANGE[1] - RANGE[0]) * L.plot.w;
let swarmed = null;
function swarm() {   // beads on a line: each stays close to its own change in accuracy and settles as near the middle as the others allow
  if (swarmed || !sites) return swarmed; const b = L.plot, r = phone ? 2.6 : squat ? 2.8 : 6.9 * zoom, gap = 2 * r + (phone ? .6 : 1.4 * zoom), mid = b.y + b.h / 2, zero = alongX(0), n = 272, change = i => sites.context[i] - sites.sound[i], X = [...Array(n).keys()].map(i => alongX(change(i))), wait = X.map((_, i) => ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1), x = Float64Array.from(X), y = Float64Array.from(wait, v => (v - .5) * 16 * gap), order = [...X.keys()].sort((p, q) => X[p] - X[q]);
  for (let s = 0; s < 230; s++) {
    const calm = s > 160; for (let i = 0; i < n; i++) { if (!calm) y[i] *= .965; x[i] += (X[i] - x[i]) * (calm ? .22 : .5); }
    for (let k = 0; k < (calm ? 6 : 2); k++) { for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) { const i = order[p], j = order[q], dx = x[j] - x[i]; if (dx > gap) { if (X[j] - X[i] > 4 * gap) break; continue; } const dy = y[j] - y[i], d = Math.hypot(dx, dy) || 1e-6; if (d < gap) { const m = (gap - d) / d * .5; x[i] -= dx * m; x[j] += dx * m; y[i] -= dy * m; y[j] += dy * m; } } for (let i = 0; i < n; i++) { const side = change(i) > 0 ? 1 : -1; if ((x[i] - zero) * side < 1) x[i] = zero + side; } }
  } return swarmed = { r, at: X.map((_, i) => ({ x: x[i], y: mid + y[i], up: change(i) > 0, wait: wait[i], lean: ((Math.sin(i * 78.233) * 43758.5453) % 1 + 1) % 1 })) };
}
const growth = () => clamp((clockOf(BETTER) - .9) / 3.4);
const moved = (i, g) => ease(clamp((g - swarm().at[i].wait * .62) / .38));
const improved = g => { let n = 0; if (swarm()) for (let i = 0; i < 272; i++) if (swarmed.at[i].up && moved(i, g) > .5) n++; return n; };
const siteAt = (i, g) => { const q = swarm().at[i], x0 = alongX(0) + (q.lean - .5) * 15 * zoom; return [mix(x0, q.x, moved(i, g)), q.y]; };
const toned = i => !swarmed ? BLUE : blend(BLUE, swarmed.at[i].up ? PURPLE : '#8b8791', smooth(0, .5, moved(i, growth())));
function drawBetter() {
  const e = p - BETTER; if (e < -.75 || e > .5 || !swarm()) return; const b = L.plot, g = growth(), x = alongX(0), size = phone ? 12.5 : 17, y1 = b.y + b.h, said = smooth(.02, .3, g);
  ctx.save(); ctx.globalAlpha = smooth(.35, .7, clamp(e + 1)) * (1 - smooth(.02, .3, e)); line([[x, b.y - 4], [x, y1 + 4]], BLUE, 1.8);
  { const mean = k => sites[k].reduce((u, v) => u + v, 0) / 272, both = [mean('sound'), mean('context')], start = alongX(-both[0]), h = phone ? 8 : 13 * zoom, y = b.y - h - (phone ? 4 : 5 * zoom), size_ = phone ? 22 : 38 * zoom; let sum = 0; for (let i = 0; i < 272; i++) sum += (sites.context[i] - sites.sound[i]) * moved(i, g); const x2 = alongX(sum / 272);
    ctx.fillStyle = BLUE; ctx.fillRect(start, y, x - start, h); if (x2 > x) { ctx.fillStyle = PURPLE; ctx.fillRect(x, y, x2 - x, h); }
    const tag = (X, v, name, color, a) => { if (a <= 0) return; ctx.save(); ctx.font = `400 ${size_}px Display`; const w = ctx.measureText(v).width; ctx.restore(); big_(v, X, y - (phone ? 8 : 12 * zoom), color, size_, a); name.forEach((s, i) => text(s, X + w + (phone ? 6 : 10 * zoom), y - (phone ? 14 : 32 * zoom) + i * 19 * zoom, { color, weight: 640, size: phone ? 12 : 16, a })); };
    tag(start, both[0].toFixed(2).slice(1), phone ? ['sound'] : ['average with', 'sound alone'], BLUE, 1); const q = smooth(.75, 1, g); line([[x2, b.y - 5], [x2, y1 + 4]], rgba(PURPLE, smooth(.05, .3, g)), 1.8); tag(x, '+' + (both[1] - both[0]).toFixed(2).slice(1), phone ? ['with context'] : ['average change', 'with context'], PURPLE, q); }
  const Y = y1 + (phone ? 18 : 30 * zoom), from = phone ? 12 : 22 * zoom; text('better with context', x + from + (phone ? 26 : 52 * zoom), Y, { color: PURPLE, weight: 640, size, a: said }); wire([[x + from, Y], [x + from + (phone ? 20 : 40 * zoom), Y]], { color: PURPLE, a: said, width: 1.6 }); text('worse', x - from - (phone ? 26 : 52 * zoom), Y, { align: 'right', color: SOFT, weight: 640, size, a: said }); wire([[x - from, Y], [x - from - (phone ? 20 : 40 * zoom), Y]], { color: SOFT, a: said, width: 1.6 });
  for (const v of phone || squat ? [0, .1] : [0, .05, .1]) { const X = alongX(v); if (v) line([[X, y1 - 3], [X, y1 + 4]], WIRE, 1.2); text(v ? '+' + String(v).slice(1) : '0', X, Y, { align: 'center', color: INK, size: phone ? 11.5 : 15 }); } if (!phone && !squat) text('change in prediction accuracy (correlation)', alongX(.1), Y + 25 * zoom, { align: 'right', color: INK, weight: 560, size: 15, a: said }); ctx.restore();
}
let brains = null, soon = 0; const prepare = () => { clearTimeout(soon); soon = setTimeout(() => { if (img.brain && L) brainAt(1); if (L) swarm(); }, 120); };   // resize the brain and settle the dots before they are needed
function brainAt(w) {
  brains ||= [...new Set([L.brain[WHERE], L.brain[SWAP], L.brain[PAPER], L.brain[RECORD], L.brain[NETWORK]].filter(Boolean).map(b => Math.round(b.w * dpr)))].sort((a, b) => a - b).map(w => { const c = Object.assign(document.createElement('canvas'), { width: w, height: Math.round(w / ASPECT) }), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img.brain, 0, 0, c.width, c.height); return c; }); return brains.find(c => c.width >= w * dpr - 1) || brains.at(-1);
}
const onward = () => ease(clamp((p - TRY - .1) / .46));   // from the reader's slide to the next
function drawBrain() {
  if (!img.brain) return; let b, a; const e = p - FLEXIBLE; if (e > -1 && e < 0) { b = glide(L.brain[TRY], L.brain.pass, onward()); a = (1 - smooth(.66, .9, e + 1)) * mix(1, .9, e + 1); } else if (e >= 0 && e < 1) { b = L.brain[PAPER]; a = smooth(.45, .9, e); } else if (p > BETTER - .5 && p < WHERE) { b = L.brain[WHERE]; a = smooth(.12, .55, p - BETTER); } else { b = track(L.brain); if (!b) return; a = b.a; }
  if (a <= 0) return; ctx.save(); ctx.globalAlpha = a; const q = solid ? clamp((now - solid.born) / 600) : 0; if (q < 1 && img.brain) ctx.drawImage(brainAt(b.w), b.x, b.y, b.w, b.h); if (q > 0) { ctx.globalAlpha = a * q; const k = b.w / MNI.w, w = Math.round((MNI.w + 2 * EDGE) * k * dpr), h = Math.round(b.h * dpr), fine = w * 2 <= 1700 ? 2 : 1; ctx.drawImage(solid.draw(w * fine, h * fine, turned3), 0, 0, w * fine, h * fine, b.x - EDGE * k, b.y, w / dpr, h / dpr); } ctx.restore();
}
function drawSites() {   // the same 272 dots carry through the accuracy plot, the brain and the slow-to-fast plot
  let front = null;
  if (!sites || p < RECORD - .54 || (p > WHERE + .5 && p < SWAP - .45 && !L.brain[FIELD]) || (p > SWAP + .45 && p < FLEXIBLE - .72)) return; const i = Math.floor(p), t = p - i, big = phone ? 3.2 : clamp(W / zoom / 270, 4, 5.4), Rb = phone ? 1.5 : 2.4, Rf = phone ? 3 : 4.6; ctx.save();
  for (const n of order272) {
    let x, y, r, a = 1, c = sites.color[n], rim = sites.rim[n]; const has = sites.rate[n] != null;
    if (p <= CONTEXT || (p < BETTER && pulse?.[n] >= 0 && p - CONTEXT < .62 + .2 * n / 272)) {   // on the recorded brain, then as the network's prediction
      const b = track(L.brain), j = pulse ? pulse[n] : -1, go = clamp(p - RECORD), link = net?.meta.traceSites.includes(n), away = p > CONTEXT ? ease(clamp((p - CONTEXT - .06 - .1 * n / 272) / .46)) : 0, B = p > CONTEXT ? L.brain[CONTEXT] : b; if (!B) continue; [x, y] = siteXY(B, n); rim = null;
      if (j < 0) { a = (B.a ?? 1) * (1 - smooth(0, .45, go)) * .5; r = phone ? 1.4 : 2; c = INK; if (a <= .01) continue; }
      else { const k = withContext(), v = go > .3 ? predicted(j, k) * smooth(.3, .8, go) * (1 - away) : 0, tone = blend(BLUE, PURPLE, k), u = L.net.u / Math.max(1, 1 + (zoom - 1) * .7); a = (p > CONTEXT ? 1 : B.a ?? 1); r = mix(mix(link ? (phone ? 2.6 : 4.2) : phone ? 1.4 : 2, (2.2 + 6 * v) * u, smooth(.2, .7, go)), Rb, away); c = blend(blend(INK, blend(blend('#ffffff', tone, .4), tone, v), smooth(.1, .6, go)), toned(n), away); if (go < .3 && !link) a *= .5 + .5 * go / .3; rim = go > .3 && !away ? '#ffffff' : null; if (away && swarm()) { const [X, Y] = siteAt(n, growth()); x = mix(x, X, away); y = mix(y, Y, away); r = mix(r, swarmed.r / (1 + (zoom - 1) * .7), away); } }
    }
    else if (p <= BETTER) { if (!swarm()) continue; [x, y] = siteAt(n, growth()); a = p === BETTER ? 1 : smooth(.42, .7, p - CONTEXT); r = swarmed.r / (1 + (zoom - 1) * .7); c = toned(n); rim = null; }
    else if (p < WHERE) { const s = ease(clamp((t - .1 - .26 * sites.near[n]) / .62)), A = siteAt(n, 1), B = siteXY(L.brain[WHERE], n), C = swarm().at[n].up ? PURPLE : '#8b8791'; x = mix(A[0], B[0], s); y = mix(A[1], B[1], s); r = mix(swarmed.r / (1 + (zoom - 1) * .7), big, s); const w = smooth(0, .5, spread() - sites.far[n]); c = blend(C, blend(UNLIT, c, w), s); rim = s > .5 ? (w > .5 ? rim : '#ffffff') : null; }
    else if (p <= WHERE) { const s = smooth(0, .5, spread() - sites.far[n]); [x, y] = siteXY(L.brain[WHERE], n); r = big * (1 + .5 * Math.sin(Math.PI * s)); c = blend(UNLIT, c, s); rim = s > .5 ? rim : '#ffffff'; }
    else if (p < FIELD) { const b = track(L.brain) || L.brain[WHERE], s = L.brain[FIELD] ? travel(t) : 0; [x, y] = siteXY(b, n); r = mix(big, 2.2, s); a = (b.a ?? 1) * mix(1, .55, s); }
    else if (p < SWAP + .5) { const b = track(L.brain); if (!b) continue; [x, y] = siteXY(b, n); r = phone ? 1.4 : 2.2; a = (b.a ?? 1) * .55; }
    else if (p <= FLEXIBLE) { const u = p === FLEXIBLE ? 1 : t, s = ease(clamp((u - .54 - .12 * sites.near[n]) / .34)), A = siteXY(u < 1 ? glide(L.brain[TRY], L.brain.pass, onward()) : L.brain.pass, n); r = Rf; a = smooth(.3, .5, u); if (has) { const B = scatterXY(n); x = mix(A[0], B[0], s); y = mix(A[1], B[1], s); } else { [x, y] = A; a *= 1 - smooth(.52, .66, u); } }
    else { const s = p === PAPER ? 1 : ease(clamp((t - .12 - .2 * sites.near[n]) / .66)), B = siteXY(L.brain[PAPER], n), A = has ? scatterXY(n) : B; x = mix(A[0], B[0], s); y = mix(A[1], B[1], s); r = mix(Rf, phone ? 2 : 3.4, s) * (1 + .75 * passing(sites.far[n])); if (!has) a = s; }
    if (a <= .01) continue; if (pulse?.[n] === mine && p > RECORD + .6 && p < CONTEXT - .75) { front = [x, y, r, c, a]; continue; } if (card && pulse?.[n] >= 0 && p > RECORD + .46 && p <= CONTEXT) { const R = r * (1 + (zoom - 1) * .7); card.dot(x, y, R + (rim ? 1 : 0), '#ffffff', a); card.dot(x, y, R, c, a); continue; }
    ctx.globalAlpha = a; dot(x, y, r, c, rim, phone ? .6 : .8);
  }
  if (front) {   // the ringed site, and the line that joins it to its curve, lie in front of the others
    const [x, y, r, c, a] = front, k = 1 + (zoom - 1) * .7, R = r * k, own = besideNet(), ring = (L.small ? 1.3 : 2) * k, put_ = (q, color, w) => { if (w <= .01) return; if (card) card.dot(x, y, q, color, w); else { ctx.globalAlpha = w; dot(x, y, q / k, color); } }; if (!L.small && own > .01) { const b = L.net.reply, X = b.x - 1, Y = b.y + b.h, d = Math.min(24 * zoom, (Y - y) * .25), n = card ? 330 : 40, P = []; for (let i = 0; i <= n; i++) { const q = i / n, w = 1 - q, m = (y + Y - d) / 2; P.push([(w ** 3 + 3 * w * w * q) * x + (3 * w * q * q + q ** 3) * (X - d), w ** 3 * y + (3 * w * w * q + 3 * w * q * q) * m + q ** 3 * (Y - d)]); } for (let i = 1; i <= n / 6; i++) { const q = i / (n / 6) * Math.PI / 2; P.push([X - d * Math.cos(q), Y - d + d * Math.sin(q)]); } if (card) { for (const [px, py] of P) card.dot(px, py, 1.5 * k, '#ffffff', a * own * .5); for (const [px, py] of P) card.dot(px, py, .72 * k, INK, a * own); } else { ctx.globalAlpha = a * own; line(P, 'rgba(255,255,255,.9)', 4); line(P, INK, 1.3); } }
    put_(R + 2 * ring + 1.2, '#ffffff', a * own); put_(R + 2 * ring, INK, a * own); put_(R + ring, '#ffffff', a); put_(R, c, a); }
  ctx.restore();
}
// The sites light up outward from primary auditory cortex. The two numbers are the nearest and farthest fifths of the superior temporal gyrus in Fig. 2B.
const ripple = () => reduced.matches ? -1 : (reading[PAPER] - .7) * 2.1, passing = d => { const q = ripple() - d; return q > 0 && q < 1.1 ? Math.sin(Math.PI * q / 1.1) : 0; };   // the same wave on the last slide
function drawLast() {
  const a = smooth(FLEXIBLE + .72, PAPER, p); if (a <= 0 || !sites?.far) return; const b = L.brain[PAPER], d = ripple(), [x, y] = onBrain(b, -22, 10), mm = b.w / MNI.w; ctx.save(); ctx.globalAlpha = a; if (d > .1 && d < 7.6) { ctx.beginPath(); ctx.arc(x, y, d * 10 * mm * .82, 0, 7); ctx.strokeStyle = rgba(INK, .3 * (1 - smooth(5.2, 7.6, d))); ctx.lineWidth = 1.3; ctx.stroke(); } dot(x, y, phone ? 4 : 5.6, 'rgba(255,255,255,.96)', INK, 1.5); dot(x, y, 1.7, INK); ctx.restore();
}
const UNLIT = '#cfcad2', spread = () => Math.max(0, clockOf(WHERE) - .5) * 2.5;
const big_ = (s, x, y, color, size, a, align = 'left') => { ctx.save(); ctx.globalAlpha *= a; ctx.font = `400 ${size}px Display, Georgia, serif`; ctx.textAlign = align; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round'; ctx.lineWidth = 7 * zoom; ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.strokeText(s, x, y); ctx.fillStyle = color; ctx.fillText(s, x, y); ctx.restore(); };
// A smooth line around a group of sites: how far the group reaches in each direction, evened out, turned back into a curve
function around(list, b, pad) {
  const P = list.map(n => siteXY(b, n)), c = [0, 1].map(k => P.reduce((a, q) => a + q[k], 0) / P.length), N = 90, step = 2 * Math.PI / N; let h = Array.from({ length: N }, (_, i) => pad + Math.max(...P.map(q => (q[0] - c[0]) * Math.cos(i * step) + (q[1] - c[1]) * Math.sin(i * step))));
  for (let k = 0; k < 24; k++) h = h.map((v, i) => .25 * h[(i + N - 1) % N] + .5 * v + .25 * h[(i + 1) % N]); const out = h.map((v, i) => { const d = (h[(i + 1) % N] - h[(i + N - 1) % N]) / (2 * step), u = Math.cos(i * step), w = Math.sin(i * step); return [c[0] + v * u - d * w, c[1] + v * w + d * u]; }); return [...out, out[0]];
}
function drawWhere() {
  const a = at(WHERE); if (a <= 0 || !sites?.far) return;
  const b = L.brain[WHERE], d = spread(), [x, y] = onBrain(b, -22, 10), k = phone ? 5 : 7.5, mm = b.w / MNI.w; ctx.save(); ctx.globalAlpha = a;
  if (d > .1 && d < 7.6) { ctx.beginPath(); ctx.arc(x, y, d * 10 * mm * .82, 0, 7); ctx.strokeStyle = rgba(INK, .32 * (1 - smooth(5.4, 7.6, d))); ctx.lineWidth = 1.4; ctx.stroke(); }
  dot(x, y, k, 'rgba(255,255,255,.96)', INK, 1.7); dot(x, y, 2, INK);
  const tiny = phone || squat;
  const label = (list, X, Y, value, name, q, foot, end) => {   // the number, what it is the share of, and a line to the group it describes
    if (q <= 0) return; const s = tiny ? 25 : 46 * zoom, t = tiny ? 11.5 : 15.5, ring = around(list, b, tiny ? 6 : 11 * zoom), from = [X + s * .34, foot ? Y + (tiny ? 24 : (14 + 20 * name.length) * zoom) : Y - s * .95], to = end || ring.reduce((m, r) => Math.hypot(r[0] - from[0], r[1] - from[1]) < Math.hypot(m[0] - from[0], m[1] - from[1]) ? r : m);
    ctx.globalAlpha = a * q; for (const [c, w] of [['rgba(255,255,255,.9)', 4], [INK, 1.2]]) { line(ring, c, w); line([from, to], c, w); } ctx.globalAlpha = a; big_(value, X, Y, ORANGE, s, q); ctx.save(); ctx.font = `400 ${s}px Display`; const w = ctx.measureText(value).width; ctx.restore();
    text('from context', X + w + 9 * zoom, Y - s * .2, { color: ORANGE, weight: 600, size: t, halo: true, a: q }); name.forEach((s, i) => text(s, X, Y + (tiny ? 13 + 14 * i : (19 + 20 * i) * zoom), { color: INK, weight: 520, size: t, halo: true, a: q }));
  };
  label(sites.first, phone ? b.x + b.w * .56 : Math.min(b.x + b.w * .93, W - 312 * zoom), b.y + b.h * (phone ? .2 : .13), '10%', phone ? ['near primary auditory cortex'] : ['near primary auditory cortex,', 'where sound first reaches the cortex'], smooth(.6, 1.6, d), true, [x, y]);
  label(sites.last, b.x + b.w * (phone ? 0 : -.045), b.y + b.h * .93, '43%', ['farthest forward'], smooth(5, 6.4, d), false); dot(x, y, k, 'rgba(255,255,255,.96)', INK, 1.7); dot(x, y, 2, INK); ctx.restore();
}

// The two ends of the frequency axis, in words
const ends_ = (b, color, right = false) => [['high', b.y + 9 * zoom], ['frequency', b.y + 26 * zoom], ['low', b.y + b.h - 26 * zoom], ['frequency', b.y + b.h - 9 * zoom]].forEach(([s, y]) => text(s, right ? b.x + b.w + 13 * zoom : b.x - 11 * zoom, y, { size: 14, align: right ? 'left' : 'right', color }));
/* ---------- The receptive field of one site passes over a sentence ---------- */
const SPAN = [-.9, 1.98];   // the part of the sentence recording that is shown, in seconds. The field starts out before the first word.
const PATH = [[0, -.05], [1.3, -.05], [3.7, .52], [4.9, .52], [8.3, 1.72], [9.7, 1.72], [10.5, 1.98], [11.4, 1.98], [12.2, -.05]];   // it stops where the response is highest and lowest
function fieldTime() {   // the moment at the right edge of the receptive field, in seconds of the sentence
  const lo = -.05, hi = SPAN[1]; if (playing()) return clamp(audio.currentTime, lo, hi); if (scrub != null) return clamp(scrub, lo, hi); if (reduced.matches) return .52;
  return along(p === FIELD ? arrived(FIELD) % 12.2 : 0);
}
const along = t => { let i = 0; while (i < PATH.length - 2 && t > PATH[i + 1][0]) i++; return mix(PATH[i][1], PATH[i + 1][1], smooth(PATH[i][0], PATH[i + 1][0], t)); };
const whereLeft = () => { let best = 0; for (let t = 0; t < 12.2; t += .05) if (Math.abs(along(t) - left) < Math.abs(along(best) - left)) best = t; return best; };   // so that the field goes on from where it stands
const response = t => { const S = sentence, i = clamp((t - S.start) * S.rate, 0, S.frames - 1), k = Math.floor(i); return mix(S.response[k], S.response[Math.min(S.frames - 1, k + 1)], i - k); };
function rounded(b, r) { ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, Math.max(0, Math.min(r, b.w / 2, b.h / 2))); }
const window_ = t => { const b = L.sound, k = b.w / (SPAN[1] - SPAN[0]), x1 = b.x + (t - SPAN[0]) * k; return box(x1 - .8 * k, b.y, .8 * k, b.h); };
let left = -.05;
function drawField() {
  const a = at(FIELD); if (a <= 0 || !sentence || !fields) return;
  const b = L.sound, r = L.reply, S = sentence, X = t => b.x + (t - SPAN[0]) / (SPAN[1] - SPAN[0]) * b.w, t = p === FIELD ? fieldTime() : reading[FIELD] ? left : -.05, win = window_(t), x1 = win.x + win.w, own = p === FIELD ? 1 : p < FIELD ? smooth(.9, 1, p - WHERE) : 0, x0 = Math.max(win.x, b.x);
  if (p === FIELD) left = t; ctx.save(); ctx.globalAlpha = a;
  const wide = S.frames / S.rate / (SPAN[1] - SPAN[0]) * b.w; ctx.save(); ctx.beginPath(); ctx.rect(b.x, b.y, b.w, b.h); ctx.clip(); ctx.drawImage(stamp('sentence', S.map, wide, b.h, { up: BLUE, down: null, levels: [.12, .27, .42, .57, .72, .87] }), X(S.start), b.y, wide, b.h); ctx.restore();
  S.words.forEach(([q, u, v]) => { const on = t >= u && t <= v + .1; ctx.save(); ctx.font = `${on ? 560 : 430} ${(phone || squat ? 12.5 : 25) * zoom}px Text, Georgia, serif`; ctx.fillStyle = on ? BLUE : blend(BLUE, '#ffffff', .3); ctx.textAlign = 'center'; ctx.fillText(q, X((u + v) / 2), b.y - (phone || squat ? 9 : 14 * zoom)); ctx.restore(); });
  if (own) {
    ctx.save(); ctx.globalAlpha *= own; ctx.beginPath(); ctx.rect(b.x - 2, b.y - 1, b.w + 4, b.h + 2); ctx.clip(); ctx.fillStyle = '#fff'; ctx.fillRect(win.x, win.y, win.w, win.h); ctx.drawImage(stamp('window', fields.far[0], win.w, win.h, { up: PURPLE, down: SLATE }), win.x, win.y, win.w, win.h);
    ctx.save(); ctx.beginPath(); ctx.rect(win.x, win.y, win.w, win.h); ctx.clip(); ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha *= .4; ctx.drawImage(stamp('sentence', S.map, wide, b.h, { up: BLUE, down: null, levels: [.12, .27, .42, .57, .72, .87] }), X(S.start), b.y, wide, b.h); ctx.restore(); ctx.restore();
    ctx.save(); ctx.globalAlpha *= own; ctx.strokeStyle = PURPLE; ctx.lineWidth = 1.7; ctx.strokeRect(x0, win.y, x1 - x0, win.h); ctx.restore();
  }
  // What the site would do. The line ends at the present moment.
  const mid = r.y + r.h * .47, Y = v => mid - v * r.h * .5, P = []; for (let q = SPAN[0]; q <= t; q += 1 / S.rate) P.push([X(q), Y(response(q))]); P.push([x1, Y(response(t))]);
  line([[b.x, mid], [b.x + b.w, mid]], '#e8e4ea'); line([[x1, b.y + b.h + 3], [x1, Y(response(t)) - 7]], rgba(PURPLE, .5), 1, [2, 4]);
  if (P.length > 1) { for (const [up, c] of [[1, PURPLE], [0, SLATE]]) { ctx.save(); ctx.beginPath(); ctx.rect(b.x - 2, up ? r.y - 30 : mid, b.w + 12, up ? mid - r.y + 30 : r.h); ctx.clip(); filled(P, mid, c, .24); line(P, c, phone ? 1.8 : 2.6); ctx.restore(); } dot(...P.at(-1), 5, response(t) >= 0 ? PURPLE : SLATE, '#fff', 1.6); const v = response(t), q = x1 + (phone ? 11 : 17 * zoom); if (Math.abs(v) > .25) wire([[q, mid], [q, Y(v)]], { color: v > 0 ? PURPLE : SLATE, width: 2.2, a: smooth(.25, .6, Math.abs(v)) }); }
  const size = phone ? 12 : 15.5; text('predicted response', b.x, mid + (phone ? 13 : 19 * zoom), { weight: 600, color: PURPLE, size });
  if (!phone) { ends_(b, INK, true); if (own) { ctx.save(); ctx.globalAlpha *= own; if (x1 - x0 > 130 * zoom) text('earlier', x0 + 2, b.y + b.h + 15 * zoom, { size: 14, color: PURPLE }); text('now', x1 - 3, b.y + b.h + 15 * zoom, { size: 14, color: PURPLE, align: 'right' }); ctx.restore(); } }
  if (own && p === FIELD && !touched[FIELD]) { const x = (x0 + x1) / 2, y = b.y + b.h, q = phone ? 9 : 11 * zoom; dot(x, y, q / (1 + (zoom - 1) * .7), '#fff', PURPLE, 1.5); for (const d of [-1, 1]) line([[x + d * q * .24, y - q * .3], [x + d * q * .56, y], [x + d * q * .24, y + q * .3]], PURPLE, 1.6); }
  ctx.restore();
}
// The one site: it swells with its response.
function drawListener() {
  const B = L.brain[FIELD]; if (!B || !swap || !sentence || p <= WHERE + .5 || p >= SWAP) return; const b = track(L.brain), v = reading[FIELD] ? response(left) * (1 - smooth(0, .25, Math.abs(p - FIELD))) : 0, [x, y] = onBrain(b, swap.far.y, swap.far.z, swap.far.x), r = 6.4 + 8 * Math.max(0, v) + 2.4 * Math.min(0, v); ctx.save(); ctx.globalAlpha = smooth(.5, .9, p - WHERE);
  if (p === FIELD || p < FIELD + .3) { const R = L.reply, X = R.x - 10, Y = R.y + R.h * .47, q = p < FIELD ? smooth(.85, 1, p - WHERE) : 1 - smooth(0, .25, p - FIELD), P = []; for (let i = 0; i <= 30; i++) { const t = i / 30, u = 1 - t; P.push([u ** 3 * x + 3 * u * u * t * x + 3 * u * t * t * mix(x, X, .35) + t ** 3 * X, u ** 3 * y + 3 * u * u * t * mix(y, Y, .8) + 3 * u * t * t * Y + t ** 3 * Y]); } ctx.save(); ctx.globalAlpha *= q; line(P, 'rgba(255,255,255,.9)', 4); line(P, SOFT, 1.2); ctx.restore(); }
  if (v > .05) dot(x, y, r + 7 * v, rgba(PURPLE, .2)); dot(x, y, r + 1.9, '#fff'); dot(x, y, r, v < -.04 ? blend(PURPLE, SLATE, clamp(-v * 2)) : PURPLE); ctx.restore();
}
function drawOpening() {
  if (!swap || !sentence || !fields) return;
  if (p > WHERE && p < FIELD) {   // a site on the brain opens into its receptive field
    const t = p - WHERE, e = ease(clamp((t - .12) / .8)), [x, y] = onBrain(L.brain[FIELD] ? track(L.brain) : L.brain[WHERE], swap.far.y, swap.far.z, swap.far.x), r = phone ? 5 : 8, w = window_(reading[FIELD] ? left : -.05), b = glide(box(x - r, y - r, 2 * r, 2 * r), w, e); ctx.save(); ctx.globalAlpha = smooth(0, .1, t) * (1 - smooth(.97, 1, t)); rounded(b, mix(r, 0, smooth(.25, .9, e)));
    ctx.fillStyle = rgba('#ffffff', .9 * (1 - e)); ctx.fill(); ctx.fillStyle = rgba(PURPLE, .85 * (1 - smooth(0, .5, e))); ctx.fill(); ctx.strokeStyle = PURPLE; ctx.lineWidth = 1.7; ctx.stroke(); if (e > .4) { ctx.clip(); landscape(ctx, fields.far[0], b, { a: smooth(.4, .85, e) }); } ctx.restore();
  }
  if (p > FIELD && p < SWAP) {   // and the field takes its place in the swap
    const t = p - FIELD, e = ease(clamp(t / .86)), b = glide(window_(left), L.rowsOf[1].A, e); ctx.save(); ctx.globalAlpha = 1 - smooth(.94, 1, t); ctx.fillStyle = '#fff'; ctx.fillRect(b.x, b.y, b.w, b.h); landscape(ctx, fields.far[0], b); ctx.strokeStyle = PURPLE; ctx.lineWidth = 1.7; ctx.strokeRect(b.x, b.y, b.w, b.h); ctx.restore();
  }
}

/* ---------- The swap ---------- */
// The same sound goes through the model twice. First with its own context, then with the context of another moment, each shown as its 512 values.
const LIGHT = '#c79ade', SHEET = (() => {   // the values keep their neighbors from the network's disc, but stand in rows as wide as the receptive field below them
  const P = [...Array(512).keys()].map(k => { const r = Math.sqrt((k + .5) / 512), a = k * Math.PI * (3 - Math.sqrt(5)); return [r * Math.cos(a), r * Math.sin(a)]; }), o = [...P.keys()].sort((a, b) => P[a][0] - P[b][0]), at = []; for (let c = 0; c < 32; c++) o.slice(c * 16, c * 16 + 16).sort((a, b) => P[a][1] - P[b][1]).forEach((k, r) => { at[k] = [(c + .5) / 32, (r + .5) / 16]; }); return at;
})();
const swapping = () => clockOf(SWAP);
const clouds = new Map();
function cloud(b, i, a) {
  if (a <= .01 || !contexts) return; const w = Math.ceil(b.w * dpr) + 8, h = Math.ceil(b.h * dpr) + 8, id = [i, w, h].join('|'); let c = clouds.get(id);
  if (!c) { c = Object.assign(document.createElement('canvas'), { width: w, height: h }); const g = c.getContext('2d'), R = b.w * dpr / 400 * (phone ? 1.1 : 1); for (const [lo, hi] of [[0, .34], [.34, .67], [.67, 1.01]]) { g.fillStyle = blend('#ffffff', ORANGE, Math.min(1, .28 + .72 * hi)); g.beginPath(); for (let k = 0; k < 512; k++) { const v = contexts[i * 512 + k] / 255; if (v < lo || v >= hi) continue; const x = 4 + SHEET[k][0] * (w - 8), y = 4 + SHEET[k][1] * (h - 8), r = (.75 + 2.9 * Math.sqrt(v)) * R; g.moveTo(x + r, y); g.arc(x, y, r, 0, 7); } g.fill(); } if (clouds.size > 8) clouds.clear(); clouds.set(id, c); }
  ctx.save(); ctx.globalAlpha = a; ctx.drawImage(c, b.x - 4 / dpr, b.y - 4 / dpr, w / dpr, h / dpr); ctx.restore();
}
function drawSwap() {
  const a = at(SWAP); if (a <= 0 || !swap || !fields) return; const t = swapping(), S = L.same, size = phone ? 11.5 : 15.5, second = smooth(2.7, 3.3, t), focus = watched.map((q, i) => mix(1, .22, watched[1 - i].step())); ctx.save(); ctx.globalAlpha = a;
  if (L.bands) L.bands.forEach((b, i) => { ctx.globalAlpha = a * (i ? second : 1) * focus[i]; ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 10 * zoom); ctx.fillStyle = '#faf7fb'; ctx.fill(); }); ctx.globalAlpha = a;
  if (swapSound) settled('swap', swapSound, S, { up: BLUE, down: null, levels: SOUND, lines: .6 });
  text(small_('the same sound', 'the same sound, twice'), S.x, S.y - (phone ? 7 : 14 * zoom), { color: BLUE, weight: 600, size });
  [['this moment', 1], ['another moment', second]].forEach(([s, q], i) => { const c = L.clouds[i], o = { color: ORANGE, weight: 600, size: phone ? 11 : 15, align: 'center', a: q * focus[i] }; cloud(c, i, a * q * focus[i]); if (!phone && !squat) text('context of', c.x + c.w / 2, c.y - 32 * zoom, o); text(squat ? s.split(' ')[0] : s, c.x + c.w / 2, c.y - (phone ? 7 : 13 * zoom), o); });
  L.rowsOf.forEach((r, k) => {
    const d = swap[r.k], F = fields[r.k], T = r.trace, n = d.own.length, X = i => T.x + i / (n - 1) * T.w, Y = v => T.y + T.h * (.6 - clamp(v, -3, 4.2) * .13), draw = (f, col, w, upto, q) => { const m = Math.round(n * upto); if (m < 2 || q <= .01) return; ctx.save(); ctx.globalAlpha = a * q; ctx.beginPath(); ctx.moveTo(X(0), Y(f[0])); for (let i = 1; i < m - 1; i++) ctx.quadraticCurveTo(X(i), Y(f[i]), X(i + .5), Y((f[i] + f[i + 1]) / 2)); ctx.lineTo(X(m - 1), Y(f[m - 1])); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineJoin = 'round'; ctx.stroke(); ctx.restore(); };
    if (phone) text(k ? 'a site farther away' : 'a site near primary auditory cortex', r.nx, r.ny, { color: INK, weight: 600, size }); else (k ? ['farther', 'away'] : ['near primary', 'auditory cortex']).forEach((s, i) => text(s, r.nx, r.ny + (i - .5) * 20 * zoom, { color: INK, weight: 600, size: 16, align: 'right' }));
    if (k && !phone) { const y = r.A.y + r.A.h + (squat ? 12 : 30 * zoom); text('receptive field', (r.A.x + r.B.x + r.B.w) / 2, y, { color: PURPLE, weight: 600, size: 16, align: 'center' }); text('predicted response', T.x + T.w / 2, y, { color: PURPLE, weight: 600, size: 16, align: 'center' }); }
    const slide = ease(clamp((t - 2.9) / .8)), turn = ease(clamp((t - 3.7) / .9)), B = glide(r.A, r.B, slide); if (t > 2.9) { ctx.save(); ctx.globalAlpha = a * focus[1]; ctx.fillStyle = '#fff'; ctx.fillRect(B.x, B.y, B.w, B.h); turn === 1 && slide === 1 ? settled(r.k + 1, F[1], r.B) : landscape(ctx, between(F[0], F[1], turn), B); ctx.strokeStyle = blend(PURPLE, LIGHT, slide); ctx.lineWidth = 2; ctx.strokeRect(B.x, B.y, B.w, B.h); ctx.restore(); }
    ctx.save(); ctx.globalAlpha = a * focus[0]; ctx.fillStyle = '#fff'; ctx.fillRect(r.A.x, r.A.y, r.A.w, r.A.h); settled(r.k + 0, F[0], r.A); ctx.strokeStyle = PURPLE; ctx.lineWidth = 2; ctx.strokeRect(r.A.x, r.A.y, r.A.w, r.A.h); ctx.restore();
    draw(d.other, LIGHT, phone ? 2 : 3.4, smooth(4.2, 6, t), focus[1]); draw(d.own, PURPLE, phone ? 1.5 : 2.1, smooth(.3, 2.4, t), focus[0]);
    if (k && !phone && !squat) SAID.forEach(([s, i, v], n) => text(s, X(i), Y(v) - (n || T.w > 330 * zoom ? 0 : 19 * zoom), { color: n ? '#9560b5' : PURPLE, weight: 600, size: 15, halo: true, a: (n ? smooth(5.4, 6.2, t) : smooth(1.6, 2.4, t)) * focus[n], align: 'left' }));
    const b = L.brain[SWAP]; if (b) { const [x, y] = onBrain(b, d.y, d.z, d.x), bx = r.nx - r.name - 4, by = r.ny, R = 6.4; ctx.globalAlpha = a; ctx.beginPath(); ctx.moveTo(x + R + 4, y); ctx.bezierCurveTo(mix(x, bx, .6), y, mix(x, bx, .55), by, bx, by); ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 4; ctx.stroke(); ctx.strokeStyle = SOFT; ctx.lineWidth = 1.2; ctx.stroke(); dot(x, y, R + 1.9, '#fff'); dot(x, y, R, PURPLE); }
  }); ctx.restore();
}
const SAID = [['this moment', 76, 3.5], ['another moment', 20, 3.5]];   // where each curve is named, as sample and height
// Where each behavior gathers most, and the order in which the pictures arrive.
const GATHERS = { unattended: [.79, .3], spoken: [.53, .69], task: [.145, .765], phone: [.485, .455], rest: [.515, .305] }, ARRIVE = Object.keys(GATHERS), BEAT = 1.15;
const arriving = () => (clockOf(MAP) - .4) / BEAT;
function drawAround() {
  const a = p > MAP ? 1 - smooth(0, .32, p - MAP) : at(MAP); if (a <= 0 || !L.around || !scenes) return; const m = L.map[MAP], t = arriving(), z = lit.v;
  if (!L.small) text('other', m.x + .795 * m.w, m.y + .9 * m.h, { color: SOFT, weight: 600, size: 14.5, a: a * smooth(5, 5.6, t) });
  ARRIVE.forEach((k, i) => { const b = L.around[k], q = a * smooth(i, i + .5, t) * mix(1, dimmed[k].to(t > 5 && picked >= 0 && BEHAVIORS[picked] !== k ? .35 : 1).step(), t > 5 ? 1 : 0); if (q <= .01) return; const x1 = m.x + GATHERS[k][0] * m.w, y1 = m.y + GATHERS[k][1] * m.h, onLeft = b.x < m.x, x0 = onLeft ? b.x + b.w : b.x, y0 = b.y + b.h / 2 + (k === 'rest' && !L.small ? 10 * zoom : 0), [c, e, f] = k === 'rest' ? [.73, .81, .27] : [.5, .5, 1], P = [...Array(33).keys()].map(j => { const u = j / 32, v = 1 - u; return [v ** 3 * x0 + 3 * v * v * u * mix(x0, x1, c) + 3 * v * u * u * mix(x0, x1, e) + u ** 3 * x1, v ** 3 * y0 + 3 * v * v * u * y0 + 3 * v * u * u * mix(y0, y1, f) + u ** 3 * y1]; });   // the line to the resting group passes over the island in between
    if (!L.small) { ctx.save(); ctx.globalAlpha = q; line(P, 'rgba(255,255,255,.92)', 5); line(P, DARK[k], 1.6); dot(x1, y1, 5.4, '#fff', DARK[k], 2); ctx.restore(); } situation(k, b, q); text(L.small ? TINY[k] : NAMES[k], b.x + b.w / 2, b.y + b.h + (L.small ? 11 : 17 * zoom), { align: 'center', color: DARK[k], weight: 600, size: L.small ? 11.5 : 15, a: q }); });
}
function drawPair() {   // the swap's two contexts become two points on the map
  const t = p - SWAP; if (t <= 0 || t >= 1 || !moments) return; const m = L.map[MAP], e = ease(clamp((t - .1) / .8)), P = moments.places.map(([u, v], i) => [mix(L.spots[i][0], m.x + u * m.w, e), mix(L.spots[i][1], m.y + v * m.h, e)]); ctx.save(); ctx.globalAlpha = smooth(0, .08, t) * (1 - smooth(.9, 1, t)); P.forEach(([x, y]) => dot(x, y, mix(4, phone ? 6 : 7.5, e), ORANGE, '#fff', 1.6)); ctx.restore();
}
const grown = () => touched[DISTANCE] ? 5 : clamp((clockOf(DISTANCE) - .4) / 1.15, 0, 5);
function drawDistance() {
  const a = at(DISTANCE); if (a <= 0 || !moments || !results) return; const m = L.map[DISTANCE], v = pin.map(q => q.step()), P = q => [m.x + q[0] * m.w, m.y + q[1] * m.h], [hx, hy] = P(moments.here), G = grown(), size = phone ? 12 : 15; ctx.save(); ctx.globalAlpha = a;
  moments.others.forEach((q, i) => { const k = smooth(i, i + .7, G); if (k <= 0) return; const [x, y] = P(q), dx = x - hx, dy = y - hy, cx = (x + hx) / 2 + moments.bow[i] * dy * .18, cy = (y + hy) / 2 - moments.bow[i] * dx * .18, path = []; for (let j = 0; j <= 24 * k; j++) { const t = j / 24; path.push([(1 - t) ** 2 * hx + 2 * t * (1 - t) * cx + t * t * x, (1 - t) ** 2 * hy + 2 * t * (1 - t) * cy + t * t * y]); } line(path, '#fff', 5); line(path, blend('#8d8793', INK, v[i]), 1.3 + 1.2 * v[i]); });
  dot(hx, hy, phone ? 9 : 11, 'rgba(255,255,255,.95)', INK, 1.8); dot(hx, hy, phone ? 3.4 : 4.4, INK);
  // The two situations: this moment stays, the other one is swapped in.
  if (L.pair) {
    const [A, B] = L.pair, now_ = clamp(Math.ceil(G) - 1, 0, 4), k = moments.doing[touched[DISTANCE] || G >= 5 ? step : now_], shownB = smooth(.1, .6, G), [ox, oy] = P(moments.others[touched[DISTANCE] || G >= 5 ? step : now_]); ctx.save();
    const to = (x0, y0, b, q, c) => { const x1 = b.x - 5, y1 = b.y + b.h / 2, L_ = [...Array(25).keys()].map(j => { const u = j / 24, w = 1 - u, cx = mix(x0, x1, .5); return [w ** 3 * x0 + 3 * w * w * u * cx + 3 * w * u * u * cx + u ** 3 * x1, w ** 3 * y0 + 3 * w * w * u * y0 + 3 * w * u * u * y1 + u ** 3 * y1]; }); ctx.globalAlpha = a * q; line(L_, 'rgba(255,255,255,.92)', 5); line(L_, c, 1.5); };
    to(hx + 12, hy, A, 1, INK); situation('unattended', A); text('this moment', A.x + A.w / 2, A.y - 15 * zoom, { align: 'center', color: INK, weight: 600, size }); if (shownB > 0) { to(ox + 13, oy, B, shownB, DARK[k]); ctx.globalAlpha = a; situation(k, B, shownB); text('context swapped in', B.x + B.w / 2, B.y + B.h + 17 * zoom, { align: 'center', color: ORANGE, weight: 600, size, a: shownB }); } ctx.restore();
  } else text('this moment', hx, hy - 18, { color: INK, weight: 600, align: 'center', halo: true, size: 12 });
  // How much the field changes, for each participant and on average
  const b = L.dose, X = i => b.x + (i + .35) / 4.7 * b.w, Y = q => b.y + b.h * (1 - q), mean = [0, 1, 2, 3, 4].map(average), G_ = clamp(G - .5, 0, 4), chosen = touched[DISTANCE] || G >= 5 ? step : clamp(Math.round(G - .5), 0, 4), done = smooth(3.8, 4.6, G);
  for (const q of [0, .5, 1]) { line([[b.x, Y(q)], [b.x + b.w, Y(q)]], q ? '#f1eef2' : LINE); text(q * 100 + '%', b.x - 10 * zoom, Y(q), { align: 'right', size: phone ? 11.5 : 14, color: INK }); } text(phone ? 'change in the receptive field' : 'how much the receptive field changes', b.x - (phone ? 30 : 42 * zoom), b.y - (phone ? 17 : 32 * zoom), { size, color: INK, weight: 600 });
  if (G > .3) {
    const upto = (arr, color, w, r) => { const Q = []; for (let i = 0; i <= Math.floor(G_); i++) Q.push([X(i), Y(arr[i])]); const f = G_ % 1; if (f && G_ < 4) { const i = Math.floor(G_); Q.push([mix(X(i), X(i + 1), f), mix(Y(arr[i]), Y(arr[i + 1]), f)]); } if (r && Q.length > 1) filled(Q, Y(0), PURPLE, .1); line(Q, color, w); if (r) for (let i = 0; i <= Math.floor(G_); i++) dot(X(i), Y(arr[i]), r + 2.4 * v[i], color, '#fff', 1.6); };
    results.swap.forEach(r => upto(r.mean, rgba(PURPLE, .3), 1.3)); upto(mean, PURPLE, 3, phone ? 3.4 : 5); if (!phone) { text('each participant', X(2.42), Y(.6), { align: 'right', color: '#9560b5', weight: 600, size: 14, a: done, halo: true }); text('average', X(2.44), Y(.338), { color: PURPLE, weight: 640, size: 14, a: done, halo: true }); }
    if (G > .5) text(Math.round(mean[chosen] * 100) + '%', X(chosen) + (phone ? 0 : 13 * zoom), Y(mean[chosen]) + (phone ? -13 : chosen === 4 ? 0 : 17 * zoom), { align: phone ? 'center' : 'left', color: PURPLE, weight: 640, halo: true, size: phone ? 13 : 20 });
  }
  const y0 = b.y + b.h; for (let i = 0; i < 5; i++) { const y = y0 + (phone ? 13 : squat ? 11 : 19 * zoom), c = INK; if (!squat) dot(X(i), y, phone ? 7.5 : 10.5, blend('#ffffff', c, v[i]), blend(SOFT, c, v[i]), 1.4); text(String(i + 1), X(i), y + .5, { align: 'center', color: squat ? INK : blend(c, '#ffffff', v[i]), weight: 640, size: phone ? 10.5 : 13 }); } text(phone ? 'similar' : 'similar contexts', X(0) - (phone ? 0 : 14 * zoom), y0 + (phone ? 28 : squat ? 25 : 41 * zoom), { align: phone ? 'center' : 'left', size: phone ? 11.5 : 14.5, color: INK }); text(phone ? 'very different' : 'very different contexts', X(4) + (phone ? 0 : 24 * zoom), y0 + (phone ? 28 : squat ? 25 : 41 * zoom), { align: phone ? 'center' : 'right', size: phone ? 11.5 : 14.5, color: INK }); ctx.restore();
}

/* ---------- Figure 4: four ways a receptive field changes, where on the map, and in everyone ---------- */
// Four real pairs. In each, one site's receptive field at one kind of moment turns into its field at another, and back.
const HOW = { gain: 'a stronger or weaker response', rate: 'follows slower or faster changes', freq: 'favors lower or higher frequencies', shape: 'a different pattern' };
const VALUE = { gain: u => Math.round(35 * u) + '% weaker', rate: u => '3.2 → ' + mix(3.2, 2, u).toFixed(1) + ' per second', freq: u => (.48 * u).toFixed(1) + ' octave lower', shape: u => Math.round(89 * u) + '% different' };
let fourAt = 0; const turned = [0, 0, 0, 0], turning = i => {   // one field changes after another, then all four go back together
  if (reduced.matches) return 1; if (p !== FOUR) return turned[i] = reading[FOUR] ? turned[i] : 0; const t = fourAt = arrived(FOUR) % 11.6; return turned[i] = ease(clamp((t - .8 - 1.5 * i) / 1.1)) * (1 - ease(clamp((t - 9.2) / 1.1)));
};
function field_(k, f, b, a, color = LINE, key = null) { if (a <= .01) return; ctx.save(); ctx.globalAlpha *= a; ctx.fillStyle = '#fff'; ctx.fillRect(b.x, b.y, b.w, b.h); if (key) settled(key, f, b); else landscape(ctx, f, b); ctx.strokeStyle = color; ctx.lineWidth = 1.4; ctx.strokeRect(b.x, b.y, b.w, b.h); ctx.restore(); }
function drawFour() {
  const t = p - FOUR; if (!fields || !fig4 || t <= -.64 || t >= 1) return; const a = at(FOUR); ctx.save();
  L.four.forEach((c, i) => {
    const k = ASPECTS[i], show = t < 0 ? smooth(-.64 + .08 * i, -.34 + .08 * i, t) : a, u = turning(i), [F, G] = fields.pair[k]; field_(k, between(F, G, u), c.F, show, blend(TONE[k], '#ffffff', .45), u === 0 ? k + 'A' : u === 1 ? k + 'B' : null); if (show <= 0) return; ctx.globalAlpha = show; const mid = c.F.x + c.F.w / 2;
    if (L.small) { text(TITLE[k], c.x, c.y, { color: TONE[k], weight: 640, size: 15 }); text(HOW[k], c.x, c.y + 19, { size: 12.5, color: INK }); text(VALUE[k](u), c.x, c.y + 40, { size: 13, color: k === 'shape' ? TONE[k] : INK, weight: 600, a: smooth(0, .3, u) }); }
    else { if (t <= 0 || squat) text(TITLE[k], mid, c.y, { color: TONE[k], weight: 640, size: 21, align: 'center' }); if (!squat) text(HOW[k], mid, c.y + 29 * zoom, { size: 15.5, color: INK, align: 'center' }); text(VALUE[k](u), mid, c.F.y + c.F.h + (squat ? 14 : 79 * zoom), { align: 'center', color: k === 'shape' ? TONE[k] : INK, weight: 640, size: 19, a: smooth(0, .3, u) }); if (!squat) { const y = c.F.y + c.F.h + 46 * zoom, w = 46 * zoom, q = smooth(.1, .7, u), d = 17 * zoom; ctx.save(); sign(k, 1, mid - d - w, y, k === 'shape' ? INK : TONE[k]); ctx.globalAlpha *= q; wire([[mid - d * .55, y], [mid + d * .55, y]], { color: INK, width: 1.3 }); sign(k, 0, mid + d, y, k === 'shape' ? TONE[k] : INK); ctx.restore(); } if (!i && !squat) { const o = { size: 14, color: INK }; ends_(c.F, INK); text('earlier', c.F.x, c.F.y + c.F.h + 14 * zoom, o); text('now', c.F.x + c.F.w, c.F.y + c.F.h + 14 * zoom, { ...o, align: 'right' }); } } ctx.globalAlpha = 1; });
  if (t > 0 && !L.small && !squat) L.four.forEach((c, i) => { const e = smooth(.04 + .03 * i, .86 + .03 * i, t), q = L.tabAt[i]; text(TITLE[ASPECTS[i]], mix(c.F.x + c.F.w / 2, q[0], e), mix(c.y, q[1], e), { color: blend(TONE[ASPECTS[i]], i ? SOFT : TONE.gain, smooth(.5, 1, e)), weight: mix(640, i ? 420 : 600, e), size: mix(21, 15, e), align: 'center', a: 1 - smooth(.95, 1, t) }); });
  ctx.restore();
}
// Groups that sit in one place keep the ring that their picture pointed to. Being spoken to and idling are spread out, so their names stand in the middle of their seconds, without a ring.
const BESIDE = { rest: [0, -.052, 'center'], phone: [.026, 0, 'left'], task: [0, .05, 'center'] }, AMID = { spoken: [.6, .61], unattended: [.8, .33] };
function landmarks(m, a, tiled_ = false) {
  if (a <= .01) return; for (const k of WHO) { const [u, v] = AMID[k] || GATHERS[k], [dx, dy, align] = BESIDE[k] || [0, 0, 'center'], x = m.x + u * m.w, y = m.y + v * m.h; ctx.save(); ctx.globalAlpha *= a * (p > PEOPLE ? 1 : mix(.2, 1, (dimmed[k].v - .42) / .58)); if (tiled_) { const [X, Y] = ON_TILES[k]; text(phone ? TINY[k] : SHORT[k], m.x + X * m.w, m.y + Y * m.h, { color: blend(DARK[k], INK, .45), weight: 660, halo: true, align: 'center', size: phone ? 11 : 15 }); ctx.restore(); continue; } if (BESIDE[k]) { dot(x, y, phone ? 5 : 7, 'rgba(255,255,255,.9)'); dot(x, y, phone ? 3 : 4.6, '#fff', DARK[k], 2); } text(phone ? TINY[k] : SHORT[k], x + dx * m.w, y + dy * m.h, { color: DARK[k], weight: 640, halo: true, align, size: phone ? 11 : 15 }); ctx.restore(); }
}
// The five situations in order, from lower to higher than when the participant is idle (Fig. 4D). They re-sort from one aspect to the next.
const ENDS = { gain: ['weaker', 'stronger'], rate: ['slower', 'faster'], freq: ['lower', 'higher'], shape: ['usual pattern', 'unusual pattern'] };
const WHO = ['spoken', 'task', 'unattended', 'phone', 'rest'], shiftOf = (k, w) => w === 'unattended' ? [0, 0, 0] : fig4.shift[k][w], rankOf = (k, w) => WHO.filter(q => shiftOf(k, q)[0] > shiftOf(k, w)[0]).length;
function drawOrder(ki, kj, u, a) {
  const o = L.order; if (!o || a <= .01) return; const X = v => o.cx + v / 1.12 * o.half, Y = r => o.y + (r + .5) * o.pitch; ctx.save(); ctx.globalAlpha *= a;
  const out = p < GAIN ? ease(smooth(.72, 1, p - FOUR)) : 1, list = WHO.map(w => { const A = shiftOf(ki, w), B = shiftOf(kj, w), v = [0, 1, 2].map(n => mix(A[n], B[n], u) * out); return { w, v, y: mix(Y(rankOf(ki, w)), Y(rankOf(kj, w)), u), moves: rankOf(ki, w) !== rankOf(kj, w), sure: w === 'unattended' || v[1] > 0 || v[2] < 0, dim: dimmed[w].to(over_ && over_ !== w ? .42 : 1).step() }; }), base = ctx.globalAlpha;
  for (let r = 0; r < 5; r++) line([[o.x0, Y(r)], [o.x0 + o.cw, Y(r)]], '#efecf0'); line([[X(0), o.bar + 5 * zoom], [X(0), o.y + 5 * o.pitch - 4 * zoom]], blend('#ffffff', DARK.unattended, .7), 1.5);      // idle is what the others are compared with
  for (const q of list) {
    ctx.globalAlpha = base * q.dim; if (q.w !== 'unattended') line([[X(q.v[1]), q.y], [X(q.v[2]), q.y]], rgba(DARK[q.w], q.sure ? .42 : .24), squat || phone ? 7 : 13 * zoom); dot(X(q.v[0]), q.y, squat || phone ? 5 : 8, DARK[q.w], '#fff', 2);
    situation(q.w, box(o.x, q.y - o.th / 2, o.tw, o.th), 1, { rim: 1.8 + (over_ === q.w ? 1.2 * glow.v : 0) }); (squat || phone ? [SHORT[q.w]] : NAMES[q.w].split(', ')).forEach((s, i, all) => text(i < all.length - 1 ? s + ',' : s, o.name, q.y + (i - (all.length - 1) / 2) * 20 * zoom, { color: DARK[q.w], weight: 640, size: phone ? 12.5 : 16.5, a: q.moves ? 1 - smooth(.04, .3, Math.min(u, 1 - u)) : 1 }));
  } ctx.restore();
}
// A small sign at each end of a scale: a low or a tall response, a slow or a fast wave, a low or a high tone.
function sign(k, high, x, y, color) {
  const w = 46 * zoom, h = 12 * zoom, P = [...Array(61).keys()].map(i => i / 60);
  if (k === 'gain') line(P.map(t => [x + t * w, y + h * .8 - Math.exp(-(((t - .5) / .15) ** 2)) * h * (high ? 1.9 : .75)]), color, 2.2);
  if (k === 'rate') line(P.map(t => [x + t * w, y - Math.sin(t * 2 * Math.PI * (high ? 5 : 1.25)) * h * .75]), color, 2.2);
  if (k === 'freq') for (const q of [-1, 0, 1]) { const on = q === (high ? -1 : 1); line([[x + (on ? 0 : 6 * zoom), y + q * h * .8], [x + w - (on ? 0 : 6 * zoom), y + q * h * .8]], on ? color : LINE, on ? 3 : 1.4); }
  if (k === 'shape') [[.1, .5, 1, .25, 0], [.6, 0, .3, 1, .4]][high ? 0 : 1].forEach((v, n) => [-1, 1].forEach(r => { const q = r < 0 ? v : 1 - v; dot(x + (n + .5) / 5 * w, y + r * h * .55, (1.4 + 3.4 * q) * zoom / (1 + (zoom - 1) * .7), color); }));
}
function drawAspects() {
  if (!fig4 || !fields || p <= FOUR + .45 || p >= SHAPE + .5) return; const m = L.map[GAIN], g = p < GAIN ? smooth(.5, .92, p - FOUR) : p > SHAPE ? 1 - smooth(0, .3, p - SHAPE) : 1, i = clamp(Math.floor(p) - GAIN, 0, 3), j = Math.min(3, i + 1), t = p < GAIN ? 0 : clamp(p - GAIN - i), u = smooth(.12, .88, t), near = u < .5 ? i : j, ki = ASPECTS[i], kj = ASPECTS[j], last = i === 2 ? smooth(.5, .92, t) : i === 3 ? 1 : 0, rows = i === 2 ? 1 - smooth(.05, .5, t) : i === 3 ? 0 : 1; ctx.save(); ctx.globalAlpha = g; landmarks(m, rows);
  // One scale for the map and for the rows beside it. The receptive field at each end shows what the scale means.
  const down = i === 2 ? u : i === 3 ? 1 : 0, s = L.legendLow && down > .5 ? L.legendLow : L.legend, there = down > .5 ? smooth(.62, .95, down) : 1 - smooth(.05, .4, down), c = blend(TONE[ki], TONE[kj], u), q = ctx.createLinearGradient(s.x, 0, s.x + s.w, 0), k = ASPECTS[near], ends = ENDS[k], sway = (1 - smooth(.28, .5, Math.min(u, 1 - u))) * there; ctx.save(); ctx.globalAlpha *= there; q.addColorStop(0, '#33313b'); q.addColorStop(.5, '#dcd6e1'); q.addColorStop(1, c); ctx.fillStyle = q; ctx.beginPath(); ctx.roundRect(s.x, s.y, s.w, s.h, s.h / 2); ctx.fill(); ctx.restore();
  { const under = k === 'shape', tight = L.small || squat, y = under ? s.y + s.h + (tight ? 11 : 21 * zoom) : s.y - (tight ? 11 : 20 * zoom), size = tight ? 12 : 16.5, w = under || tight ? 0 : 58 * zoom; text(tight ? ends[0].split(' ')[0] : ends[0], s.x + w, y, { size, color: INK, weight: 600, a: sway }); text(tight ? ends[1].split(' ')[0] : ends[1], s.x + s.w - w, y, { size, align: 'right', color: TONE[k], weight: 640, a: sway }); if (w) { ctx.save(); ctx.globalAlpha *= sway * rows; sign(k, 0, s.x + 2, y, INK); sign(k, 1, s.x + s.w - 48 * zoom, y, TONE[k]); ctx.restore(); } }
  if (L.order) drawOrder(i === 3 ? 'freq' : ki, i >= 2 ? 'freq' : kj, i >= 2 ? 0 : u, rows);
  if (last) { ctx.globalAlpha = g * last; drawUnusual(m); } ctx.restore();
}
// One site's usual pattern, and its pattern at the moments inside the ring. It differs there by 66 percent with context, and by 11 percent in the sound-only model.
const RING = [.22, .165];
function drawUnusual(m) {
  const A = L.A, B = L.B, c = TONE.shape, ring = (x, y, r) => { dot(x, y, r + 2.4, 'rgba(255,255,255,.92)'); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.strokeStyle = c; ctx.lineWidth = phone ? 2 : 3 * zoom; ctx.stroke(); }, o = { color: INK, weight: 600, size: phone ? 12.5 : 17, align: 'center' };
  { const x = m.x + RING[0] * m.w, y = m.y + RING[1] * m.h, r = phone ? 8 : 15 * zoom; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = phone ? 5 : 8 * zoom; ctx.stroke(); ctx.strokeStyle = c; ctx.lineWidth = phone ? 2 : 3 * zoom; ctx.stroke(); }
  field_('', fields.usual, A, 1, LINE, 'usual'); const turn = ease(clamp((clockOf(SHAPE) - .5) / 1.8)); field_('', between(fields.usual, fields.unusual, turn), B, 1, blend(c, '#ffffff', .35), turn === 1 ? 'unusual' : null); const up = phone ? 9 : 20 * zoom, w = phone ? 0 : 13 * zoom; text(phone ? 'usual pattern' : 'one site’s usual pattern', A.x + A.w / 2, A.y - up, o); text(phone ? 'in the ring' : 'its pattern here', B.x + B.w / 2 + w, B.y - up, { ...o, color: c }); if (!phone) { ctx.save(); ctx.font = `600 ${17 * zoom}px Sans`; const q = ctx.measureText('its pattern here').width / 2; ctx.restore(); ring(B.x + B.w / 2 - q - 4 * zoom, B.y - up - 1, 7 * zoom); }
  if (!L.small && !squat) { const y = A.y + A.h / 2, x0 = A.x + A.w + 14 * zoom, x1 = B.x - 14 * zoom; wire([[x0, y], [x1, y]], { color: blend(c, '#ffffff', .3), width: 1.4 }); const q = { size: 14, color: INK }; ends_(A, INK); text('earlier', A.x, A.y + A.h + 14 * zoom, q); text('now', A.x + A.w, A.y + A.h + 14 * zoom, { ...q, align: 'right' }); }
}
// Each map is drawn like the map of the day, one dot for each place. Places where split halves disagreed are pale.
const portraits = new Map();
function portrait(i, w, layer = -1) {   // all of a map, or one layer of it: every place in gray (0), or the places of one color
  const size = Math.round(w * dpr), id = [i, size, layer].join('|'); let c = portraits.get(id); if (c) return c; c = Object.assign(document.createElement('canvas'), { width: size, height: size }); const g = c.getContext('2d'), u = size / 100, wob = n => ((Math.sin(n * 12.9898) * 43758.5453) % 1 + 1) % 1 - .5; const bins = [[], [], [], [], [], []];
  for (let n = 0; n < 1e4; n++) { const at = i * 1e4 + n, k = at & 1 ? people[at >> 1] >> 4 : people[at >> 1] & 15; if (k) bins[k].push(n); }
  for (const k of layer > 0 ? [layer] : [5, 1, 2, 3, 4]) { const gray = k === 5 || layer === 0; g.fillStyle = gray ? '#d9d5dc' : blend(TONE[ASPECTS[k - 1]], '#ffffff', .05); g.beginPath(); const r = u * (gray ? .34 : .45); for (const n of bins[k]) { const x = (n % 100 + .5 + wob(n + 1) * .46) * u, y = ((n / 100 | 0) + .5 + wob(n + 7777) * .46) * u; g.moveTo(x + r, y); g.arc(x, y, r, 0, 7); } g.fill(); }
  if (portraits.size > 70) portraits.clear(); portraits.set(id, c); return c;
}
function drawPeople() {
  const a = p < PEOPLE ? smooth(-.4, -.05, p - PEOPLE) : at(PEOPLE); if (a <= 0 || !people) return; ctx.save(); L.slots.forEach((s, i) => { ctx.globalAlpha = a; text((phone || squat ? '' : 'participant ') + (i + 1), s.x + s.w / 2, s.y - (phone ? 7 : 9 * zoom), { align: 'center', weight: 600, color: INK, size: phone ? 12 : 15 }); ctx.globalAlpha = p > PEOPLE && i === 1 ? 1 - smooth(0, .07, p - PEOPLE) : p < PEOPLE ? (i === 1 ? smooth(-.2, -.09, p - PEOPLE) : smooth(-.34 + .03 * i, -.1 + .02 * i, p - PEOPLE)) : a; if (i === 1 || reduced.matches) return ctx.drawImage(portrait(i, s.w), s.x, s.y, s.w, s.h);
    const base = ctx.globalAlpha, t = clockOf(PEOPLE) || -1; for (let k = 0; k < 5; k++) { ctx.globalAlpha = base * (k ? smooth(.5 + .75 * (k - 1), 1.1 + .75 * (k - 1), t) : 1); if (ctx.globalAlpha > .01) ctx.drawImage(portrait(i, s.w, k), s.x, s.y, s.w, s.h); } }); ctx.globalAlpha = a;
  ctx.restore();
}
// The middle of the sites around each speed, for the line through the plot
let trend = null; function middle() { if (trend) return trend; const S = [...sites.rate.keys()].filter(i => sites.rate[i] != null).sort((a, b) => sites.rate[a] - sites.rate[b]), W_ = 45, out = []; for (let i = -14; i + W_ <= S.length + 14; i += 3) { const w = S.slice(Math.max(0, i), i + W_), m = f => { const v = w.map(q => f[q]).sort((a, b) => a - b); return v[v.length >> 1]; }; out.push([m(sites.rate), m(sites.change)]); } return trend = out.filter((_, i) => i % 3 === 0).map((q, i, A) => { const n = A.slice(Math.max(0, i - 2), i + 3); return [q[0], n.reduce((u, v) => u + v[1], 0) / n.length]; }); }
function drawFlexible() {
  const a = p < FLEXIBLE ? smooth(.62, .98, p - FLEXIBLE + 1) : at(FLEXIBLE); if (a <= 0 || !sites) return; const b = L.scatter, size = phone ? 12 : 15.5; ctx.save(); ctx.globalAlpha = a; for (const v of [0, .5, 1]) { const y = b.y + b.h * (1 - v / 1.25); ctx.globalCompositeOperation = 'destination-over'; line([[b.x, y], [b.x + b.w, y]], v ? '#f1eef2' : LINE); ctx.globalCompositeOperation = 'source-over'; text(v * 100 + '%', b.x - 11 * zoom, y, { align: 'right', size: phone ? 11.5 : 14, color: INK });}
  if (!phone && !squat) { const w = 150 * zoom, x = b.x + b.w - w - 62 * zoom, y = b.y - 12 * zoom, q = ctx.createLinearGradient(x, 0, x + w, 0); for (let i = 0; i <= 10; i++) q.addColorStop(i / 10, shade(i / 10)); ctx.fillStyle = q; ctx.beginPath(); ctx.roundRect(x, y - 3 * zoom, w, 6 * zoom, 3 * zoom); ctx.fill(); text('sound', x - 9 * zoom, y, { align: 'right', color: BLUE, weight: 640, size: 15 }); text('context', x + w + 9 * zoom, y, { color: ORANGE, weight: 640, size: 15 }); }
  text(phone ? 'change with context' : 'how much a site’s receptive field changes with context', b.x - (phone ? 30 : 48 * zoom), b.y - (phone ? 8 : 12 * zoom), { size, color: INK, weight: 600 });
  if (!phone) for (const v of [1, 2, 4]) { const x = b.x + Math.log(v / .6) / Math.log(6.2 / .6) * b.w; line([[x, b.y + b.h], [x, b.y + b.h + 6]], WIRE, 1.2); text(String(v), x, b.y + b.h + 18 * zoom, { align: 'center', size: 14, color: INK }); }
  const y = b.y + b.h + (phone ? 17 : 47 * zoom), w = phone ? 40 : 92 * zoom, wave = (x, c) => line([...Array(91).keys()].map(i => [x + i / 90 * w, y - Math.sin(i / 90 * c * 2 * Math.PI) * (phone ? 5 : 9 * zoom)]), PURPLE, phone ? 1.6 : 2.2); wave(b.x + 4, 1); text(phone ? 'slow' : 'follows slow changes in sound', b.x + w + 18 * zoom, y, { color: INK, size, weight: 520 }); wave(b.x + b.w - w, 7); if (!phone && !squat) text('changes per second', b.x + b.w * .52, y, { align: 'center', color: INK, size, weight: 520 }); text(phone ? 'fast' : 'follows fast changes', b.x + b.w - w - 16 * zoom, y, { align: 'right', color: INK, size, weight: 520 });
  const g = smooth(.3, 1.9, clockOf(FLEXIBLE)), M = middle(), X = r => b.x + Math.log(r / .6) / Math.log(6.2 / .6) * b.w, Y = v => b.y + b.h * (1 - v / 1.25); if (g > 0) { ctx.save(); ctx.beginPath(); ctx.rect(b.x, b.y - 10, b.w * g, b.h + 20); ctx.clip(); const P = M.map(q => [X(q[0]), Y(q[1])]); ctx.beginPath(); ctx.moveTo(...P[0]); for (let i = 1; i < P.length - 1; i++) ctx.quadraticCurveTo(P[i][0], P[i][1], (P[i][0] + P[i + 1][0]) / 2, (P[i][1] + P[i + 1][1]) / 2); ctx.lineTo(...P.at(-1)); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; for (const [c, q] of [['rgba(255,255,255,.8)', 7], [PURPLE, 4]]) { ctx.strokeStyle = c; ctx.lineWidth = q * zoom; ctx.stroke(); } ctx.restore(); } ctx.restore();
}

/* ---------- The reader's own context and sound ---------- */
const ON_TILES = { unattended: [.8, .345], spoken: [.6, .855], task: [.15, .845], phone: [.485, .5], rest: [.515, .245] };
const LATER = '#8b8791', follow = (a, b, k) => { if (!a || a.length !== b.length) return Float32Array.from(b); let far = 0; for (let i = 0; i < a.length; i++) { const d = b[i] - a[i]; a[i] += d * k; if (Math.abs(d) > far) far = Math.abs(d); } if (far > .004 && k < 1) moving = true; return a; };
const patch = (m, k, color, w) => { const [u, v] = trial.corner(k), s = m.w / trial.data.n, q = s + (L.small || squat ? 3 : 5 * zoom), x = m.x + u * m.w + s / 2 - q / 2, y = m.y + v * m.h + s / 2 - q / 2; ctx.lineJoin = 'miter'; ctx.strokeStyle = '#fff'; ctx.lineWidth = w + 3; ctx.strokeRect(x, y, q, q); ctx.strokeStyle = color; ctx.lineWidth = w; ctx.strokeRect(x, y, q, q); return [x + q / 2, y + q / 2]; };
let pictured = { key: '' }; function soundPicture() {   // the sound above the response, on the same clock
  const own = tried.sound === 'mic' ? trial.own : null, n = own ? own.pictures.length : 0, key = tried.sound + (own ? n - n % 3 : ''); if (pictured.key === key) return pictured; const src = own ? { frames: Math.max(8, n - n % 3), fps: 30, get: (f, b) => own.pictures[f]?.[b] || 0 } : listener.picture(tried.sound); if (!src) return null;
  const N = src.frames, raw = new Float32Array(N * 25), w = own ? [.03, .1, .22, .3, .22, .1, .03] : [0, .06, .24, .4, .24, .06, 0], across_ = [.07, .24, .38, .24, .07]; for (let f = 0; f < N; f++) for (let b = 0; b < 25; b++) { let v = 0; for (let d = -3; d <= 3; d++) { const q = clamp(f + d, 0, N - 1); for (let e = -2; e <= 2; e++) v += w[d + 3] * across_[e + 2] * src.get(q, clamp(b + e, 0, 24)); } raw[f * 25 + b] = v; }
  return pictured = { key, seconds: N / src.fps, map: resample(raw, N, 25, Math.min(260, N * (own ? 1 : 2)), 46) };
}
const SPAN_ = 5.5;   // seconds across the two pictures
// The map as squares. Each takes the color of what the participant did most in it, and is grayer where that was a smaller part of the time.
let tiles_ = null; function tiles(m) {
  const D = trial.data, size = Math.round(m.w * dpr), id = size + '|' + D.cells.length; if (tiles_?.id === id) return tiles_.c; const c = Object.assign(document.createElement('canvas'), { width: size, height: size }), g = c.getContext('2d'), q = size / D.n, gap = Math.max(1, .09 * q), count = D.cells.map(() => [0, 0, 0, 0, 0, 0]);
  for (let i = 0; i < day.x.length; i++) { const k = D.where[Math.min(D.n - 1, Math.floor(day.y[i] * D.n)) * D.n + Math.min(D.n - 1, Math.floor(day.x[i] * D.n))]; if (k >= 0) count[k][day.label[i]]++; }
  const g_ = []; D.cells.forEach((cell_, k) => { const all = count[k].reduce((a, b) => a + b, 0), five = count[k].slice(0, 5), b = five.indexOf(Math.max(...five)), share = five[b] / all; g.fillStyle = blend('#dcd8df', HUE[BEHAVIORS[b]], smooth(-.12, .42, share)); g_[k] = g.fillStyle; g.beginPath(); g.roundRect((cell_ % D.n) * q + gap / 2, Math.floor(cell_ / D.n) * q + gap / 2, q - gap, q - gap, q * .16); g.fill(); }); tiles_ = { id, c, colors: D.cells.map((_, k) => g_[k]) }; return c;
}
const tiled = () => p < TRY ? 0 : p > TRY ? 1 : reduced.matches ? 1 : smooth(.1, .9, clockOf(TRY));   // the dots gather into squares
function drawTry() {
  const a = p < TRY ? smooth(.55, .95, p - PEOPLE) : 1 - smooth(.02, .22, p - TRY); if (a <= 0 || !trial.data || !net) return; const m = L.map[TRY], { strip: S, curve: R } = L.try, B = L.brain[TRY], k = square(), D = trial.data, X = t => S.x + t / SPAN_ * S.w, z = zoom, size = L.small ? 11 : 14, dt = Math.min(.1, (now - last) / 1000), quick = reduced.matches ? 1 : 1 - Math.exp(-dt * 9);
  ctx.save(); ctx.globalAlpha = a * tiled(); if (ctx.globalAlpha > .01 && day) ctx.drawImage(tiles(m), m.x, m.y, m.w, m.h); ctx.globalAlpha = a; landmarks(m, 1, tiled() > .5); const ghost = tried.over >= 0 && tried.over !== tried.k ? tried.k : tried.old; if (ghost >= 0 && ghost !== k) patch(m, ghost, LATER, 1.8); if (k >= 0) patch(m, k, PURPLE, 2.6); text('context', m.x, m.y - (L.small ? 8 : 13 * z), { color: ORANGE, weight: 600, size: L.small ? 12 : 15.5 });
  // the sound
  const P = soundPicture(); text(CALLED[tried.sound], S.x, S.y - (L.small ? 8 : 13 * z), { color: BLUE, weight: 600, size: L.small ? 12 : 15.5 }); line([[S.x, S.y + S.h], [S.x + S.w, S.y + S.h]], '#cfdee9', 1.2); if (P) { ctx.save(); ctx.beginPath(); ctx.rect(S.x, S.y, S.w, S.h); ctx.clip(); ctx.drawImage(stamp('try ' + P.key, P.map, P.seconds / SPAN_ * S.w, S.h, { up: BLUE, down: null, levels: SOUND, lines: .6 }), S.x, S.y, P.seconds / SPAN_ * S.w, S.h); ctx.restore(); }
  // the response to it at the ringed site, here and in the square before
  const here = trial.response(tried.sound, k), then = ghost >= 0 && ghost !== k ? trial.response(tried.sound, ghost) : null, y = R.y + R.h, Y = v => y - clamp(v / 1.45) * R.h; if (here) { tried.now = follow(tried.now, here.v, tried.sound === 'mic' && trial.mic ? 1 : quick); tried.fps = here.fps; tried.frames = here.frames; } if (then) tried.before = follow(tried.before, then.v, quick); tried.seen = soft(tried.seen, then ? 1 : 0, 6); tried.sure = soft(tried.sure, tried.sound === 'mic' && trial.waiting(k) ? .3 : 1, 9);
  const read = (v, t, j) => { const f = clamp(t * tried.fps, 0, tried.frames - 1), i = Math.floor(f), n = Math.min(tried.frames - 1, i + 1); return mix(v[i * 45 + j], v[n * 45 + j], f - i); }, trace_ = (v, end) => { const Q = []; for (let i = 0; i <= 150; i++) { const t = i / 150 * SPAN_; if (t > end) break; Q.push([X(t), Y(read(v, t, tried.site))]); } return Q; };
  text('predicted response', R.x, R.y - (L.small ? 7 : 13 * z), { color: PURPLE, weight: 600, size: L.small ? 12 : 15.5 }); line([[R.x, y], [R.x + R.w, y]], '#e2dbe7', 1.2);
  if (tried.now) {
    const end = tried.playing || trial.mic ? tried.t : Math.min(SPAN_, tried.frames / tried.fps); if (tried.before && tried.seen > .01 && tried.before.length === tried.now.length) { ctx.save(); ctx.globalAlpha *= tried.seen; line(trace_(tried.before, tried.frames / tried.fps), LATER, L.small ? 1.5 : 2); ctx.restore(); } const Q = trace_(tried.now, end); ctx.globalAlpha = a * tried.sure; if (Q.length > 1) { filled(Q, y, PURPLE, .15); line(Q, PURPLE, L.small ? 1.8 : 2.8); } ctx.globalAlpha = a;
    const x = X(tried.t), word = L.small ? 104 : 138 * z; for (const [y0, y1] of x < R.x + word ? [[S.y, S.y + S.h + 3], [R.y, y + 4]] : [[S.y, y + 4]]) { line([[x, y0], [x, y1]], 'rgba(255,255,255,.85)', 4); line([[x, y0], [x, y1]], INK, 1.3); }
    const badge = (v, k_, color, alpha) => { const q = L.small ? 7 : 11 * z, Yv = Y(v); ctx.save(); ctx.globalAlpha *= alpha; ctx.lineJoin = 'miter'; ctx.fillStyle = tiles_?.colors[k_] || '#fff'; ctx.strokeStyle = '#fff'; ctx.lineWidth = L.small ? 4 : 5.5; ctx.strokeRect(x - q / 2, Yv - q / 2, q, q); ctx.fillRect(x - q / 2, Yv - q / 2, q, q); ctx.strokeStyle = color; ctx.lineWidth = L.small ? 1.5 : 2.2; ctx.strokeRect(x - q / 2, Yv - q / 2, q, q); ctx.restore(); };   // the square a curve belongs to
    if (tried.before && tried.seen > .01 && tried.before.length === tried.now.length && ghost >= 0) badge(read(tried.before, tried.t, tried.site), ghost, LATER, tried.seen); badge(read(tried.now, tried.t, tried.site), k, PURPLE, tried.sure);
    if (!tried.playing && !trial.mic && !tried.chosen && touched[TRY] && !L.small) { const r = 9.5 * z, yy = S.y + S.h; dot(x, yy, r / (1 + (z - 1) * .7), '#fff', INK, 1.4); for (const d of [-1, 1]) line([[x + d * r * .22, yy - r * .32], [x + d * r * .56, yy], [x + d * r * .22, yy + r * .32]], INK, 1.5); }
  }
  ctx.restore();
}
// The 45 sites in the chosen square, at the moment under the line. The ringed one is joined to its curve.
function drawTrySites() {
  const a = p < TRY ? smooth(.6, .98, p - PEOPLE) : 1 - smooth(.06, .34, p - TRY); if (a <= 0 || !tried.now || !net || p > TRY + .4 || p < PEOPLE + .5) return; const B = p > TRY ? glide(L.brain[TRY], L.brain.pass, onward()) : L.brain[TRY], u = B.w / 330, f = clamp(tried.t * tried.fps, 0, tried.frames - 1), i = Math.floor(f), n = Math.min(tried.frames - 1, i + 1), R = L.try.curve, z = zoom; ctx.save(); let own = null; const rings = [];
  net.meta.sites.forEach((q, j) => { const v = clamp(mix(tried.now[i * 45 + j], tried.now[n * 45 + j], f - i) / TOP), [x, y] = siteXY(B, q), r = (2.2 + 6 * v) * u, c = blend(blend('#ffffff', PURPLE, .4), PURPLE, v); if (j === tried.site) { own = [x, y, r, c]; return; } ctx.globalAlpha = a * mix(.35, 1, (tried.sure - .3) / .7); for (const [d, e] of [[r + 1, '#fff'], [r, c]]) { ctx.beginPath(); ctx.arc(x, y, d, 0, 7); ctx.fillStyle = e; ctx.fill(); } rings.push([x, y, r, j]); });
  if (tried.before && tried.seen > .01 && tried.before.length === tried.now.length) for (const [x, y, r, j] of rings) { const w = clamp(mix(tried.before[i * 45 + j], tried.before[n * 45 + j], f - i) / TOP), q = (2.2 + 6 * w) * u; if (Math.abs(q - r) < 1.15 * u) continue; ctx.globalAlpha = a * tried.seen * smooth(1.15 * u, 1.8 * u, Math.abs(q - r)); ctx.beginPath(); ctx.arc(x, y, q, 0, 7); ctx.strokeStyle = q > r ? LATER : '#fff'; ctx.lineWidth = L.small ? 1 : 1.5 * z; ctx.stroke(); }
  const [x, y, r, c] = own; ctx.globalAlpha = a * at(TRY); if (!L.small) { const X = R.x + R.w + 9 * z, Y = R.y + R.h, d = Math.min(24 * z, Math.abs(Y - y) * .4), P = []; for (let i = 0; i <= 40; i++) { const q = i / 40, w = 1 - q, m = (y + Y - d) / 2; P.push([(w ** 3 + 3 * w * w * q) * x + (3 * w * q * q + q ** 3) * (X + d), w ** 3 * y + (3 * w * w * q + 3 * w * q * q) * m + q ** 3 * (Y - d)]); } for (let i = 1; i <= 8; i++) { const q = i / 8 * Math.PI / 2; P.push([X + d * Math.cos(q), Y - d + d * Math.sin(q)]); } line(P, 'rgba(255,255,255,.9)', 4); line(P, INK, 1.3); dot(X + 2, Y, 3.2, INK, '#fff', 1); }
  const ring = L.small ? 1.3 : 2; for (const [d, e] of [[r + 2 * ring + 1.2, '#fff'], [r + 2 * ring, INK], [r + ring, '#fff'], [r, c]]) { ctx.beginPath(); ctx.arc(x, y, d, 0, 7); ctx.fillStyle = e; ctx.fill(); } ctx.restore();
}

/* ---------- Text and controls that live in the page ---------- */
// What a figure shows is said once it has been shown: the panel, its closing line, and the seconds before that line appears.
const SECONDS = { [TRY]: 7.4, [RECORD]: .15, [NETWORK]: 1.8, [BETTER]: .2, [WHERE]: 2.6, [FIELD]: 2.6, [SWAP]: 5.6, [MAP]: 5.4, [DISTANCE]: 6.4, [FOUR]: 5.4, [FLEXIBLE]: 1.6 };
const steps = [...panels[DAY].querySelectorAll('.step')], LATE = Object.entries(SECONDS).map(([i, t]) => [+i, panels[i].querySelector('.late'), t]).filter(q => q[1]), counter = $('count');
let placed = ''; const besideNet = () => p > NETWORK ? 1 - smooth(.02, .2, p - NETWORK) : at(NETWORK);   // what stands under the network is gone before the network moves down
const put = (el, on, a, top) => { el.style.opacity = a; el.style.visibility = a > .01 ? 'visible' : 'hidden'; el.inert = !on; if (top != null) el.style.top = top + 'px'; };
function placeControls() {
  panels.forEach((s, i) => { s.style.opacity = i >= GAIN && i <= SHAPE ? aspectText(i) : at(i); const off = i !== active; if (s.inert !== off) { s.inert = off; s.setAttribute('aria-hidden', String(off)); } }); steps.forEach((e, i) => { e.style.opacity = smooth(i, i + .4, story()); });
  for (const [i, el, t0] of LATE) el.style.opacity = Math.max(smooth(t0, t0 + 1, clockOf(i)), i === RECORD || p < i ? 0 : p === i ? smooth(.4, .75, held) : 1);   // once shown by scrolling on, it stays
  if (sites && Math.abs(p - BETTER) < .6) { const n = String(improved(growth())); if (counter.textContent !== n) counter.textContent = n; }
  const km = L.around ? at(MAP) : 0; put($('keys'), active === MAP && km > 0, km); if (km > 0) keys.forEach((k, i) => { const b = L.around[BEHAVIORS[i]]; Object.assign(k.style, { left: b.x + 'px', top: b.y + 'px', width: b.w + 'px', height: b.h + 24 * zoom + 'px' }); }); put($('say'), active === FIELD, at(FIELD), L.say); { const a = besideNet() * smooth(.5, 1.3, clockOf(NETWORK)), box_ = $('sounds'), P = $('private'); put(box_, active === NETWORK, a, L.net.row); if (a > 0) { for (const b of sounds) { if (listener.on?.name !== b.dataset.sound) continue; b.style.setProperty('--p', (100 * listener.progress).toFixed(1)); b.style.setProperty('--swell', (2 + 15 * Math.min(1, listener.level * 1.6)).toFixed(1)); } const key = [L.net.x, L.net.row, W, zoom, P.hidden, active].join(); if (key !== placed && active !== TRY) { placed = key; const wide = box_.offsetWidth, x = L.small ? (W - wide) / 2 : L.net.x - (squat ? 0 : 9.5 * zoom); box_.style.left = x + 'px'; if (!P.hidden) { P.style.left = (L.small ? (W - P.offsetWidth) / 2 : x + wide + 12 * zoom) + 'px'; P.style.top = L.net.row + (L.small ? box_.offsetHeight + 5 : squat ? 5 : 14 * zoom) + 'px'; } } } }
  const g = p < GAIN ? (L.small || squat ? at(GAIN) : smooth(FOUR + .93, GAIN, p)) : p > SHAPE ? at(SHAPE) : 1; put($('tabs'), active >= GAIN && active <= SHAPE, g, L.tabs); tabs.forEach((b, i) => active === GAIN + i ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'));
  { const T = L.try; put($('again'), active === TRY, p > TRY ? 1 - smooth(.02, .22, p - TRY) : at(TRY), T.row); if (at(TRY) > 0) { $('again').style.left = T.x + 'px'; for (const b of picks) { if (b.getAttribute('aria-pressed') !== 'true') continue; b.style.setProperty('--p', (100 * clamp(tried.t / Math.max(1, (trial.data?.sounds.find(q => q.name === tried.sound)?.seconds) || 5.2))).toFixed(1)); b.style.setProperty('--swell', (2 + 15 * Math.min(1, (trial.mic?.level || 0) * 1.6)).toFixed(1)); } if (active === TRY && !$('private').hidden) { const P = $('private'); P.style.left = (L.small ? (W - P.offsetWidth) / 2 : T.x + $('again').offsetWidth + 10 * zoom) + 'px'; P.style.top = T.row + (L.small ? $('again').offsetHeight + 5 : squat ? 5 : 14 * zoom) + 'px'; } } }
  const pa = at(DISTANCE), G = grown(), m = L.map[DISTANCE]; $('pins').style.visibility = pa > .01 ? 'visible' : 'hidden'; $('pins').inert = active !== DISTANCE; if (pa > .01 && moments) pins.forEach((b, i) => { const [u, v] = moments.others[i]; b.style.setProperty('--c', DARK[moments.doing[i]]); b.style.transform = `translate(${m.x + u * m.w}px,${m.y + v * m.h}px)`; b.style.opacity = pa * smooth(i + .5, i + .9, G); });
}
const aspectText = i => { const d = p - i; return d < 0 ? smooth(-.5, -.12, d) : 1 - smooth(.1, .46, d); };

/* ---------- Pointing at one recording site shows its own number ---------- */
let peek = -1, over_ = null, above = 0; const point = w => { if (w === over_) return; over_ = w; if (w) above = BEHAVIORS.indexOf(w); glow.to(w ? 1 : 0); dirty = true; };   // the site, and the situation, under the pointer
const siteOn = n => active === TRY ? pulse?.[n] >= 0 ? siteXY(L.brain[TRY], n) : null : active === NETWORK ? pulse?.[n] >= 0 ? siteXY(L.brain[NETWORK], n) : null : active === BETTER ? swarm() && siteAt(n, growth()) : active === WHERE ? siteXY(L.brain[WHERE], n) : sites.rate[n] != null ? scatterXY(n) : null;
function nearest(x, y) { let best = -1, d = (phone ? 22 : 15 * zoom) ** 2; for (let n = 0; n < 272; n++) { const q = siteOn(n); if (!q) continue; const e = (q[0] - x) ** 2 + (q[1] - y) ** 2; if (e < d) { d = e; best = n; } } return best; }
function drawPeek() {
  if (peek < 0 || ![BETTER, WHERE, FLEXIBLE].includes(active) || p !== active || !sites) return; const q = siteOn(peek); if (!q) return; const [x, y] = q, c = sites.context[peek], d = c - sites.sound[peek], num = v => (v < 0 ? '−' : '+') + Math.abs(v).toFixed(3).slice(1);
  const said = active === BETTER ? [num(d), d > 0 ? PURPLE : SOFT] : active === WHERE ? [Math.round(100 * clamp(d / Math.max(c, .02))) + '% from context', d / c > .3 ? DARKER : BLUE] : [`follows ${sites.rate[peek].toFixed(1)} per second, changes ${Math.round(100 * sites.change[peek])}%`, INK], r = active === BETTER ? swarmed.r + 3 : 9 * zoom, size = phone ? 13 : 17;
  ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.strokeStyle = '#fff'; ctx.lineWidth = 5; ctx.stroke(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke(); ctx.font = `640 ${size * zoom}px Sans`; const w = ctx.measureText(said[0]).width / 2 + 12 * zoom, X = clamp(x, w + 8, W - w - 8), Y = y - r - 21 * zoom; ctx.fillStyle = 'rgba(255,255,255,.96)'; ctx.beginPath(); ctx.roundRect(X - w, Y - 15 * zoom, 2 * w, 30 * zoom, 15 * zoom); ctx.fill(); ctx.strokeStyle = LINE; ctx.lineWidth = 1; ctx.stroke(); text(said[0], X, Y + .5, { align: 'center', color: said[1], weight: 640, size }); ctx.restore();
}
const DARKER = '#b9500a';

/* ---------- Unhurried demonstrations, until the reader takes over ---------- */
const CASES = { [GAIN]: ['spoken', 'rest'], [RATE]: ['spoken', 'task'], [FREQ]: ['task', 'spoken'] };   // what the heading names
function play() {
  const t = arrived(active); if (reduced.matches) { if (active === DISTANCE && !touched[DISTANCE] && step !== 4) setStep(4); return; }
  if (active === MAP && p === MAP && !touched[MAP]) { const u = Math.floor(arriving()), i = u >= 0 && u < 5 ? BEHAVIORS.indexOf(ARRIVE[u]) : -1; if (i !== picked) pick(i); } if (active === DISTANCE && !touched[DISTANCE]) { const k = clamp(Math.floor((clockOf(DISTANCE) - .3) / 1.15), 0, 4); if (k !== step) setStep(k); }
  if (CASES[active] && p === active && !touched[active]) point(CASES[active][Math.floor((t - 1.3) / 2.4)] || null);
}

/* ---------- Pointer ---------- */
const inside = (b, x, y, e = 0) => b && x >= b.x - e && x <= b.x + b.w + e && y >= b.y - e && y <= b.y + b.h + e; let near = null;
function pointer(e, down) {
  const r = stage.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; let cur = '';
  if (active === FIELD && sentence) { const b = L.sound, on = inside(b, x, y, 14) || inside(L.reply, x, y, 14); if (on) { scrub = SPAN[0] + (x - b.x) / b.w * (SPAN[1] - SPAN[0]); if (playing()) audio.pause(); touched[FIELD] = true; cur = 'ew-resize'; dirty = true; } }
  else if (active === MAP && day && inside(L.map[MAP], x, y)) { near ||= gather(); const m = L.map[MAP], i = near[clamp((y - m.y) / m.h * 50 | 0, 0, 49) * 50 + clamp((x - m.x) / m.w * 50 | 0, 0, 49)]; touched[MAP] = true; if (i !== picked) pick(i, false); }
  else if (active === NETWORK && p === active && net) {
    const n = nearest(x, y), S = netPlace(L.net.y[0]).sound, R = L.net.reply, b = [S, R].find(q => inside(q, x, y, 12)); if (n >= 0 && inside(L.brain[NETWORK], x, y)) { cur = 'pointer'; if (pulse[n] !== mine) { mine = pulse[n]; dirty = true; } } else if (b && listener.used && !listener.active) { cur = 'ew-resize'; chosenTime = clamp((1 - (x - b.x) / b.w) * SHOWN, 0, SHOWN) + (b === R ? 4 * LAG : 0); back.to(chosenTime); quietFor = 1; dirty = true; }
  }
  else if (active === TRY && p === TRY && trial.data) {
    const m = L.map[TRY], { strip: S, curve: R } = L.try, k = inside(m, x, y) ? trial.at((x - m.x) / m.w, (y - m.y) / m.h) : -1, n = nearest(x, y); if (k !== tried.over) { tried.over = trial.mic ? -1 : k; if (k < 0 && tried.sound === 'mic') trial.again(tried.k); if (k >= 0 && tried.sound === 'mic') { clearTimeout(tried.wait); tried.wait = setTimeout(() => { if (tried.over === k) trial.again(k); }, 90); } dirty = true; } if (k >= 0) { cur = 'pointer'; touched[TRY] = true; if (down) { settle(k); tried.over = -1; } }
    else if (n >= 0 && inside(L.brain[TRY], x, y)) { cur = 'pointer'; if (pulse[n] !== tried.site) { tried.site = pulse[n]; dirty = true; } touched[TRY] = true; } else if (!tried.playing && !trial.mic && (inside(S, x, y, 8) || inside(R, x, y, 8))) { cur = 'ew-resize'; touched[TRY] = tried.chosen = true; tried.t = clamp((x - S.x) / S.w * SPAN_, 0, lengthOf()); dirty = true; }
  }
  else if ([BETTER, WHERE, FLEXIBLE].includes(active) && p === active && sites) { const n = nearest(x, y); if (n !== peek) { peek = n; dirty = true; } if (n >= 0) cur = 'pointer'; }
  else if (active >= GAIN && active <= FREQ && L.order) { const o = L.order, k = ASPECTS[active - GAIN], m = L.map[GAIN], here = inside(m, x, y) && day ? (near ||= gather())[clamp((y - m.y) / m.h * 50 | 0, 0, 49) * 50 + clamp((x - m.x) / m.w * 50 | 0, 0, 49)] : -1, w = fig4 && (here >= 0 ? BEHAVIORS[here] : WHO.find(q => inside(box(o.x, o.y + rankOf(k, q) * o.pitch, o.w, o.pitch), x, y))) || null; if (w) touched[active] = true; if (touched[active]) point(w); if (w) cur = 'pointer'; }
  else if (active === SWAP) watched.forEach((q, i) => q.to(+[L.clouds[i], ...L.rowsOf.map(r => i ? r.B : r.A)].some(b => inside(b, x, y, 6))));   // pointing at one context sets the other back
  else if (active === MAP && picked !== kept && touched[MAP]) pick(kept); else if (active === DISTANCE && inside(L.dose, x, y, 26)) { cur = 'pointer'; if (down) setStep(clamp(Math.round((x - L.dose.x) / L.dose.w * 4.7 - .35), 0, 4), true); } canvas.style.cursor = cur;
}
function gather() { const c = [...Array(2500)].map(() => [0, 0, 0, 0, 0, 0]); for (let i = 0; i < day.x.length; i++) c[Math.min(49, day.y[i] * 50 | 0) * 50 + Math.min(49, day.x[i] * 50 | 0)][day.label[i]]++; return c.map(q => { const n = q.reduce((a, b) => a + b, 0), named = q.slice(0, 5), k = named.indexOf(Math.max(...named)); return n > 2 && named[k] / n > .28 ? k : -1; }); }
canvas.addEventListener('pointermove', e => pointer(e)); canvas.addEventListener('pointerdown', e => pointer(e, true)); let lift = 0; canvas.addEventListener('pointerdown', () => clearTimeout(lift)); canvas.addEventListener('pointerleave', e => { if (tried.over >= 0) { tried.over = -1; dirty = true; } if (peek >= 0 || over_) { peek = -1; point(null); dirty = true; } if (active !== MAP || !touched[MAP]) return; if (e.pointerType === 'mouse') pick(kept); else lift = setTimeout(() => { if (active === MAP) pick(kept); }, 1900); });

/* ---------- Frame loop ---------- */
function frame(t) {
  now = t; locate(); const was = active; active = clamp(Math.round(p), 0, LAST);
  if (active !== was) { since[active] = null; peek = -1; point(null); kept = -1; if (picked >= 0) pick(-1); watched.forEach(q => q.to(0)); if (active !== FIELD) { audio.pause(); scrub = null; } [...$('dots').children].forEach((b, i) => i === active ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current')); hint(); dirty = true; }
  listen(); tryOut((now - last) / 1000); if (since[active] == null && Math.abs(p - active) < .02) since[active] = now - 1e3 * (!reading[active] ? 0 : active === FIELD ? 61 + whereLeft() : active === FOUR ? 58 + fourAt : reading[active]); tick(); if (day) tell(); if (p <= RECORD + .3 || p >= BETTER) begun = now; if (p <= NETWORK + .25 || p >= BETTER) shown_ = now; if (p < NETWORK + .2 || p > CONTEXT + .5) release(); sway(); if (L && (dirty || moving || busy())) { dirty = moving = false; drawn = now; play(); draw(); } last = now; requestAnimationFrame(frame);
}
// How long each panel keeps moving after the reader arrives, in seconds.
const MOVES = { [RECORD]: 7.6, [BETTER]: 4.6, [WHERE]: 5, [FIELD]: 1e9, [SWAP]: 9, [MAP]: 7.5, [DISTANCE]: 9, [FOUR]: 1e9, [GAIN]: 7.2, [RATE]: 7.2, [FREQ]: 7.2, [SHAPE]: 3, [PEOPLE]: 4.2, [FLEXIBLE]: 4, [PAPER]: 5 };
let lastP = -1, lastHeld = -1, drawn = 0;
function busy() {
  const scrolled = p !== lastP || held !== lastHeld; lastP = p; lastHeld = held; if (scrolled || playing() || (active === NETWORK && listener.active)) return true; if (reduced.matches) return false; if (sways() && now - drawn > 30) return true;   // thirty pictures a second are enough for a slow turn
  if (active === FOUR && since[FOUR] != null) { const t = arrived(FOUR) % 11.6; return t < 6.8 || (t > 9.1 && t < 10.5); }   // it rests between changes
  if (active === TRY && (tried.playing || trial.mic || trial.asking || !touched[TRY])) return true;
  return (active === DAY && (!passed || story() < 4.2)) || (p > RECORD + .3 && p < BETTER) || arrived(active) < (MOVES[active] || 0) || (!touched[active] && [MAP, DISTANCE].includes(active));
}
function draw() {
  live.step(); back.step(); heardNow = nowHeard(); if (dots) dots.draw(dayState(), W, H, dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H); ctx.globalAlpha = 1;
  drawClock(); drawTrio(); drawRecording(); drawBrain(); drawLinks(); drawNetwork(); drawBetter(); drawSites(); drawFlexible(); drawWhere(); drawLast(); drawField(); drawListener(); drawOpening(); drawSwap(); drawPair(); drawAround(); drawDistance(); drawFour(); drawAspects(); drawPeople(); drawTry(); drawTrySites(); drawPeek(); card?.flush(dpr); placeControls();
}

/* ---------- Navigation ---------- */
function go(i) { scrollTo({ top: stage.offsetHeight * (start[i] + (i ? Math.min(.12, hold[i] / 2) : 0)), behavior: reduced.matches ? 'instant' : 'smooth' }); }
panels.forEach((s, i) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', s.querySelector('h1,h2').textContent); b.addEventListener('click', () => go(i)); $('dots').append(b); });
$('next').addEventListener('click', () => active === DAY && story() < 1 ? scrollTo({ top: stage.offsetHeight * hold[DAY] * .5, behavior: reduced.matches ? 'instant' : 'smooth' }) : go(Math.min(LAST, active + 1)));
let timer = 0; function hint() { clearTimeout(timer); const n = $('next'); n.classList.toggle('is-on', active === DAY); if (active !== DAY && active !== LAST) timer = setTimeout(() => n.classList.add('is-on'), 30000); }
addEventListener('keydown', e => { if (e.altKey || e.ctrlKey || e.metaKey) return; if (e.key === 'ArrowRight') { go(Math.min(LAST, active + 1)); e.preventDefault(); } else if (e.key === 'ArrowLeft') { go(Math.max(0, active - 1)); e.preventDefault(); } });
addEventListener('scroll', () => { dirty = true; }, { passive: true }); addEventListener('resize', layout); reduced.addEventListener('change', () => { dirty = true; });

layout(); setStep(0); load(); requestAnimationFrame(frame); document.fonts.ready.then(layout); Promise.all(['16px Sans', '40px Display', '30px Text'].map(f => document.fonts.load(f))).then(layout);
const seek = (x, h = null) => { const i = Math.floor(x), f = x - i; scrollTo({ top: stage.offsetHeight * (start[i] + (h != null ? h * hold[i] : f ? hold[i] + f * move[i] : i ? Math.min(.12, hold[i] / 2) : 0)), behavior: 'instant' }); };
window.__context = { go, seek, listener, trial, tried, view: () => ({ back: back.v, site: mine }), get state() { return { p, active, held, ready: !!(dots && fields && sites && net && swap && results && sentence && img.brain && people && img.room && img.situations && contexts && scenes && swapSound) }; } };
