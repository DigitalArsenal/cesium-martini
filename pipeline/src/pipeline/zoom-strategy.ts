/**
 * Zoom level strategy — defines which levels to generate.
 *
 * Default: odd levels only (z1, z3, z5, z7, z9, z11, z13, z15).
 * cesium-martini's overzooming fills in skipped even levels by upsampling.
 */

/** Default zoom levels: every other level, including max (z15). */
export const DEFAULT_ZOOM_LEVELS = [1, 3, 5, 7, 9, 11, 13, 15];

/** Create a skipZoomLevels function for cesium-martini configuration. */
export function createSkipFn(generatedLevels: number[]): (z: number) => boolean {
  const levelSet = new Set(generatedLevels);
  return (z: number) => !levelSet.has(z);
}

/** Get the maximum zoom level from a zoom strategy. */
export function maxZoom(levels: number[]): number {
  return Math.max(...levels);
}

/** Estimate total tile count for a set of zoom levels (global, all tiles). */
export function estimateTotalTiles(levels: number[]): number {
  let total = 0;
  for (const z of levels) {
    total += Math.pow(4, z);
  }
  return total;
}

/**
 * Estimate land-only tile count (rough: ~29% of tiles contain land at high zoom).
 * At low zoom, nearly all tiles have some land or coastline.
 */
export function estimateLandTiles(levels: number[]): number {
  let total = 0;
  for (const z of levels) {
    const allTiles = Math.pow(4, z);
    // Graduated land fraction: low zoom ≈ 100%, high zoom ≈ 29%
    const landFraction = z <= 5 ? 1.0 : z <= 7 ? 0.5 : 0.29;
    total += Math.floor(allTiles * landFraction);
  }
  return total;
}
