/**
 * Single-tile generation: Z/X/Y → PNG bytes.
 *
 * Orchestrates: read DEM data → resample to Mercator tile → encode Terrarium → PNG.
 */

import type { DEMSource } from "../config.ts";
import { tileToBBox } from "../cog/tile-bounds.ts";
import { readElevation } from "../cog/source-registry.ts";
import { resampleToMercatorTile } from "../cog/resample.ts";
import { encodeTerrarium } from "../encode/terrarium.ts";
import { encodePNG } from "../encode/png.ts";

export interface GenerateTileResult {
  /** PNG file bytes. */
  png: Uint8Array;
  /** Whether this tile is all ocean (elevation <= 0 everywhere). */
  isOcean: boolean;
}

/**
 * Generate a single Terrarium PNG tile.
 *
 * @param z       Zoom level
 * @param x       Tile X coordinate
 * @param y       Tile Y coordinate
 * @param sources DEM sources in priority order
 * @param tileSize Output tile dimension (default 256)
 */
export async function generateTile(
  z: number,
  x: number,
  y: number,
  sources: DEMSource[],
  tileSize = 256,
): Promise<GenerateTileResult> {
  // 1. Get the geographic bbox for this tile
  const bbox = tileToBBox(z, x, y);

  // 2. Read elevation data from DEM source(s)
  const patch = await readElevation(bbox, sources);

  // 3. Resample to the Mercator tile grid (accounts for Mercator distortion)
  const elevation = resampleToMercatorTile(patch, z, x, y, tileSize);

  // 4. Check if this is an ocean-only tile
  let isOcean = true;
  for (let i = 0; i < elevation.length; i++) {
    if (elevation[i] > 0) {
      isOcean = false;
      break;
    }
  }

  // 5. Encode as Terrarium RGBA
  const rgba = encodeTerrarium(elevation, tileSize);

  // 6. Compress to PNG
  const png = encodePNG(rgba, tileSize, tileSize);

  return { png, isOcean };
}
