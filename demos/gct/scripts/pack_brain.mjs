// Build the tutorial's small, browser-ready copies of the archived model data.
// Run after changing the surfaces, display kernel, predictions or corpus.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import { MeshoptEncoder as encoder } from 'meshoptimizer';

const root = new URL('../', import.meta.url);
const json = file => JSON.parse(readFileSync(new URL(file, root)));
const read = name => Uint8Array.from(gunzipSync(readFileSync(new URL(name + '.bin.gz', root)))).buffer;
const bytes = array => new Uint8Array(array.buffer, array.byteOffset, array.byteLength);
function save(name, ...fields) {
  const data = gzipSync(Buffer.concat(fields.map(bytes)), { level: 9 });
  writeFileSync(new URL('assets/' + name + '.bin.gz', root), data);
  console.log(name, data.byteLength, 'bytes');
}

const pial = read('brain-surface'), unfold = read('brain-unfold'), blend = read('surface-blend');
const { vertices: n, leftVertices, flatTriangles } = json('brain-unfold.json');
const { corr, corrMin, patchCount } = json('predictions.json');
const paragraph = json('paragraph-prediction.json');
assert.deepEqual(paragraph.corr, corr);
assert.equal(paragraph.corrMin, corrMin);
const [magic, vertices, count, patches] = new Uint32Array(pial, 0, 4);
assert.deepEqual([magic, vertices, patches], [0x47435433, n, patchCount]);
assert.deepEqual([...new Uint32Array(unfold, 0, 4)], [0x47435455, n, flatTriangles * 3, leftVertices]);
assert.deepEqual([...new Uint32Array(blend, 0, 3)], [0x47435453, n, 4]);
const pos = new Float32Array(pial, 16, 3 * n);
const faces = new Uint32Array(pial, 16 + 12 * n, count);
const shade = new Float32Array(pial, pial.byteLength - 4 * n);
const inflated = new Float32Array(unfold, 16, 3 * n);
const flat = new Float32Array(unfold, 16 + 12 * n, 3 * n);
const roi = new Uint8Array(unfold, 16 + 24 * n, n);
const flatFaces = new Uint32Array(unfold, unfold.byteLength - flatTriangles * 12);
const ids = new Uint16Array(blend, 16, 4 * n);
const weights = new Uint16Array(blend, 16 + 8 * n, 4 * n);

// The cut map uses the same faces minus the medial wall and seams. Check
// every triangle before replacing its second index buffer with one bit per vertex.
const onMap = new Uint8Array(n);
for (const index of flatFaces) onMap[index] = 1;
let next = 0;
for (let i = 0; i < count; i += 3) {
  if (!onMap[faces[i]] || !onMap[faces[i + 1]] || !onMap[faces[i + 2]]) continue;
  for (let j = 0; j < 3; j++) assert.equal(faces[i + j], flatFaces[next++]);
}
assert.equal(next, flatFaces.length);

// Reorder within each hemisphere for compression. The feedback view relies
// on all left-hemisphere vertices preceding all right-hemisphere vertices.
await encoder.ready;
const order = new Uint32Array(n);
const split = faces.findIndex(i => i >= leftVertices);
assert.equal(split % 3, 0);
function reorder(part, offset, size) {
  for (let i = 0; i < part.length; i++) {
    assert.ok(part[i] >= offset && part[i] < offset + size);
    part[i] -= offset;
  }
  const [remap, used] = encoder.reorderMesh(part, true, true);
  assert.equal(used, size);
  for (let i = 0; i < size; i++) order[i + offset] = remap[i] + offset;
  for (let i = 0; i < part.length; i++) part[i] += offset;
}
reorder(faces.subarray(0, split), 0, leftVertices);
reorder(faces.subarray(split), leftVertices, n - leftVertices);

function fixed(value, scale) {
  const code = Math.round(value * scale);
  assert.ok(code >= -32768 && code <= 32767);
  return code;
}
const surface = new Int16Array(n * 4), morphs = new Int16Array(n * 6);
const packedIds = new Uint16Array(n * 4), packedWeights = new Uint16Array(n * 4);
for (let i = 0; i < n; i++) {
  const dst = order[i];
  for (let j = 0; j < 3; j++) {
    surface[dst * 4 + j] = fixed(pos[i * 3 + j], 256);
    morphs[dst * 6 + j] = fixed(inflated[i * 3 + j], 256);
    morphs[dst * 6 + 3 + j] = fixed(flat[i * 3 + j], 128);
  }
  surface[dst * 4 + 3] = Math.round(shade[i] * 255) | (onMap[i] << 8) | (roi[i] << 9);
  // Both shaders always read zero from unreliable patches. Keep each
  // surviving weight bit-for-bit, without renormalizing its neighbours.
  for (let j = 0; j < 4; j++) {
    const id = ids[i * 4 + j];
    if (corr[id] >= corrMin) {
      packedIds[dst * 4 + j] = id;
      packedWeights[dst * 4 + j] = weights[i * 4 + j];
    }
  }
}
const indices = encoder.encodeIndexBuffer(bytes(faces), count, 4);
const positions = encoder.encodeVertexBufferLevel(bytes(surface), n, 8, 3);
save('brain-model', new Uint32Array([0x47435431, n, count, indices.length]), packedIds, packedWeights, indices, positions);
save('brain-morphs', new Uint32Array([0x47435432, n]), encoder.encodeVertexBufferLevel(bytes(morphs), n, 12, 3));

// The list only needs each RSC score. Leave the full 800-patch predictions
// in the research export so sorting doesn't wait on the 3D visualization.
const snippets = json('corpus-predictions.json').snippets.map(({ id, text, rscScore }) => ({ id, text, rscScore }));
writeFileSync(new URL('assets/corpus-scores.json', root), JSON.stringify({ snippets }) + '\n');
