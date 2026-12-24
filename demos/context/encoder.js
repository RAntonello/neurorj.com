// The paper's sound-only network for one participant, running in the browser. Three layers of convolutions, then a weighted sum for each of
// 45 recording sites. The context model is the same network with a scale and a shift for every channel of the first two layers, which come from the
// context. Every layer sees the present and the .27 seconds before it, so the prediction can follow a live microphone.
const PROGRAM = 'AGFzbQEAAAABEQJgBn9/f39/fwBgBH9/f38AAggBAWUBbQIAAQMDAgABBxECBGNvbnYAAAZmaW5pc2gAAQrGAgLvAQMJfwF9AXsgA0EEbCEOIAEhCkEAIQYDQEEAIQcDQEEAIQgDQCAAIAhBBGxqKAIAIAcgA2wgBmpBBGxqIQsgAiEMQQAhCQNAIAwgBEEEbGohDQJAIAsqAgAhDyAPQwAAAABbDQAgD/0TIRADQCAMIAz9AAQAIBAgCv0ABAD95gH95AH9CwQAIApBEGohCiAMQRBqIgwgDUkNAAsgCiAEQQRsayEKCyANIQwgCyAOaiELIAlBAWoiCSAFSQ0ACyAKIARBBGxqIQogCEEBaiIIQQlJDQALIAdBAWoiB0EJSQ0ACyAGQQFqIgYgA0kNAAsLUwICfwF7QQAhBANAQQAhBQNAIAAgAP0ABAAgASAFav0ABAD95AEgBv3pAf0LBAAgAEEQaiEAIAVBEGoiBSACQQRsSQ0ACyAEQQFqIgQgA0kNAAsL';
const code = () => Uint8Array.from(atob(PROGRAM), c => c.charCodeAt(0));
export const able = () => { try { return WebAssembly.validate(code()); } catch { return false; } };   // older browsers cannot run it
export const HOP = 1 / 30, RATE = 44100, SIZE = 1024;   // the spectrogram of the original: 30 frames a second, 1024 samples at 44.1 kHz, 50 mel bands

