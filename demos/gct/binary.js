// Some network stacks unpack .gz responses before returning their bytes.
// Inspect the data itself so each surface and weight matrix is inflated once.
export async function loadBinary(path, options) {
  const response = await fetch(path, options);
  if (!response.ok) throw Error(`Could not load ${path} (HTTP ${response.status}).`);
  const bytes = await response.arrayBuffer();
  const header = new Uint8Array(bytes, 0, 2);
  if (header[0] !== 0x1f || header[1] !== 0x8b) return bytes;
  try {
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    return await new Response(stream).arrayBuffer();
  } catch (error) {
    // Reuse the download if the browser lacks a working gzip stream.
    // All three exports are under 10 MB inflated. Reject a truncated file
    // whose last four bytes would request an oversized output buffer.
    const size = new DataView(bytes).getUint32(bytes.byteLength - 4, true);
    if (!size || size > 10_000_000) throw error;
    const { gunzipSync } = await import('./vendor/fflate.js');
    const output = gunzipSync(new Uint8Array(bytes));
    if (output.byteLength !== size) throw error;
    return output.buffer;
  }
}
