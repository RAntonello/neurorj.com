// Receptive fields and sound as contour maps. The outlines are traced from the numbers each time, so they stay sharp
// at any size and can move smoothly from one field to another.
const LEVELS = [.12, .26, .41, .56, .71, .86];
const parse = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const tint = (c, q) => `rgb(${parse(c).map(v => Math.round(255 - (255 - v) * q)).join()})`;

// Cubic resampling of an nx by ny field (first index along time, second along frequency, low first) to X by Y, high frequencies on top.
export function resample(a, nx, ny, X = 58, Y = 74, from = 0) {
  const w = t => [((-t + 2) * t - 1) * t / 2, ((3 * t - 5) * t * t + 2) / 2, ((-3 * t + 4) * t + 1) * t / 2, (t - 1) * t * t / 2], hold = (v, n) => v < 0 ? 0 : v >= n ? n - 1 : v, mid = new Float32Array(X * ny), out = new Float32Array(X * Y);
  for (let x = 0; x < X; x++) { const s = from + x / (X - 1) * (nx - 1 - from), i = Math.floor(s), k = w(s - i); for (let b = 0; b < ny; b++) mid[x * ny + b] = k[0] * a[hold(i - 1, nx) * ny + b] + k[1] * a[hold(i, nx) * ny + b] + k[2] * a[hold(i + 1, nx) * ny + b] + k[3] * a[hold(i + 2, nx) * ny + b]; }
  for (let y = 0; y < Y; y++) { const s = (1 - y / (Y - 1)) * (ny - 1), i = Math.floor(s), k = w(s - i); for (let x = 0; x < X; x++) out[y * X + x] = k[0] * mid[x * ny + hold(i - 1, ny)] + k[1] * mid[x * ny + hold(i, ny)] + k[2] * mid[x * ny + hold(i + 1, ny)] + k[3] * mid[x * ny + hold(i + 2, ny)]; }
  return { v: out, X, Y };
}
export const between = (a, b, t) => t <= 0 ? a : t >= 1 ? b : { X: a.X, Y: a.Y, v: a.v.map((v, i) => v + (b.v[i] - v) * t) };

let pad = new Float32Array(0), next = new Int32Array(0);
// Closed outlines of the region where sign * value >= level. Each cell links the edge where the region is left to the next one where it is entered.
function trace(g, sign, level, box, path, speck = box.w * box.h * .0009) {
  const { X, Y, v } = g, P = X + 2, Q = Y + 2, size = P * Q; if (pad.length < size) { pad = new Float32Array(size); next = new Int32Array(size * 2); }
  pad.fill(-9, 0, size); for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++) pad[(y + 1) * P + x + 1] = sign * v[y * X + x]; next.fill(-1, 0, size * 2);
  const starts = [];
  for (let y = 0; y < Q - 1; y++) for (let x = 0; x < P - 1; x++) {
    const o = y * P + x, a = pad[o] >= level, b = pad[o + 1] >= level, c = pad[o + P + 1] >= level, d = pad[o + P] >= level; if (a === b && b === c && c === d) continue;
    const edge = [o, size + o + 1, o + P, size + o], leave = [a && !b, b && !c, c && !d, d && !a], enter = [!a && b, !b && c, !c && d, !d && a];
    for (let k = 0; k < 4; k++) if (leave[k]) for (let j = 1; j < 4; j++) if (enter[(k + j) % 4]) { next[edge[k]] = edge[(k + j) % 4]; starts.push(edge[k]); break; }
  }
  const sx = box.w / (X - 1), sy = box.h / (Y - 1), point = e => { const vertical = e >= size, o = vertical ? e - size : e, x = o % P, y = (o / P) | 0, p = pad[o], q = pad[vertical ? o + P : o + 1], t = (level - p) / (q - p); return [box.x + (x - 1 + (vertical ? 0 : t)) * sx, box.y + (y - 1 + (vertical ? t : 0)) * sy]; };
  for (const s of starts) {
    if (next[s] < 0) continue; const ring = []; let e = s; while (e >= 0 && next[e] >= 0) { ring.push(point(e)); const n = next[e]; next[e] = -1; e = n; } if (ring.length < 4) continue; let area = 0; for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length]; area += p[0] * q[1] - q[0] * p[1]; } if (Math.abs(area) < speck) continue;   // specks too small to mean anything
    const m = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; let c = m(ring.at(-1), ring[0]); path.moveTo(...c); ring.forEach((p, i) => { c = m(p, ring[(i + 1) % ring.length]); path.quadraticCurveTo(p[0], p[1], c[0], c[1]); }); path.closePath();
  }
}
const kept = new Map();
export function landscape(ctx, g, box, { up = '#8442a3', down = '#47525f', a = 1, levels = LEVELS, key = null, lines = .75, dim = 1, outline = null, speck } = {}) {
  if (a <= .01) return; const id = key && `${key}|${box.x.toFixed(1)}|${box.y.toFixed(1)}|${box.w.toFixed(1)}|${box.h.toFixed(1)}`; let paths = id && kept.get(id);
  if (!paths) { paths = []; for (const [sign, color] of [[1, up], [-1, down]]) if (color) levels.forEach((l, i) => { const p = new Path2D(); trace(g, sign, l, box, p, speck); paths.push([p, color, .13 + .82 * i / (levels.length - 1)]); }); if (id) { if (kept.size > 60) kept.delete(kept.keys().next().value); kept.set(id, paths); } }
  ctx.save(); ctx.globalAlpha *= a; ctx.beginPath(); ctx.rect(box.x, box.y, box.w, box.h); ctx.clip();
  for (const [p, color, q] of paths) { if (outline) { ctx.strokeStyle = outline; ctx.lineWidth = lines; ctx.stroke(p); continue; } ctx.fillStyle = tint(color, q * dim); ctx.fill(p, 'evenodd'); if (lines) { ctx.strokeStyle = tint(color, .5 + q * .45); ctx.lineWidth = lines; ctx.stroke(p); } } ctx.restore();
}
