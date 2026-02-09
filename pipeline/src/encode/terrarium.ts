/**
 * Terrarium elevation encoding.
 *
 * Encoding: v = height + 32768
 *   r = floor(v / 256)
 *   g = floor(v % 256)
 *   b = floor(frac(v) * 256)
 *   a = 255
 *
 * Decoding (must match cesium-martini's mapzen.worker.ts):
 *   height = r * 256 + g + b / 256 - 32768
 *
 * Range: -32768 to +32767 meters (more than enough for Earth's surface).
 */

/**
 * Encode elevation values as Terrarium RGBA pixel data.
 *
 * @param elevation Float32Array of height values in meters, row-major
 * @param size      Tile dimension (width = height = size)
 * @returns Uint8Array of RGBA pixel data (size * size * 4 bytes)
 */
export function encodeTerrarium(
  elevation: Float32Array,
  size: number,
): Uint8Array {
  const rgba = new Uint8Array(size * size * 4);

  for (let i = 0; i < size * size; i++) {
    const v = elevation[i] + 32768;
    const r = Math.floor(v / 256);
    const g = Math.floor(v % 256);
    const b = Math.floor((v - Math.floor(v)) * 256);

    const j = i * 4;
    rgba[j] = Math.max(0, Math.min(255, r));
    rgba[j + 1] = Math.max(0, Math.min(255, g));
    rgba[j + 2] = Math.max(0, Math.min(255, b));
    rgba[j + 3] = 255;
  }

  return rgba;
}

/**
 * Decode Terrarium RGBA pixels back to elevation values.
 * Useful for testing roundtrip accuracy.
 */
export function decodeTerrarium(
  rgba: Uint8Array,
  size: number,
): Float32Array {
  const elevation = new Float32Array(size * size);

  for (let i = 0; i < size * size; i++) {
    const j = i * 4;
    const r = rgba[j];
    const g = rgba[j + 1];
    const b = rgba[j + 2];
    elevation[i] = r * 256 + g + b / 256 - 32768;
  }

  return elevation;
}
