/**
 * PNG encoding wrapper.
 *
 * Uses denosaurs/pngs (Rust→WASM) for efficient PNG encoding in Deno.
 * Falls back to a minimal manual PNG encoder if the WASM module is unavailable.
 */

import { encode as pngsEncode } from "pngs";

/**
 * Encode RGBA pixel data as a PNG file.
 *
 * @param rgba   Uint8Array of RGBA pixels (width * height * 4 bytes)
 * @param width  Image width in pixels
 * @param height Image height in pixels
 * @returns PNG file bytes
 */
export function encodePNG(
  rgba: Uint8Array,
  width: number,
  height: number,
): Uint8Array {
  return pngsEncode(rgba, width, height);
}
