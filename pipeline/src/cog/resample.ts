/**
 * Bilinear resampling of elevation data with Mercator correction.
 *
 * Web Mercator tiles have pixels that are linear in Mercator-Y space,
 * NOT linear in latitude. This module correctly maps each output pixel
 * to its geographic coordinates before sampling the source DEM.
 */

import type { ElevationPatch } from "./reader.ts";
import { tilePixelToLat, tilePixelToLon } from "./tile-bounds.ts";

/**
 * Resample an elevation patch to a 256x256 (or tileSize) grid
 * matching a Web Mercator tile's pixel geometry.
 *
 * @param patch  Source elevation data in EPSG:4326
 * @param z      Tile zoom level
 * @param tileX  Tile X coordinate
 * @param tileY  Tile Y coordinate
 * @param tileSize Output tile size (default 256)
 * @returns Float32Array of elevation values, row-major, tileSize × tileSize
 */
export function resampleToMercatorTile(
  patch: ElevationPatch,
  z: number,
  tileX: number,
  tileY: number,
  tileSize = 256,
): Float32Array {
  const output = new Float32Array(tileSize * tileSize);
  const { data, width, height, bbox } = patch;

  const bboxWidth = bbox.east - bbox.west;
  const bboxHeight = bbox.north - bbox.south;

  // Avoid division by zero for degenerate patches
  if (bboxWidth === 0 || bboxHeight === 0 || width === 0 || height === 0) {
    return output; // all zeros
  }

  for (let py = 0; py < tileSize; py++) {
    // Compute latitude for this pixel row, accounting for Mercator distortion
    const lat = tilePixelToLat(z, tileY, py + 0.5, tileSize);

    // Map latitude to source DEM Y coordinate
    const srcY = ((bbox.north - lat) / bboxHeight) * height - 0.5;

    for (let px = 0; px < tileSize; px++) {
      // Longitude is linear across the tile
      const lon = tilePixelToLon(z, tileX, px + 0.5, tileSize);

      // Map longitude to source DEM X coordinate
      const srcX = ((lon - bbox.west) / bboxWidth) * width - 0.5;

      // Bilinear interpolation
      output[py * tileSize + px] = bilinear(data, width, height, srcX, srcY);
    }
  }

  return output;
}

/** Bilinear interpolation with clamped edge handling. */
function bilinear(
  data: Float32Array,
  width: number,
  height: number,
  x: number,
  y: number,
): number {
  const x0 = Math.max(0, Math.min(width - 1, Math.floor(x)));
  const y0 = Math.max(0, Math.min(height - 1, Math.floor(y)));
  const x1 = Math.min(width - 1, x0 + 1);
  const y1 = Math.min(height - 1, y0 + 1);

  const fx = x - x0;
  const fy = y - y0;

  const v00 = data[y0 * width + x0];
  const v10 = data[y0 * width + x1];
  const v01 = data[y1 * width + x0];
  const v11 = data[y1 * width + x1];

  return (
    v00 * (1 - fx) * (1 - fy) +
    v10 * fx * (1 - fy) +
    v01 * (1 - fx) * fy +
    v11 * fx * fy
  );
}
