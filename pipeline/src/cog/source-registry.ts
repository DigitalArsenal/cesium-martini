/**
 * Multi-source DEM registry with fallback support.
 * Each source provides a readElevationForBBox function.
 * Sources are tried in priority order; if one fails, the next is attempted.
 */

import type { BBox, DEMSource } from "../config.ts";
import type { ElevationPatch } from "./reader.ts";
import { readElevationForBBox as readCopernicus } from "./reader.ts";

type ReadFn = (bbox: BBox) => Promise<ElevationPatch>;

const SOURCES: Record<DEMSource, ReadFn> = {
  copernicus: readCopernicus,
  srtm: readCopernicus, // TODO: implement SRTM source
};

/**
 * Read elevation data for a bbox, trying sources in priority order.
 */
export async function readElevation(
  bbox: BBox,
  sources: DEMSource[],
): Promise<ElevationPatch> {
  let lastError: Error | undefined;

  for (const source of sources) {
    const readFn = SOURCES[source];
    if (!readFn) continue;

    try {
      return await readFn(bbox);
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
    }
  }

  throw lastError ?? new Error("No DEM sources available");
}