async function createEncoder(meta, buffer) {
  const [, o1, o2] = meta.pad, k1 = meta.one.length, k2 = meta.two.length, bytes = new Int8Array(buffer), F = new Float32Array(buffer, meta.floats); let f = 0; const take = n => F.subarray(f, f += n);
  const s0 = take(128), s1 = take(o1), s2 = take(o2), s3 = take(45), b0 = take(128), b1 = take(o1), b2 = take(o2), rb = take(45), mean = take(50), spread = take(50), own = meta.contexts ? { step: take(256 + 2 * o1), size: take(45 * meta.contexts), all: new Int16Array(buffer, meta.squares) } : null;
  const layers = [{ nin: 1, given: 1, out: 128, rows: 42, scale: s0, bias: b0, from: 50 }, { nin: 128, given: 128, out: o1, rows: 34, scale: s1, bias: b1, from: 42 * 128 }, { nin: o1, given: k1, out: o2, rows: 26, scale: s2, bias: b2, from: 34 * o1 }];
  let top = 16; const room = n => { const at = top; top += Math.ceil(n * 4 / 16) * 16; return at; };
  for (const l of layers) { l.W = room(l.nin * 81 * l.out); l.b = room(l.out); l.taps = room(9); l.ring = [...Array(9)].map(() => room(l.from)); } const last = room(26 * o2);
  const memory = new WebAssembly.Memory({ initial: Math.ceil(top / 65536) }), { instance } = await WebAssembly.instantiate(code(), { e: { m: memory } }), { conv, finish } = instance.exports, M = new Float32Array(memory.buffer), I = new Int32Array(memory.buffer);
  let at = 0; for (const l of layers) { const w = l.W / 4; for (let i = 0; i < l.given * 81; i++) for (let o = 0; o < l.out; o++) M[w + i * l.out + o] = bytes[at++] * l.scale[o]; M.set(l.bias, l.b / 4); } const read = bytes.subarray(at, at + 45 * k2 * 26);
  // A context that stays the same only scales the channels and shifts what the next layer receives, so the shift can be added to its bias once.
  const total = own && [1, 2].map(i => { const l = layers[i], sum = new Float64Array(l.nin * l.out), w = l.W / 4; for (let c = 0; c < l.given; c++) for (let k = 0; k < 81; k++) for (let o = 0; o < l.out; o++) sum[c * l.out + o] += M[w + (c * 81 + k) * l.out + o]; return sum; }), gain = [new Float32Array(128).fill(1), new Float32Array(o1).fill(1)], calm = new Float32Array(45); let size = null;
  function choose(k) { const wide = [128, o1], v = i => own.all[k * (256 + 2 * o1) + i] * own.step[i]; let at = 0; for (const i of [0, 1]) { const l = layers[i + 1]; for (let c = 0; c < wide[i]; c++) gain[i][c] = v(at + c); at += wide[i]; for (let o = 0; o < l.out; o++) { let s = l.bias[o]; for (let c = 0; c < l.given; c++) s += v(at + c) * total[i][c * l.out + o]; M[l.b / 4 + o] = s; } at += wide[i]; } }
  let n = 0; const act = [new Float32Array(128), new Float32Array(128), new Float32Array(128)], sites = new Float32Array(45), means = (from, rows, wide, names, to) => { to.fill(0); for (let r = 0; r < rows; r++) for (let c = 0; c < names.length; c++) to[names[c]] += M[from / 4 + r * wide + c] / rows; }, all = [...Array(128).keys()];
  const sum = () => { for (let s = 0, k = 0; s < 45; s++) { let v = 0; for (let c = 0; c < k2; c++) for (let r = 0; r < 26; r++) v += read[k++] * M[last / 4 + r * o2 + c]; sites[s] = v * s3[s] + rb[s]; if (size) sites[s] = (sites[s] - calm[s]) * size[s]; } };
  return {
    // A context in a silent room, where nothing changes from one moment to the next: each layer is worked out once and fills its whole memory.
    still(level, k) { choose(k); size = null; const x = Float32Array.from({ length: 50 }, (_, b) => (level[b] - mean[b]) / spread[b]); for (const r of layers[0].ring) M.set(x, r / 4); n = 0; this.pass(0, true); sum(); calm.set(sites); size = own.size.subarray(k * 45, k * 45 + 45); },
    pass(now, everywhere, short) {
      layers.forEach((l, i) => { if (short && i === 2) return; for (let t = 0; t < 9; t++) I[l.taps / 4 + t] = l.ring[(n + 1 + t) % 9]; const to = i < 2 ? layers[i + 1].ring[now] : last; M.fill(0, to / 4, to / 4 + l.rows * l.out); conv(l.taps, l.W, to, l.nin, l.out, l.rows); finish(to, l.b, l.out, l.rows); if (own && i < 2) for (let r = 0, p = to / 4; r < l.rows; r++) for (let c = 0; c < l.out; c++) M[p++] *= gain[i][c]; if (everywhere && i < 2) for (const r of layers[i + 1].ring) if (r !== to) M.copyWithin(r / 4, to / 4, to / 4 + l.rows * l.out); });
    },
    // One frame of sound in, everything the network does with it out. `act` holds each channel's mean over frequency. A short step only moves the memory on.
    step(level, short) {
      const now = n % 9, x = M.subarray(layers[0].ring[now] / 4, layers[0].ring[now] / 4 + 50); for (let b = 0; b < 50; b++) x[b] = (level[b] - mean[b]) / spread[b];
      this.pass(now, false, short); if (short) { n++; return null; }
      if (!own) { means(layers[1].ring[now], 42, 128, all, act[0]); means(layers[2].ring[now], 34, o1, meta.one, act[1]); means(last, 26, o2, meta.two, act[2]); }
      sum();
      n++; return { act, sites };
    },
    settle(level, k = -1) { if (k >= 0) { choose(k); size = null; } for (let i = 0; i < 27; i++) this.step(level); if (k >= 0) { calm.set(sites); size = own.size.subarray(k * 45, k * 45 + 45); } }
  };
}

