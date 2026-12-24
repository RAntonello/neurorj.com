// The reader chooses a square of the map, which stands for a context, and a sound. This holds what the context model predicts for every such pair.
// The four ready-made sounds were worked out beforehand. A recorded voice goes through the model itself, in a worker.
import { openEncoder, able, between } from './encoder.js';
import { openMicrophone, excuseFor } from './mic.js';

const SITES = 45, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export function createTrial({ get, changed }) {
  let S = null, B = null, own = null, model = null, mic = null, turn = 0, asking = false; const kept = new Map();
  async function load() { const [meta, buffer] = await Promise.all([get('squares.json', 'json'), get('squares.bin', 'arrayBuffer')]); S = meta; B = new Int8Array(buffer); S.where = new Int16Array(S.n * S.n).fill(-1); S.cells.forEach((c, k) => { S.where[c] = k; }); return S; }
  // The square at a place on the map, or the nearest one with a context in it
  function at(u, v) { if (!S) return -1; const n = S.n, x = Math.floor(u * n), y = Math.floor(v * n); let best = -1, near = 2.2 ** 2; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const a = x + i, b = y + j; if (a < 0 || b < 0 || a >= n || b >= n) continue; const k = S.where[b * n + a], d = (a + .5 - u * n) ** 2 + (b + .5 - v * n) ** 2; if (k >= 0 && d < near) { near = d; best = k; } } return best; }
  const corner = k => [S.cells[k] % S.n / S.n, Math.floor(S.cells[k] / S.n) / S.n];
  // The predicted response of every site, at every moment of a sound, in a square: the average square plus a few patterns, each with its own strength there
  function response(name, k) {
    if (name === 'mic') { const a = own?.answers.get(k); if (a) own.last = a; return a || own?.last || null; }   // the last prediction stays until the one for this square is ready
    const s = S.sounds.find(q => q.name === name); if (!s) return null; const id = name + k; let r = kept.get(id); if (r) return r; const N = s.frames * SITES; r = { frames: s.frames, fps: S.fps, v: new Float32Array(N) };
    for (let i = 0; i < N; i++) r.v[i] = B[s.mean + i] * s.meanBy; for (let q = 0; q < s.by.length; q++) { const w = B[s.how + k * s.by.length + q] * s.howBy[q] * s.by[q], o = s.what + q * N; if (w) for (let i = 0; i < N; i++) r.v[i] += w * B[o + i]; } if (kept.size > 400) kept.delete(kept.keys().next().value); kept.set(id, r); return r;
  }

  /* ---------- A recorded sound: up to a few seconds, kept in the page so that it can be tried in other squares ---------- */
  const LONGEST = 4.4, TAIL = 1.1, FPS = 30, fetchModel = () => model ||= Promise.all([get('encoder-context.json', 'json'), get('encoder-context.bin', 'arrayBuffer')]).then(async ([meta, buffer]) => ({ meta, net: await openEncoder(meta, buffer) })).catch(e => { model = null; throw e; });
  async function record(k) {
    const mine = ++turn; asking = true; changed();
    try {
      const e = fetchModel(), m = await openMicrophone(e.then(q => q.meta), () => turn === mine, () => { if (mic === m) stop(); }), { net, meta } = await e; if (!m) return; if (turn !== mine) return m.quit(); asking = false; mic = m; own = { square: k, frames: [], pictures: [], answers: new Map(), last: null, seconds: 0, late: 0, voiced: false, extra: 0, busy: null, focus: null, meta, net }; own.live = blank(own); own.answers.set(k, own.live); const mine_ = own; net.heard = (n, v, tag) => { if (own === mine_) take(own, tag, n, v); }; net.settle(k); changed();
    } catch (e) { if (turn !== mine) return; asking = false; changed(excuseFor(e)); }
  }
  const blank = o => ({ frames: Math.ceil((LONGEST + TAIL) * FPS), fps: FPS, v: new Float32Array(Math.ceil((LONGEST + TAIL) * FPS) * SITES), known: 0 });
  function take(o, k, n, v) { const r = o.answers.get(k); if (k === o.square) n -= o.late; if (!r || n < 0 || n >= r.frames) return; for (let j = 0; j < SITES; j++) r.v[n * SITES + j] = clamp(v[j], -.3, 1.6); r.known = n + 1; if (o.done && r.known >= o.frames.length) { r.frames = o.frames.length; r.v = between(r.v.slice(0, r.frames * SITES)); next(); }   // as fine as the predictions for the other squares
    changed(null, true); }
  function stop() { turn++; asking = false; if (!mic) return changed(); const o = own, q = mic.meta.quiet; mic.quit(); mic = null; if (!o.voiced) { own = null; return changed('No sound was heard.'); } const tail = Math.round(TAIL * FPS); for (let i = 0; i < tail; i++) { o.frames.push(Float64Array.from(q)); o.pictures.push(new Float32Array(25)); o.net.step(q, o.frames.length - 1 + o.late, o.square); } o.done = true; o.seconds = o.frames.length / FPS; changed(); }
  // The recording begins a moment before the first sound, so that it does not start with silence.
  function tick() { if (!mic) return false; mic.hear((n, db, s, above = 0) => { const o = own; if (!o.voiced && above > .05) o.voiced = true; if (!o.voiced && o.frames.length >= 6) { o.frames.shift(); o.pictures.shift(); o.late++; } if (o.frames.length >= LONGEST * FPS) return; o.frames.push(db || o.frames.at(-1) || Float64Array.from(mic.meta.quiet)); o.pictures.push(s || o.pictures.at(-1) || new Float32Array(25)); o.net.step(o.frames.at(-1), o.frames.length - 1 + o.late, o.square); o.seconds = o.frames.length / FPS; }); if (own.frames.length >= LONGEST * FPS) stop(); return true; }
  // The same recording in another square. Only one is worked out at a time, first the one the reader is on, then a few around it.
  const MORE = 48; function again(k) { if (!own?.done) return; own.focus = k; next(); }
  function next() {
    const o = own; if (!o?.done || o.answers.get(o.square).known < o.frames.length) return; const at = o.focus ?? o.square, urgent = !o.answers.has(at); if (o.busy != null && (o.busy === at || !urgent)) return; let k = urgent ? at : -1;
    if (!urgent) { if (o.extra >= MORE) return; const [u, v] = corner(at); let near = Infinity; S.cells.forEach((_, i) => { if (o.answers.has(i)) return; const [a, b] = corner(i), d = (a - u) ** 2 + (b - v) ** 2; if (d < near) { near = d; k = i; } }); if (k < 0) return; o.extra++; }
    o.busy = k; const all = new Float32Array(o.frames.length * 50); o.frames.forEach((f, n) => all.set(f, n * 50)); o.net.run(all, k, v => { if (own !== o) return; o.busy = null; o.answers.set(k, { frames: o.frames.length, fps: FPS, known: o.frames.length, v: v.map(q => clamp(q, -.3, 1.6)) }); changed(null, true); next(); });
  }
  const waiting = k => !!own?.done && !own.answers.has(k);

  return { load, at, corner, response, waiting, record, stop, tick, again, able, prepare: () => fetchModel().catch(() => {}), get data() { return S; }, get own() { return own; }, get mic() { return mic; }, get asking() { return asking; }, forget() { stop(); own = null; } };
}
