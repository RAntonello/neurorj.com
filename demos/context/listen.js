// What the reader plays to the model: ready-made sounds, or their own microphone. Everything goes onto a short tape that holds the sound, the
// activity it causes in the network, and the predicted responses. The network is drawn from the tape, so a second sound follows the first.
// Microphone sound is analyzed here, in the page. It is never stored or sent.
import { landscape, resample } from './landscape.js';
import { openEncoder, able, HOP } from './encoder.js';
import { openMicrophone, excuseFor } from './mic.js';

const FPS = 30, LEN = 720, BANDS = 25, ALL = 429, TILE = 30, EDGE = 6, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const bell = (s, n) => { const w = [...Array(2 * n + 1)].map((_, i) => Math.exp(-.5 * ((i - n) / s) ** 2)), all = w.reduce((a, b) => a + b); return w.map(v => v / all); }, CALM = bell(1.6, 3), SOFT = bell(1.2, 5), WIDE = bell(.8, 2);

export function createListener({ get, color, levels, changed }) {
  const sound = new Float32Array(LEN * BANDS), acts = new Float32Array(LEN * ALL), mean = new Float32Array(LEN); let T = 0, head = 0, until = 0, strong = 0, on = null, turn = 0, set = null, mic = null, encoder = null; const starts = [], players = {}, tiles = new Map();
  const wipe = () => { T = head = until = 0; sound.fill(0); acts.fill(0); mean.fill(0); starts.length = 0; tiles.clear(); };
  // One thirtieth of a second. Without a sound, nothing moves: that is the model in a quiet room.
  function row(fill) { const k = head % LEN, s = sound.subarray(k * BANDS, (k + 1) * BANDS), a = acts.subarray(k * ALL, (k + 1) * ALL); if (fill) fill(s, a); else { s.fill(0); a.fill(0); } let m = 0; for (let j = 384; j < ALL; j++) m += Math.max(0, a[j]); mean[k] = m / 45; head++; }   // the mean follows the dots, which show no response as nothing

  /* ---------- Ready-made sounds: the network's activity was worked out beforehand ---------- */
  async function load() { const [meta, buffer] = await Promise.all([get('sounds.json', 'json'), get('sounds.bin', 'arrayBuffer')]); set = { ...meta, bytes: new Uint8Array(buffer) }; for (const s of meta.sounds) { const a = players[s.name] = new Audio(`audio/${s.name}.mp3`); a.preload = 'none'; } return able() && get('encoder.json', 'json').then(() => true, () => false); }
  const ready = () => Object.values(players).forEach(a => { if (a.preload === 'none') a.preload = 'auto'; });
  const clip = (s, c) => (out, a) => {   // the clip at c seconds
    const f = clamp(c * set.fps, 0, s.frames - 1), i = Math.floor(f), j = Math.min(s.frames - 1, i + 1), q = f - i, B = set.bytes, w = BANDS + ALL, u = s.at + i * w, v = s.at + j * w; for (let b = 0; b < BANDS; b++) out[b] = (B[u + b] * (1 - q) + B[v + b] * q) / 255;
    for (let n = 0; n < ALL; n++) { const x = (B[u + BANDS + n] * (1 - q) + B[v + BANDS + n] * q) / 255; a[n] = n < 384 ? x : x * 1.6 - .2; }
  };
  function playClip(name) {
    const s = set.sounds.find(q => q.name === name), a = players[name], mine = ++turn; a.currentTime = 0; on = { name, s, a, c: 0, going: false }; begin(name); const go = () => { if (turn === mine && on) on.going = true; };
    a.addEventListener('playing', go, { once: true }); a.play().catch(go); setTimeout(go, 900); changed(); }   // if the sound cannot be heard, it can still be seen
  const begin = (name, k = Math.max(head, Math.ceil(T * FPS))) => { finish(k); starts.push({ k, name, end: Infinity }); if (starts.length > 8) starts.shift(); }, finish = k => { const s = starts.at(-1); if (s && s.end > k) s.end = k; };

  /* ---------- The microphone ---------- */
  const fetchEncoder = () => encoder ||= Promise.all([get('encoder.json', 'json'), get('encoder.bin', 'arrayBuffer')]).then(async ([meta, buffer]) => { const f = new Float32Array(buffer.slice(meta.end)); return { meta, rest: f.subarray(0, ALL), span: f.subarray(ALL), net: await openEncoder(meta, buffer) }; }).catch(e => { encoder = null; throw e; });
  async function openMic() {
    const mine = ++turn; on = { name: 'mic', asking: true }; changed();
    try {
      const e = fetchEncoder(), m = await openMicrophone(e.then(q => q.meta), () => turn === mine, () => { if (mic === m) stop(); }), { meta, rest, span, net } = await e; if (!m) return; if (turn !== mine) return m.quit();
      net.settle(); mic = Object.assign(m, { rows: new Map() }); on = { name: 'mic' }; finish(head); mic.k = Math.max(head, Math.ceil(T * FPS)) + 4;   // the delay that lets every frame arrive in time
      const pictures = m.pictures = new Map(); net.heard = (n, v) => { const s = pictures.get(n); if (!s || mic !== m) return; pictures.delete(n); const a = new Float32Array(ALL); for (let l = 0; l < 3; l++) for (let c = 0; c < 128; c++) { const i = l * 128 + c; a[l * 128 + meta.seats[l][c]] = Math.min(1, Math.abs(v[i] - rest[i]) / span[i]); } for (let i = 384; i < ALL; i++) a[i] = clamp((v[i] - rest[i]) / span[i], -.2, 1.4); m.rows.set(n, [s, a]); m.rows.delete(n - LEN); };
      m.net = net; changed();
    } catch (e) { if (turn !== mine) return; on = null; changed(excuseFor(e)); }
  }
  const hear = () => mic.hear((n, db, s, above) => { if (!db) return mic.rows.set(n, null); if (!mic.voiced && above > .05) { mic.voiced = true; begin('mic', mic.k + n); } mic.pictures.set(n, s); mic.net.step(db, n); });   // the name appears where the first sound does

  /* ---------- The tape ---------- */
  function stop() { turn++; if (on?.a) on.a.pause(); if (mic || on?.s) finish(head); if (mic) { mic.quit(); mic = null; } if (on && !on.asking) until = Math.max(until, T + 1.1); on = null; changed(); }
  function tick(dt) {
    dt = Math.min(dt, .25); if (mic) hear(); const clip_ = on?.s, moving = (on && !on.asking && (!clip_ || on.going)) || T < until; if (!moving) return false; T += dt;
    if (clip_) { on.c += dt; if (!on.a.paused && on.a.currentTime > 0) { const d = on.a.currentTime - on.c; on.c += Math.abs(d) > .25 ? d : d * .1; } until = T + 1.2; }
    if (mic && mic.n - (head - mic.k) > 14) mic.k = head - mic.n + 5;   // after a pause of the page, go on with the present
    for (const end = Math.floor(T * FPS); head <= end;) {
      if (mic) { const j = head - mic.k; if (j >= 0) { const r = mic.rows.get(j); if (r === undefined) { if (end - head > 20) { row(); continue; } break; } row(r && ((s, a) => { s.set(r[0]); a.set(r[1]); })); continue; } row(); }
      else if (clip_) row(clip(clip_, on.c - (T - head / FPS))); else row();
    }
    if (clip_ && on.c >= clip_.seconds) finish(head); if (clip_ && on.c >= clip_.frames / set.fps) { strong = 0; for (let j = 384; j < ALL; j++) for (let k = Math.max(0, starts.at(-1).k); k < head; k++) if (acts[k % LEN * ALL + j] > .5) { strong++; break; } on = null; until = T + .4; changed(); strong = 0; } return true;
  }
  const still = { layers: [0, 1, 2].map(() => new Float32Array(128)), sites: new Float32Array(45), sound: new Float32Array(BANDS) };
  // Everything at this moment. Each stage is shown a little after the one before it, so that the sound can be seen to travel.
  function look(lag, ago = 0) {
    const at = (from, n, back, out) => { out.fill(0); const f = Math.max(0, (T - ago - back) * FPS), i = Math.floor(f), q = f - i; for (let d = -3; d <= 4; d++) { const k = i + d, w = (d < 4 ? CALM[d + 3] * (1 - q) : 0) + (d > -3 ? CALM[d + 2] * q : 0); if (k < 0 || k >= head || k <= head - LEN) continue; const r = k % LEN * ALL + from; for (let c = 0; c < n; c++) out[c] += w * acts[r + c]; } };
    for (let l = 0; l < 3; l++) at(l * 128, 128, lag * (l + 1), still.layers[l]); at(384, 45, lag * 4, still.sites); const k = Math.min(head - 1, Math.floor((T - ago) * FPS)); if (k >= 0) still.sound.set(sound.subarray(k % LEN * BANDS, k % LEN * BANDS + BANDS)); return still;
  }
  const reply = (back, site = -1) => { const f = (T - back) * FPS, i = Math.floor(f), q = f - i; let v = 0; for (let d = -3; d <= 4; d++) { const k = i + d, w = (d < 4 ? CALM[d + 3] * (1 - q) : 0) + (d > -3 ? CALM[d + 2] * q : 0); if (k < 0 || k >= head || k <= head - LEN) continue; v += w * (site < 0 ? mean[k % LEN] : acts[k % LEN * ALL + 384 + site]); } return v; };
  // How long ago the last sound had its strongest response.
  function strongest() { const s = starts.at(-1); if (!s) return 0; let best = 0, at = head; for (let k = Math.max(s.k, head - LEN + 1); k < Math.min(head, s.end + 2); k++) { let m = 0; for (let d = -4; d <= 4; d++) if (k + d >= 0 && k + d < head) m += mean[(k + d) % LEN]; if (m > best) { best = m; at = k; } } return clamp(T - at / FPS, 0, 60); }
  // The sound as a landscape that moves to the left. It is drawn a second at a time, and only the newest second is drawn again.
  let shape = '';
  function strip(ctx, b, dpr, seconds) {
    const px = b.w / seconds / FPS, key = [b.w, b.h, dpr].map(v => v.toFixed(1)).join(); if (key !== shape) { tiles.clear(); shape = key; } const end = T * FPS, first = Math.max(0, Math.floor((end - seconds * FPS) / TILE)), final = Math.floor(Math.max(0, Math.min(end, head - 1)) / TILE); for (const q of tiles.keys()) if (q < first) tiles.delete(q);
    for (let q = first; q <= final; q++) {
      let t = tiles.get(q); if (!t || (!t.full && t.head !== head)) {
        const n = TILE + 3 + 2 * EDGE, a = q * TILE - EDGE, raw = new Float32Array(n * BANDS), field = new Float32Array(n * BANDS); for (let i = 0; i < n; i++) { for (let d = -5; d <= 5; d++) { const k = Math.min(head - 1, a + i + d); if (k < 0) continue; const w = SOFT[d + 5], r = k % LEN * BANDS; for (let c = 0; c < BANDS; c++) raw[i * BANDS + c] += w * sound[r + c]; } for (let c = 0; c < BANDS; c++) for (let d = -2; d <= 2; d++) field[i * BANDS + c] += WIDE[d + 2] * raw[i * BANDS + clamp(c + d, 0, BANDS - 1)]; }
        const c = t?.c || Object.assign(document.createElement('canvas'), { width: Math.ceil((TILE + 2) * px * dpr), height: Math.ceil(b.h * dpr) }), g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); landscape(g, resample(field, n, BANDS, n, 46), { x: -EDGE * px * dpr, y: 0, w: (n - 1) * px * dpr, h: b.h * dpr }, { up: color, down: null, levels, lines: .6 * dpr, speck: 14 * dpr * dpr }); tiles.set(q, t = { c, head, full: head >= (q + 1) * TILE + 3 + EDGE + 6 });
      }
      ctx.drawImage(t.c, b.x + b.w - (end - q * TILE) * px, b.y, t.c.width / dpr, b.h);
    }
  }
  return {
    load, ready, prepare: () => fetchEncoder().catch(() => {}), stop, tick, look, reply, strip, strongest, wipe,
    choose(name) { if (on?.name === name) return stop(); if (on) { stop(); } if (name === 'mic') openMic(); else if (set) playClip(name); },
    get on() { return on; }, get strong() { return strong; }, get active() { return !!on || T < until; }, get used() { return head > 0; }, get level() { return mic ? mic.level : 0; }, get progress() { return on?.s ? clamp(on.c / on.s.seconds) : 0; }, get names() { return starts.map(s => ({ name: s.name, from: T - s.k / FPS, to: T - Math.min(s.end, head) / FPS, open: s.end === Infinity })); }, get set() { return set; }, picture(name) { const s = set?.sounds.find(q => q.name === name); return s && { frames: s.frames, fps: set.fps, get: (f, b) => set.bytes[s.at + f * (BANDS + ALL) + b] / 255 }; }, get tape() { return { T, head, acts, sound, mean, LEN, mic }; }
  };
}
