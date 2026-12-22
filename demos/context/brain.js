// The average left hemisphere, drawn in three dimensions so that it can turn a little. Without WebGL the page shows a picture of it instead.
// Coordinates are MNI152 millimeters. At rest the view is exactly the picture's, so everything placed on one also fits the other.
const VERTEX = `#version 300 es
precision highp float; layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aO;
uniform vec3 uLow, uHigh, uMid; uniform vec2 uTurn; uniform vec4 uFrame; out vec3 vN; out vec2 vO;
void main() {
  vec3 p = mix(uLow, uHigh, aP) - uMid; float c = uTurn.x, s = uTurn.y; vec3 q = vec3(c * p.x - s * p.y, s * p.x + c * p.y, p.z) + uMid, n = vec3(c * aN.x - s * aN.y, s * aN.x + c * aN.y, aN.z);
  vN = vec3(-n.x, -n.y, n.z); vO = aO; vec2 u = vec2((uFrame.x - q.y) / uFrame.z, (uFrame.y - q.z) / uFrame.w); gl_Position = vec4(u.x * 2. - 1., 1. - u.y * 2., (q.x + 40.) / 140., 1.);
}`;
const FRAGMENT = `#version 300 es
precision highp float; in vec3 vN; in vec2 vO; out vec4 color; uniform vec2 uLook;
void main() {
  vec3 n = normalize(vN); float d = max(dot(n, normalize(vec3(.80, -.38, .46))), 0.), r = clamp(n.x, 0., 1.);
  // light, wide and narrow shadows in the folds, and darker edges, fitted to the picture
  float t = .30 + .126 * d + .099 * vO.x + .334 * vO.y - .21 * pow(1. - r, 2.4) + .107 * d * vO.x * vO.x + .013 * d * d; t = clamp((t - .8) * uLook.x + .8 + uLook.y, 0., 1.); color = vec4(t * vec3(1., .992, .988), 1.);
}`;
export function createBrain(meta, bytes, frame) {
  const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true }); if (!gl) return null; const n = meta.vertices, program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) { const s = gl.createShader(type); gl.shaderSource(s, source); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)); gl.attachShader(program, s); }
  gl.linkProgram(program); gl.useProgram(program); const u = name => gl.getUniformLocation(program, name), put = (at, data, size, type) => { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, size, type, true, 0, 0); };
  put(0, new Uint16Array(bytes, 0, n * 3), 3, gl.UNSIGNED_SHORT); put(1, new Int8Array(bytes, n * 6, n * 3), 3, gl.BYTE); put(2, new Uint8Array(bytes, n * 9, n * 2), 2, gl.UNSIGNED_BYTE);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(bytes, n * 11, meta.triangles * 6), gl.STATIC_DRAW); gl.enable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 0);
  const mid = [...meta.mid, 0]; gl.uniform3fv(u('uLow'), meta.low); gl.uniform3fv(u('uHigh'), meta.high); gl.uniform3fv(u('uMid'), mid); gl.uniform4f(u('uFrame'), frame.y, frame.z, frame.w, frame.h); const turn = u('uTurn'), look = u('uLook');
  return {
    canvas, look: [1.2, .002],
    draw(w, h, angle) { if (canvas.width < w || canvas.height < h) { canvas.width = Math.max(canvas.width, w); canvas.height = Math.max(canvas.height, h); } gl.viewport(0, canvas.height - h, w, h); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.uniform2f(turn, Math.cos(angle), Math.sin(angle)); gl.uniform2fv(look, this.look); gl.drawElements(gl.TRIANGLES, meta.triangles * 3, gl.UNSIGNED_SHORT, 0); return canvas; },
  };
}
