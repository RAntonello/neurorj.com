// One day, one dot per second. The same dots stand in recording order, one column for each two-minute clip, or on the
// context map. They take their color from speech, behavior, or how each aspect of the receptive field changes there.
export const MODE = { speech: 0, behavior: 1, gain: 2, rate: 3, freq: 4, shape: 5, most: 6 };
const PALE = '#d6d2d9', NONE = '#d3cfd6', MID = '#dcd6e1', DARK = '#33313b', rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255);

const VERTEX = `
precision highp float;
attribute vec2 aCell, aXY; attribute vec4 aF, aS;
uniform vec2 uView; uniform float uNear, uLit2, uSwap, uDpr, uGo, uA, uB, uMix, uLit, uLitBy, uScale, uAlpha, uShift, uEven, uGrow, uNight, uReveal; uniform vec2 uPause;
uniform vec4 uDay, uGrid, uDay2, uGrid2, uMap; uniform vec3 uBehavior[6]; uniform vec3 uAspect[4]; uniform vec3 uBlue, uPale, uMid, uDark;
varying vec4 vC; varying float vR;
vec4 tone(float m) {
  if (m < .5) return aF.y > .5 && aF.y < 1.5 ? vec4(uBlue, 1.) : vec4(uPale, 1.);
  if (m < 1.5) return aF.x < 4.5 ? vec4(uBehavior[int(aF.x)], 1.) : vec4(uPale, .75);
  if (m < 5.5) { int k = int(m - 1.5); float s = k == 0 ? aS.x : k == 1 ? aS.y : k == 2 ? aS.z : aS.w; vec3 c = uAspect[0]; if (k == 1) c = uAspect[1]; if (k == 2) c = uAspect[2]; if (k == 3) c = uAspect[3];
    if (s < -1.5) return vec4(uPale, .13); return vec4(s > 0. ? mix(uMid, c, s) : mix(uMid, uDark, -s), 1.); }
  if (aF.z < .5) return vec4(uPale, 0.); if (aF.z > 4.5) return vec4(uMid * .95, 1.); return vec4(uAspect[int(aF.z - .5)], 1.);
}
vec3 inDay(vec4 d, vec4 g, float pause) { float l = floor(aCell.x / g.x); return vec3(d.x + (aCell.x - l * g.x + .5) * d.z + step(uNight - .5, aCell.x) * pause, d.y + l * (g.z * d.w + g.w) + (aCell.y - g.y + .5) * d.w, step(g.y - .5, aCell.y) * step(aCell.y, g.y + g.z - .5)); }
void main() {
  vec3 q = mix(inDay(uDay, uGrid, uPause.x), inDay(uDay2, uGrid2, uPause.y), uShift); vec2 map = uMap.xy + aXY * uMap.zw, d = map - q.xy;
  float e = clamp(uGo * 1.55 - aF.w * .55, 0., 1.); e = e < .5 ? 4. * e * e * e : 1. - pow(-2. * e + 2., 3.) * .5;
  vec2 p = mix(q.xy, map, e) + vec2(-d.y, d.x) * sin(3.14159 * e) * (aF.w - .5) * .22;
  float seen = 1. - smoothstep(uReveal - 6., uReveal, aCell.x); vC = mix(tone(uA), tone(uB), uMix); vC.rgb = mix(uPale, vC.rgb, seen); vC.a *= mix(q.z, 1., e);
  float pitch = mix(min(uDay.z, uDay.w * 1.6), min(uDay2.z, uDay2.w * 1.6), uShift), spoken = aF.y > .5 && aF.y < 1.5 ? mix(.42, 1., seen) : .42, named = aF.x < 4.5 && abs(aF.x - 2.) > .5 ? 1. : 0.;
  float byBehavior = (uA > .5 && uA < 1.5 ? 1. - uMix : 0.) + (uB > .5 && uB < 1.5 ? uMix : 0.);
  float size = mix(max(pitch * mix(spoken, .92, uEven) * uGrow, .8), uScale * mix(1., mix(.92, 1.75, named), byBehavior), e);
  if (uLit > -.5) { float on = mix(abs(aF.x - uLit) < uNear ? 1. : 0., abs(aF.x - uLit2) < uNear ? 1. : 0., uSwap); vC.a *= mix(1., mix(.2, 1., on), uLitBy); vC.rgb = mix(vC.rgb, uPale, uLitBy * (1. - on) * .75); size *= mix(1., mix(.9, uNear < .3 ? 1.8 : 1.2, on), uLitBy); }
  vC.a *= uAlpha; vR = size * uDpr * .5; gl_PointSize = size * uDpr + 1.5; vec2 c = p / uView * 2. - 1.; gl_Position = vec4(c.x, -c.y, 0., 1.);
}`;
const FRAGMENT = `precision mediump float; varying vec4 vC; varying float vR;
void main() { float d = length(gl_PointCoord - .5) * (vR * 2. + 1.5), a = vC.a * clamp(vR + .5 - d, 0., 1.); gl_FragColor = vec4(vC.rgb * a, a); }`;

