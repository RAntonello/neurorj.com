// Fine curves and dots drawn by the graphics card, so that thousands can move at once. Each frame is collected with
// line() and dot(), then shown with flush().
const LINE = [`#version 300 es
precision highp float;
in vec2 aAt; in vec4 aEnds, aInk; in float aDown; uniform vec2 uView; uniform float uDpr, uHalf; out vec4 vInk; out float vOff;
void main() {
  vec2 a = aEnds.xy, b = aEnds.zw, c = mix(vec2((a.x + b.x) * .5, a.y), vec2(a.x, mix(a.y, b.y, .45)), aDown), d = mix(vec2((a.x + b.x) * .5, b.y), vec2(b.x, mix(a.y, b.y, .55)), aDown);
  float t = aAt.x, u = 1. - t; vec2 p = u * u * u * a + 3. * u * u * t * c + 3. * u * t * t * d + t * t * t * b, v = u * u * (c - a) + 2. * u * t * (d - c) + t * t * (b - d);
  vOff = aAt.y * (uHalf + 1.); vec2 q = (p * uDpr + normalize(vec2(-v.y, v.x) + 1e-6) * vOff) / uView * 2. - 1.; vInk = aInk; gl_Position = vec4(q.x, -q.y, 0., 1.);
}`, `#version 300 es
precision highp float; in vec4 vInk; in float vOff; uniform float uHalf; out vec4 ink; void main() { float a = vInk.a * clamp(uHalf + .5 - abs(vOff), 0., 1.); ink = vec4(vInk.rgb * a, a); }`];
const DOT = [`#version 300 es
precision highp float;
in vec3 aDot; in vec4 aInk; uniform vec2 uView; uniform float uDpr; out vec4 vInk; out float vR;
void main() { vInk = aInk; vR = aDot.z * uDpr; gl_PointSize = 2. * vR + 2.; vec2 q = aDot.xy * uDpr / uView * 2. - 1.; gl_Position = vec4(q.x, -q.y, 0., 1.); }`, `#version 300 es
precision mediump float; in vec4 vInk; in float vR; out vec4 ink; void main() { float a = vInk.a * clamp(vR + .5 - length(gl_PointCoord - .5) * (2. * vR + 2.), 0., 1.); ink = vec4(vInk.rgb * a, a); }`];
const STEPS = 22, known = new Map(), rgb = c => { let v = known.get(c); if (!v) known.set(c, v = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255)); return v; };

export function createThreads(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true }); if (!gl) return null;   // the caller then draws on its own canvas
  const build = parts => { const p = gl.createProgram(); parts.forEach((source, i) => { const s = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER); gl.shaderSource(s, source); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); }); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); return p; };
  const line = build(LINE), dot = build(DOT), uniform = (p, n) => gl.getUniformLocation(p, n), LU = ['uView', 'uDpr', 'uHalf'].map(n => uniform(line, n)), DU = ['uView', 'uDpr'].map(n => uniform(dot, n));
  const attach = (p, buffer, stride, list, each) => { gl.bindBuffer(gl.ARRAY_BUFFER, buffer); let at = 0; for (const [n, size] of list) { const l = gl.getAttribLocation(p, n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, stride * 4, at * 4); if (each) gl.vertexAttribDivisor(l, 1); at += size; } };
  const strip = new Float32Array((STEPS + 1) * 4); for (let i = 0; i <= STEPS; i++) strip.set([i / STEPS, -1, i / STEPS, 1], i * 4);
  const lineSpace = gl.createVertexArray(), lineData = gl.createBuffer(), dotSpace = gl.createVertexArray(), dotData = gl.createBuffer(), still = gl.createBuffer(); gl.bindVertexArray(lineSpace); gl.bindBuffer(gl.ARRAY_BUFFER, still); gl.bufferData(gl.ARRAY_BUFFER, strip, gl.STATIC_DRAW); attach(line, still, 2, [['aAt', 2]]); attach(line, lineData, 9, [['aEnds', 4], ['aInk', 4], ['aDown', 1]], true);
  gl.bindVertexArray(dotSpace); attach(dot, dotData, 7, [['aDot', 3], ['aInk', 4]]); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0);
  let L = new Float32Array(9 * 2400), D = new Float32Array(7 * 1600), nl = 0, nd = 0, width = .7, clean = false; const grow = a => { const b = new Float32Array(a.length * 2); b.set(a); return b; };
  return {
    line(x0, y0, x1, y1, color, a, down, w) { if ((nl + 1) * 9 > L.length) L = grow(L); const [r, g, b] = rgb(color), o = nl++ * 9; L[o] = x0; L[o + 1] = y0; L[o + 2] = x1; L[o + 3] = y1; L[o + 4] = r; L[o + 5] = g; L[o + 6] = b; L[o + 7] = a; L[o + 8] = down ? 1 : 0; width = w; },
    dot(x, y, radius, color, a) { if ((nd + 1) * 7 > D.length) D = grow(D); const [r, g, b] = rgb(color), o = nd++ * 7; D[o] = x; D[o + 1] = y; D[o + 2] = radius; D[o + 3] = r; D[o + 4] = g; D[o + 5] = b; D[o + 6] = a; },
    flush(dpr) {
      if (!nl && !nd) { if (!clean) gl.clear(gl.COLOR_BUFFER_BIT); clean = true; return; } clean = false; gl.viewport(0, 0, canvas.width, canvas.height); gl.clear(gl.COLOR_BUFFER_BIT);
      if (nl) { gl.useProgram(line); gl.bindVertexArray(lineSpace); gl.bindBuffer(gl.ARRAY_BUFFER, lineData); gl.bufferData(gl.ARRAY_BUFFER, L.subarray(0, nl * 9), gl.DYNAMIC_DRAW); gl.uniform2f(LU[0], canvas.width, canvas.height); gl.uniform1f(LU[1], dpr); gl.uniform1f(LU[2], width * dpr / 2); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (STEPS + 1) * 2, nl); }
      if (nd) { gl.useProgram(dot); gl.bindVertexArray(dotSpace); gl.bindBuffer(gl.ARRAY_BUFFER, dotData); gl.bufferData(gl.ARRAY_BUFFER, D.subarray(0, nd * 7), gl.DYNAMIC_DRAW); gl.uniform2f(DU[0], canvas.width, canvas.height); gl.uniform1f(DU[1], dpr); gl.drawArrays(gl.POINTS, 0, nd); } nl = nd = 0;
    }
  };
}
