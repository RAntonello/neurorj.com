// The reader's microphone, analyzed in the page into what the model takes in: thirty times a second, the sound level in fifty frequency bands.
// Nothing is stored beyond a few seconds, and nothing is sent.
import { createEar, HOP } from './encoder.js';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), dB = v => 10 * Math.log10(v + 1e-10);
export const canListen = () => !!(navigator.mediaDevices?.getUserMedia && (window.AudioContext || window.webkitAudioContext));
export const excuseFor = e => e.name === 'NotFoundError' ? 'No microphone was found.' : e.name === 'NotAllowedError' || e.name === 'SecurityError' ? 'Your browser is blocking the microphone.' : 'The microphone did not start.';

// `meta` describes the participant's room. `ended` is called if the microphone is unplugged. `wanted()` says whether the reader still waits for it.
export async function openMicrophone(meta, wanted, ended) {
  let ac, stream; const quit = () => { stream?.getTracks().forEach(t => t.stop()); ac?.close().catch(() => {}); };
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)(); stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); const room = await meta; await ac.resume(); if (!wanted()) { quit(); return null; }
    const node = ac.createAnalyser(), mute = ac.createGain(); node.fftSize = 16384; mute.gain.value = 0; ac.createMediaStreamSource(stream).connect(node); node.connect(mute).connect(ac.destination); stream.getTracks()[0].addEventListener('ended', ended);
    return capture(ac, node, room, quit);
  } catch (e) { quit(); throw e; }
}
function capture(ac, node, meta, quit) {
  const mic = { ac, quit, meta, buf: new Float32Array(node.fftSize), from: ac.currentTime + .03, n: 0, heard: [], known: 0, gain: null, level: 0 }, ear = createEar(), power = new Float64Array(50);
  // How loud the reader sounds to the model. Loud moments are brought to the loudness of clear speech in the participant's room, and a silent room stays silent.
  function loudness(p, floor) {
    const h = mic.heard; h.push(p); if (h.length > 300) h.shift(); const loud = [...h].sort((a, b) => a - b)[Math.floor(h.length * .95)], most = clamp(78 - floor, -30, 60); mic.gain ??= most; const want = loud - floor > 9 ? Math.min(most, mic.meta.level - loud) : Math.min(most, mic.gain); mic.gain += (want - mic.gain) * (want < mic.gain ? .3 : .06); if (p + mic.gain > 107) mic.gain = 107 - p; return mic.gain;
  }
  // The steady noise of this microphone and room: in each band, the level that is passed nine tenths of the time over the last eight seconds. What does not rise above it is left out.
  function clear(P) {
    let all = 0, noise = 0; for (let b = 0; b < 50; b++) all += P[b]; if (all < 1) return null;   // not even noise: the microphone has not started yet
    const N = 240, past = mic.past ||= [...Array(50)].map(() => new Float32Array(N)), k = mic.known++; for (let b = 0; b < 50; b++) past[b][k % N] = dB(P[b]); if (k < 12 || k % 4 === 0) mic.floor = past.map(v => { const o = v.slice(0, Math.min(k + 1, N)).sort(); return 10 ** (o[Math.floor(o.length * .1)] / 10); });
    if (k < 9) return null;   // the first moments only serve to learn the noise
    all = 0; for (let b = 0; b < 50; b++) { noise += mic.floor[b]; P[b] = Math.max(0, P[b] - 4 * mic.floor[b]); all += P[b]; } return [dB(all / 50), dB(noise / 50)];
  }
  // Hands over every new thirtieth of a second: its number, the level in each band, and its picture. A moment that was missed comes as null.
  mic.hear = each => {
    const end = mic.ac.currentTime, rate = mic.ac.sampleRate, N = mic.buf.length; if (mic.from + mic.n * HOP + .02 > end) return; node.getFloatTimeDomainData(mic.buf); const x = mic.buf, first = Math.ceil((end - N / rate - mic.from + .03) / HOP); for (; mic.n < first; mic.n++) each(mic.n, null);   // the page was busy for too long
    const sample = t => { const q = N - (end - t) * rate, i = Math.floor(q), f = q - i; if (i < 1 || i > N - 3) return 0; const a = x[i - 1], b = x[i], c = x[i + 1], d = x[i + 2]; return b + .5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a))); };
    for (let done = 0; done < 5 && mic.from + mic.n * HOP + .015 < end; done++, mic.n++) {
      ear(sample, mic.from + mic.n * HOP, power); const c = clear(power), g = c ? loudness(...c) : -200, q = mic.meta.quiet, s = new Float32Array(25), db = new Float64Array(50); let above = 0;
      for (let b = 0; b < 50; b++) { db[b] = dB(power[b] * 10 ** (g / 10) + 10 ** (q[b] / 10)); const v = clamp((db[b] - q[b]) / mic.meta.range); s[b >> 1] += v / 2; above += v / 50; } mic.level += (above - mic.level) * (above > mic.level ? .5 : .15);
      each(mic.n, db, s, above);
    }
  };
  return mic;
}
