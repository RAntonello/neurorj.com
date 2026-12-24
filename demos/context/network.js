// The model, drawn from its own activity on fifty real seconds. Each dot is one channel of a layer, one value of the
// context, or one recording site, and it grows with its activity. Lines join a random sample of the channels.
import { landscape, resample } from './landscape.js';

const mix = (a, b, t) => a + (b - a) * t, hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), rgba = (c, a) => `rgba(${hex(c).join()},${a})`;
const blend = (a, b, t) => { const A = hex(a), B = hex(b); return '#' + A.map((v, i) => Math.round(mix(v, B[i], t)).toString(16).padStart(2, '0')).join(''); };
const packed = n => Array.from({ length: n }, (_, k) => { const r = Math.sqrt((k + .5) / n), a = k * Math.PI * (3 - Math.sqrt(5)); return [r * Math.cos(a), r * Math.sin(a)]; });   // as in a sunflower
export const SOUND = [.14, .27, .4, .53, .66, .79, .91];
const DISC = packed(128), CLOUD = packed(512); export const SECONDS = 12;   // seconds of sound in view
export const TILT = .44, SKEW = -.4;

export function createNetwork(meta, buffer, { sound: BLUE, context: ORANGE, both: PURPLE }) {
  const bytes = new Uint8Array(buffer);
  // The recording loops, so time wraps around.
  const value = (name, i, t) => { const [at, n, w] = meta.at[name], f = ((t / meta.seconds * n - .5) % n + n) % n, a = Math.floor(f), b = (a + 1) % n, k = f - a; return (bytes[at + a * w + i] * (1 - k) + bytes[at + b * w + i] * k) / 255; };

  let seed = 11; const random = () => (seed = seed * 16807 % 2147483647) / 2147483647, sample = (n, m, k) => { const o = []; for (let j = 0; j < m; j++) for (let q = 0; q < k; q++) o.push([Math.floor(random() * n), j]); return o; };
  const links = { sound: sample(44, 128, 2), one: sample(128, 128, 2), two: sample(128, 128, 2), out: sample(128, meta.sites.length, 6), video: Array.from({ length: 280 }, (_, k) => [k % 40, k * 197 % 512]) };
  // The context has two values, a scale and a shift, for every channel of the first two layers. Its left half reaches the first and its right half the second.
  const tunes = []; [...CLOUD.keys()].sort((a, b) => CLOUD[a][0] - CLOUD[b][0]).forEach((i, k) => { const layer = k < 256 ? 0 : 1; tunes.push([i, layer]); });
  const across = [...DISC.keys()].flatMap(c => [c, c]).sort((a, b) => DISC[a][0] - DISC[b][0]), reach = [0, 1].map(l => tunes.filter(t => t[1] === l).map(([i], k) => [i, across[k]]));

  // Sound as a landscape. In the strip time runs left to right. In the network it flows to the right, into the first layer.
  const heard = (n, get) => { const a = new Float32Array(n * 16), [at, len] = meta.at.sound; for (let j = 0; j < n; j++) for (let b = 0; b < 16; b++) a[j * 16 + b] = bytes[at + (get(j) % len) * 16 + b] / 255; return a; };
  const LONG = 250, flowing = resample(heard(LONG, j => LONG - 1 - j), LONG, 16, 1000, 42); let sheet = null;
  function river(w, h, dpr) {   // drawn once, then only moved
    const key = [w, h, dpr].map(v => v.toFixed(1)).join(); if (sheet?.key === key) return sheet; const long = w * ((LONG - 1) / meta.fps) / SECONDS, c = Object.assign(document.createElement('canvas'), { width: Math.ceil(long * dpr), height: Math.ceil(h * dpr) }), g = c.getContext('2d'); g.scale(dpr, dpr); landscape(g, flowing, { x: 0, y: 0, w: long, h }, { up: BLUE, down: null, levels: SOUND, lines: .6 }); return sheet = { key, c, long };
  }
  // Curves and dots go to the graphics card. Without it they are drawn here, half as many curves, grouped by strength.
  function lines(ctx, from, to, pairs, strength, color, faint, gain, { width = .7, down = false, lite = false, card = null } = {}) {
    if (card) { const fade = ctx.globalAlpha; pairs.forEach(([i, j], n) => { if (lite && n % 2) return; const a = Math.min(1, faint + gain * strength(i, j)); if (a < .012) return; const [x0, y0] = from(i), [x1, y1] = to(j); card.line(x0, y0, x1, y1, color, a * fade, down, width); }); return; }
    const groups = Array.from({ length: 25 }, () => null); pairs.forEach(([i, j], n) => { if (n % 2) return; const k = Math.round(Math.min(1, faint + gain * strength(i, j)) * 24); if (k) (groups[k] ||= []).push(from(i), to(j)); });
    ctx.lineWidth = width; groups.forEach((g, k) => { if (!g) return; ctx.beginPath(); for (let n = 0; n < g.length; n += 2) { const [x0, y0] = g[n], [x1, y1] = g[n + 1]; ctx.moveTo(x0, y0); if (down) ctx.bezierCurveTo(x0, mix(y0, y1, .45), x1, mix(y0, y1, .55), x1, y1); else ctx.bezierCurveTo(mix(x0, x1, .5), y0, mix(x0, x1, .5), y1, x1, y1); } ctx.strokeStyle = rgba(color, k / 24); ctx.stroke(); });
  }
  const shades = new Map(), shaded = (color, v) => { const q = Math.round(v * 20), key = color + q; let c = shades.get(key); if (!c) { if (shades.size > 3000) shades.clear(); shades.set(key, c = blend(blend('#ffffff', color, .25), color, q / 20)); } return c; };
  function dots(ctx, place, size, color, r0, r1, n, card) { for (let i = 0; i < n; i++) { const v = size(i), [x, y] = place(i); if (card) { card.dot(x, y, r0 + r1 * Math.sqrt(v), shaded(color, v), ctx.globalAlpha); continue; } ctx.beginPath(); ctx.arc(x, y, r0 + r1 * Math.sqrt(v), 0, 7); ctx.fillStyle = shaded(color, v); ctx.fill(); } }

  // g holds the places, k how much of the context stream is present, and sites the recording sites on the brain. When the reader plays a sound, `live` holds what the network makes of it.
  function draw(ctx, g, t, k, sites, dpr, lite, card, live) {
    const { sound: S, R, u } = g, lag = .22, tone = blend(BLUE, PURPLE, k), disc = l => i => { const [x, y] = DISC[i]; return [g.discs[l] + x * R * TILT, g.y + y * R + x * R * TILT * SKEW]; }, m = live ? live.m : 0, own = m > 0 && live.now, alone = (l, i) => own ? m < 1 ? mix(value('audio_h' + l, i, t - lag * (l + 1)), own.layers[l][i], m) : own.layers[l][i] : value('audio_h' + l, i, t - lag * (l + 1)), act = (l, i) => k > 0 ? mix(alone(l, i), value('film_h' + l, i, t - lag * (l + 1)), k) : alone(l, i), more = { lite, card, width: Math.max(.5, .7 * u) };
    const r = river(S.w, S.h, dpr), T = (t % meta.seconds + meta.seconds) % meta.seconds, x = S.x + S.w - r.long * (1 - T / ((LONG - 1) / meta.fps)); ctx.save(); ctx.beginPath(); ctx.rect(S.x, S.y, S.w, S.h); ctx.clip(); const full = ctx.globalAlpha; ctx.globalAlpha = full * (1 - m); if (m < 1) ctx.drawImage(r.c, x, S.y, r.long, S.h); ctx.globalAlpha = full * m; if (own) live.strip(ctx, S, dpr, SECONDS); ctx.globalAlpha = full; const fade = ctx.createLinearGradient(S.x, 0, S.x + S.w * .3, 0); fade.addColorStop(0, '#fff'); fade.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = fade; ctx.fillRect(S.x - 1, S.y - 1, S.w * .3, S.h + 2); ctx.restore();
    lines(ctx, i => [S.x + S.w + 2, S.y + S.h * (1 - (i + .5) / 44)], disc(0), links.sound, i => mix(value('sound', Math.min(15, i * 16 / 44 | 0), t), own ? own.sound[i * 25 / 44 | 0] : 0, m), BLUE, .04, .34, more);
    lines(ctx, disc(0), disc(1), links.one, i => act(0, i), tone, .025, .24, more); lines(ctx, disc(1), disc(2), links.two, i => act(1, i), tone, .025, .26, more); lines(ctx, disc(2), j => sites[j], links.out, i => act(2, i), tone, .025, .34, more);
    if (k > .01) {
      const C = g.context, V = g.video, cloud = i => [C.x + CLOUD[i][0] * C.rx, C.y + CLOUD[i][1] * C.ry], set = g.feature; ctx.save(); ctx.globalAlpha *= k;
      lines(ctx, i => [V.x + V.w, V.y + V.h * (i + .5) / 40], cloud, links.video, (i, j) => set(j), ORANGE, .03, .2, more); reach.forEach((pairs, l) => lines(ctx, cloud, disc(l), pairs, i => set(i), ORANGE, .03, .3, { ...more, down: true }));
      for (let n = 3; n > 0; n--) { ctx.save(); ctx.globalAlpha *= .56 - .13 * n; ctx.beginPath(); ctx.roundRect(V.x - n * 6 * u, V.y - n * 5 * u, V.w, V.h, 7 * u); ctx.fillStyle = '#fff'; ctx.fill(); ctx.strokeStyle = ORANGE; ctx.lineWidth = 1; ctx.stroke(); ctx.restore(); } g.paint(V); dots(ctx, cloud, set, ORANGE, .9 * u, 2.5 * u, 512, card); ctx.restore();
    }
    for (const l of [0, 1, 2]) dots(ctx, disc(l), i => act(l, i), tone, 1.2 * u, 4.1 * u, 128, card);
  }
  const site = (j, t, k) => mix(value('siteSound', j, t - .88), value('siteContext', j, t - .88), k), together = Float32Array.from({ length: meta.at.siteSound[1] }, (_, a) => { let s = 0; for (let j = 0; j < meta.sites.length; j++) s += bytes[meta.at.siteSound[0] + a * meta.at.siteSound[2] + j]; return s / 255 / meta.sites.length; });
  const mean = t => { const n = together.length, f = ((t / meta.seconds * n - .5) % n + n) % n, a = Math.floor(f); return mix(together[a], together[(a + 1) % n], f - a); };   // the average of the predicted responses
  return { draw, site, mean, meta };
}