// It runs beside the page, in a worker, so that the drawing never waits for it. A browser without such workers runs it in the page.
const answer = (o, few) => { if (few) return o.sites.slice(); const a = new Float32Array(429); o.act.forEach((v, l) => a.set(v, l * 128)); a.set(o.sites, 384); return a; };
// A whole recording in one context. It pauses now and then, so that it can be given up as soon as another context is wanted.
// Part of a recording in one context, every second frame. The first `lead` frames only fill the network's memory.
async function runPart(net, quiet, { k, frames, lead }, wanted) { const N = frames.length / 50, out = new Float32Array((N - lead) * 45), c = new MessageChannel(), pause = () => new Promise(r => { c.port1.onmessage = r; c.port2.postMessage(0); }); net.still(quiet, k); for (let n = 0; n < N; n++) { if (n % 8 === 0) { await pause(); if (!wanted()) return null; } const o = net.step(frames.subarray(n * 50, n * 50 + 50), n < lead || n % 2 === 1); if (o) out.set(o.sites, (n - lead) * 45); } c.port1.close(); return out; }
if (typeof document === 'undefined' && typeof postMessage === 'function') { let net, quiet, few, job = 0; onmessage = async ({ data: q }) => { try { if (q.buffer) { net = await createEncoder(q.meta, q.buffer); quiet = q.meta.quiet; few = !!q.meta.contexts; postMessage({ ready: true }); } else if (q.run) { job = q.run; const v = await runPart(net, quiet, q, () => job === q.run); if (v) postMessage({ run: q.run, at: q.at, v }, [v.buffer]); } else if (q.settle) { job = 0; net.settle(quiet, q.k); } else { const a = answer(net.step(q.level), few); postMessage({ n: q.n, a, tag: q.tag }, [a.buffer]); } } catch (e) { postMessage({ failed: String(e) }); } }; }
// Between two frames that were worked out, the average of the two
export const between = v => { const N = v.length / 45; for (let n = 1; n < N; n += 2) for (let j = 0; j < 45; j++) v[n * 45 + j] = n + 1 < N ? (v[(n - 1) * 45 + j] + v[(n + 1) * 45 + j]) / 2 : v[(n - 1) * 45 + j]; return v; };
const MEMORY = 24;   // frames that the network looks back
export async function openEncoder(meta, buffer) {   // step(level, n) answers through `heard(n, activity)`. run(frames, k, then) puts a whole recording through one context
  const self_ = { heard: null }; let job = 0, gather = null;
  const start = async () => { const w = new Worker(import.meta.url, { type: 'module' }); await new Promise((ok, no) => { const late = setTimeout(no, 6000); w.onerror = no; w.onmessage = ({ data }) => { clearTimeout(late); data.ready ? ok() : no(); }; w.postMessage({ meta, buffer }); }); w.onmessage = ({ data }) => { if (data.a) self_.heard?.(data.n, data.a, data.tag); else if (data.run === job) gather?.(data); }; return w; };
  try {
    const w = await start(); let team = null; const help = Math.max(1, Math.min(4, Math.floor((navigator.hardwareConcurrency || 2) / 2)));
    return Object.assign(self_, { step: (level, n, tag) => w.postMessage({ level: Float32Array.from(level), n, tag }), settle: k => w.postMessage({ settle: true, k }), run: async (frames, k, then) => {
      const mine = ++job, all = await (team ||= Promise.all([w, ...Array.from({ length: help - 1 }, () => start().catch(() => null))]).then(v => v.filter(Boolean))); if (job !== mine) return; const N = frames.length / 50, out = new Float32Array(N * 45), cut = p => p === all.length ? N : Math.floor(N * p / all.length / 2) * 2; let left = all.length;
      gather = d => { out.set(d.v, d.at * 45); if (!--left) then(between(out)); }; all.forEach((v, p) => { const at = cut(p), from = Math.max(0, at - MEMORY); v.postMessage({ run: mine, k, at, lead: at - from, frames: frames.slice(from * 50, cut(p + 1) * 50) }); });
    } });
  } catch { const net = await createEncoder(meta, buffer); return Object.assign(self_, { step: (level, n, tag) => self_.heard?.(n, answer(net.step(level), !!meta.contexts), tag), settle: k => net.settle(meta.quiet, k), run: (frames, k, then) => { const mine = ++job; runPart(net, meta.quiet, { frames, k, lead: 0 }, () => job === mine).then(v => { if (v) then(between(v)); }); } }); }
}

// Sound to the network's input. `sample(t)` gives the sound at t seconds; the window is centered on t.
export function createEar() {
  const mel = h => 2595 * Math.log10(1 + h / 700), hertz = m => 700 * (10 ** (m / 2595) - 1), edge = [...Array(52)].map((_, i) => hertz(mel(20) + (mel(8000) - mel(20)) * i / 51)), bank = [], hann = Float32Array.from({ length: SIZE }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / SIZE));
  for (let b = 0; b < 50; b++) for (let k = 0; k <= SIZE / 2; k++) { const f = k * RATE / SIZE, w = Math.min((f - edge[b]) / (edge[b + 1] - edge[b]), (edge[b + 2] - f) / (edge[b + 2] - edge[b + 1])); if (w > 0) bank.push([b, k, w]); }
  const re = new Float64Array(SIZE), im = new Float64Array(SIZE), turn = [...Array(SIZE / 2)].map((_, i) => [Math.cos(2 * Math.PI * i / SIZE), -Math.sin(2 * Math.PI * i / SIZE)]), flip = Uint16Array.from({ length: SIZE }, (_, i) => { let r = 0; for (let b = 0; b < 10; b++) r |= (i >> b & 1) << (9 - b); return r; });
  return (sample, t, out = new Float64Array(50)) => {   // power in each band, in 16-bit units
    for (let i = 0; i < SIZE; i++) { re[flip[i]] = sample(t + (i - SIZE / 2) / RATE) * 32768 * hann[i]; im[i] = 0; }
    for (let m = 2; m <= SIZE; m *= 2) for (let j = 0, h = m / 2, q = SIZE / m; j < h; j++) { const [c, s] = turn[j * q]; for (let a = j; a < SIZE; a += m) { const b = a + h, x = re[b] * c - im[b] * s, y = re[b] * s + im[b] * c; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; } }
    out.fill(0); for (const [b, k, w] of bank) out[b] += w * (re[k] * re[k] + im[k] * im[k]); return out;
  };
}
