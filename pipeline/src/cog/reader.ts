/**
 * GeoTIFF.js wrapper for reading Cloud Optimized GeoTIFFs via HTTP range requests.
 *
 * Maintains an LRU cache of opened GeoTIFF handles so repeated reads from the
 * same 1° COG reuse the parsed header / IFD data.
 */

import { fromUrl, type GeoTIFF, type GeoTIFFImage } from "geotiff";
import type { BBox } from "../config.ts";
import {
  copernicusCOGUrl,
  getCopernicusTilesForBBox,
  copernicusTileBBox,
  type CopernicusTile,
} from "./copernicus.ts";

const MAX_CACHE_SIZE = 64;

const tiffCache = new Map<string, GeoTIFF>();

/** Open a COG by URL, caching the handle for reuse. */
async function openCOG(url: string): Promise<GeoTIFF> {
  let tiff = tiffCache.get(url);
  if (tiff) return tiff;

  tiff = await fromUrl(url);

  // Evict oldest entry if cache is full
  if (tiffCache.size >= MAX_CACHE_SIZE) {
    const oldest = tiffCache.keys().next().value;
    if (oldest !== undefined) {
      const old = tiffCache.get(oldest);
      tiffCache.delete(oldest);
      old?.close?.();
    }
  }
  tiffCache.set(url, tiff);
  return tiff;
}

export interface ElevationPatch {
  /** Elevation values in row-major order. */
  data: Float32Array;
  /** Width of the patch in pixels. */
  width: number;
  /** Height of the patch in pixels. */
  height: number;
  /** Geographic bounds of this patch. */
  bbox: BBox;
}

/**
 * Read elevation data from a single Copernicus COG for a given geographic window.
 * Uses HTTP range requests — only fetches the internal TIFF tiles that overlap.
 *
 * Returns null if the COG doesn't exist (e.g., ocean-only areas).
 */
async function readCOGWindow(
  cogUrl: string,
  cogBBox: BBox,
  requestBBox: BBox,
): Promise<ElevationPatch | null> {
  let tiff: GeoTIFF;
  try {
    tiff = await openCOG(cogUrl);
  } catch {
    // COG doesn't exist (404) — likely an ocean-only 1° cell
    return null;
  }

  const image: GeoTIFFImage = await tiff.getImage();
  const imgWidth = image.getWidth();
  const imgHeight = image.getHeight();

  // Compute pixel window for the request bbox within this COG
  // COG covers cogBBox in EPSG:4326, image is imgWidth × imgHeight
  const xScale = imgWidth / (cogBBox.east - cogBBox.west);
  const yScale = imgHeight / (cogBBox.north - cogBBox.south);

  // Clamp request to COG bounds
  const clampedWest = Math.max(requestBBox.west, cogBBox.west);
  const clampedEast = Math.min(requestBBox.east, cogBBox.east);
  const clampedSouth = Math.max(requestBBox.south, cogBBox.south);
  const clampedNorth = Math.min(requestBBox.north, cogBBox.north);

  const left = Math.floor((clampedWest - cogBBox.west) * xScale);
  const right = Math.ceil((clampedEast - cogBBox.west) * xScale);
  const top = Math.floor((cogBBox.north - clampedNorth) * yScale);
  const bottom = Math.ceil((cogBBox.north - clampedSouth) * yScale);

  if (left >= right || top >= bottom) return null;

  const rasters = await image.readRasters({
    window: [left, top, right, bottom],
  });

  const data = new Float32Array(rasters[0] as ArrayLike<number>);

  return {
    data,
    width: right - left,
    height: bottom - top,
    bbox: {
      west: clampedWest,
      east: clampedEast,
      south: clampedSouth,
      north: clampedNorth,
    },
  };
}

/**
 * Read elevation data for a geographic bounding box, mosaicking across
 * multiple Copernicus 1° COGs as needed.
 *
 * Returns a single Float32Array covering the full bbox at roughly native
 * resolution. The caller is responsible for resampling to the target tile size.
 */
export async function readElevationForBBox(bbox: BBox): Promise<ElevationPatch> {
  const cogTiles = getCopernicusTilesForBBox(bbox);

  // For a single COG (common at high zoom), fast path
  if (cogTiles.length === 1) {
    const tile = cogTiles[0];
    const url = copernicusCOGUrl(tile.lat, tile.lon);
    const cogBounds = copernicusTileBBox(tile);
    const patch = await readCOGWindow(url, cogBounds, bbox);
    if (patch) return patch;
    // Fallback: return zeros (ocean)
    return oceanPatch(bbox);
  }

  // Multiple COGs — fetch in parallel and mosaic
  const patches = await Promise.all(
    cogTiles.map(async (tile: CopernicusTile) => {
      const url = copernicusCOGUrl(tile.lat, tile.lon);
      const cogBounds = copernicusTileBBox(tile);
      return readCOGWindow(url, cogBounds, bbox);
    }),
  );

  return mosaicPatches(
    patches.filter((p): p is ElevationPatch => p !== null),
    bbox,
  );
}

/**
 * Mosaic multiple elevation patches into a single array covering the target bbox.
 * Uses nearest-neighbor placement (source patches are in geographic coordinates).
 */
function mosaicPatches(patches: ElevationPatch[], targetBBox: BBox): ElevationPatch {
  if (patches.length === 0) return oceanPatch(targetBBox);

  // Determine output resolution from the patches
  // Use the finest resolution among all patches
  let maxPixelsPerDeg = 0;
  for (const p of patches) {
    const ppd = p.width / (p.bbox.east - p.bbox.west);
    if (ppd > maxPixelsPerDeg) maxPixelsPerDeg = ppd;
  }

  const outWidth = Math.ceil(
    (targetBBox.east - targetBBox.west) * maxPixelsPerDeg,
  );
  const outHeight = Math.ceil(
    (targetBBox.north - targetBBox.south) * maxPixelsPerDeg,
  );

  const out = new Float32Array(outWidth * outHeight);

  // Place each patch into the output
  for (const p of patches) {
    const xOff = Math.round(
      (p.bbox.west - targetBBox.west) * maxPixelsPerDeg,
    );
    const yOff = Math.round(
      (targetBBox.north - p.bbox.north) * maxPixelsPerDeg,
    );

    for (let py = 0; py < p.height; py++) {
      const outY = yOff + py;
      if (outY < 0 || outY >= outHeight) continue;
      for (let px = 0; px < p.width; px++) {
        const outX = xOff + px;
        if (outX < 0 || outX >= outWidth) continue;
        out[outY * outWidth + outX] = p.data[py * p.width + px];
      }
    }
  }

  return { data: out, width: outWidth, height: outHeight, bbox: targetBBox };
}

function oceanPatch(bbox: BBox): ElevationPatch {
  // 1×1 zero-elevation patch — the resampler will expand it
  return { data: new Float32Array(1), width: 1, height: 1, bbox };
}