export function createDots(canvas, day, colors) {
  const n = day.x.length, order = [...Array(n).keys()].sort((a, b) => (day.layer[a] - day.layer[b]) || a - b);   // rarer behaviors on top
  const gl = canvas.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: true });
  if (!gl) return plainDots(canvas, day, colors, order);
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) { const s = gl.createShader(type); gl.shaderSource(s, source); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)); gl.attachShader(program, s); }
  gl.linkProgram(program); gl.useProgram(program);
  const F = 12, buffer = new Float32Array(n * F); order.forEach((i, k) => buffer.set([day.col[i], day.row[i], day.x[i], day.y[i], day.label[i] + day.sure[i] * .25, day.speech[i], day.most[i], (Math.sin(i * 12.9898) * 43758.5453 % 1 + 1) % 1, day.gain[i], day.rate[i], day.freq[i], day.shape[i]], k * F));
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, buffer, gl.STATIC_DRAW);
  let at = 0; for (const [name, size] of [['aCell', 2], ['aXY', 2], ['aF', 4], ['aS', 4]]) { const l = gl.getAttribLocation(program, name); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, F * 4, at * 4); at += size; }
  const U = {}, u = name => U[name] ??= gl.getUniformLocation(program, name), one = (name, v) => gl.uniform1f(u(name), v), four = (name, ...v) => gl.uniform4f(u(name), ...v);
  gl.uniform3fv(u('uBehavior'), [...colors.behavior, NONE].flatMap(rgb)); gl.uniform3fv(u('uAspect'), colors.aspect.flatMap(rgb)); for (const [k, c] of [['uBlue', colors.sound], ['uPale', PALE], ['uMid', MID], ['uDark', DARK]]) gl.uniform3fv(u(k), rgb(c));
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0); let clean = false;
  return { draw(s, W, H, dpr) {
    if (!s || s.alpha <= .003) { if (!clean) { gl.clear(gl.COLOR_BUFFER_BIT); clean = true; } return; }
    clean = false; gl.viewport(0, 0, canvas.width, canvas.height); gl.clear(gl.COLOR_BUFFER_BIT); gl.uniform2f(u('uView'), W, H);
    const D = s.day, E = s.day2 || D; gl.uniform2f(u('uPause'), D.pause || 0, E.pause || 0); four('uDay', D.x, D.y, D.px, D.py); four('uGrid', D.per, D.first, D.rows, D.gap); four('uDay2', E.x, E.y, E.px, E.py); four('uGrid2', E.per, E.first, E.rows, E.gap); four('uMap', s.map.x, s.map.y, s.map.w, s.map.h);
    for (const [k, v] of [['uDpr', dpr], ['uShift', s.shift ?? 0], ['uNight', s.night ?? 1e4], ['uReveal', s.reveal ?? 1e4], ['uEven', s.even ?? 0], ['uGrow', s.grow ?? 1], ['uGo', s.go], ['uA', s.a], ['uB', s.b], ['uMix', s.mix], ['uLit', s.strict ? s.lit + .25 : s.lit ?? -1], ['uLit2', s.strict ? (s.lit2 ?? s.lit) + .25 : s.lit2 ?? s.lit ?? -1], ['uSwap', s.swap ?? 0], ['uNear', s.strict ? .1 : .5], ['uLitBy', s.litBy ?? 0], ['uScale', s.size], ['uAlpha', s.alpha]]) one(k, v); gl.drawArrays(gl.POINTS, 0, n);
  } };
}

// Without WebGL the dots are drawn one by one. Slower, but nothing is missing.
function plainDots(canvas, day, colors, order) {
  const ctx = canvas.getContext('2d'), css = c => `rgb(${c.map(v => Math.round(v * 255)).join()})`, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), lerp = (a, b, t) => a + (b - a) * t;
  const pal = colors.behavior.map(rgb), asp = colors.aspect.map(rgb), pale = rgb(PALE), mid = rgb(MID), dark = rgb(DARK), blue = rgb(colors.sound), keys = ['gain', 'rate', 'freq', 'shape'];
  const tone = (i, m) => m === 0 ? (day.speech[i] === 1 ? blue : pale) : m === 1 ? (day.label[i] < 5 ? pal[day.label[i]] : pale) : m < 6 ? (s => s < -1.5 ? pale : s > 0 ? mix(mid, asp[m - 2], s) : mix(mid, dark, -s))(day[keys[m - 2]][i]) : day.most[i] > 0 && day.most[i] < 5 ? asp[day.most[i] - 1] : mid;
  const cell = (g, i) => { const l = Math.floor(day.col[i] / g.per); return [g.x + (day.col[i] - l * g.per + .5) * g.px + (day.col[i] >= day.night ? g.pause || 0 : 0), g.y + l * (g.rows * g.py + g.gap) + (day.row[i] - g.first + .5) * g.py]; }; let last = '';
  return { still: true, draw(s, W, H, dpr) {
    const key = s && s.alpha > .003 ? JSON.stringify(s) + W + H + canvas.cleared : 'none'; if (key === last) return; last = key; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H); if (key === 'none') return;
    const D = s.day, E = s.day2 || D, t = s.shift ?? 0, e = s.go < .5 ? 4 * s.go ** 3 : 1 - (-2 * s.go + 2) ** 3 / 2, pitch = lerp(D.px, E.px, t);
    for (const i of order) { if (e < .5 && (day.row[i] < D.first || day.row[i] >= D.first + D.rows) || (s.b === 6 && s.mix > .5 && !day.most[i])) continue; const a = cell(D, i), b = cell(E, i), dx = lerp(a[0], b[0], t), dy = lerp(a[1], b[1], t), x = lerp(dx, s.map.x + day.x[i] * s.map.w, e), y = lerp(dy, s.map.y + day.y[i] * s.map.h, e), r = Math.max(.8, e < .5 ? pitch * (s.even || day.speech[i] === 1 ? .95 : .42) : s.size), off = s.lit >= 0 && s.litBy > .5 && (day.label[i] !== ((s.swap ?? 0) > .5 ? s.lit2 : s.lit) || (s.strict && !day.sure[i])); ctx.globalAlpha = s.alpha * (off ? .2 : 1); ctx.fillStyle = css(mix(tone(i, s.a), tone(i, s.b), s.mix)); ctx.fillRect(x - r / 2, y - r / 2, r, r); }
    ctx.globalAlpha = 1;
  } };
}
