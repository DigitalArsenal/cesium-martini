/**
 * Copernicus DEM 30m (GLO-30) data source.
 *
 * Data is hosted as Cloud Optimized GeoTIFFs on AWS S3 (public, no auth).
 * Each COG covers a 1° × 1° tile, is 3600×3600 pixels at 30m resolution,
 * uses 1024×1024 internal TIFF tiles, and has 3 overview levels.
 *
 * Naming convention:
 *   Copernicus_DSM_COG_10_N45_00_E006_00_DEM/Copernicus_DSM_COG_10_N45_00_E006_00_DEM.tif
 *
 * Coverage: Global (some restricted areas in GLO-30; GLO-90 covers all).
 * CRS: EPSG:4326 (geographic lat/lon)
 */

import type { BBox } from "../config.ts";

const BASE_URL =
  "https://copernicus-dem-30m.s3.eu-central-1.amazonaws.com";

export interface CopernicusTile {
  lat: number; // SW corner latitude (integer)
  lon: number; // SW corner longitude (integer)
}

/** Build the S3 URL for a Copernicus DEM 30m COG tile. */
export function copernicusCOGUrl(lat: number, lon: number): string {
  const ns = lat >= 0 ? "N" : "S";
  const ew = lon >= 0 ? "E" : "W";
  const latStr = `${ns}${String(Math.abs(lat)).padStart(2, "0")}_00`;
  const lonStr = `${ew}${String(Math.abs(lon)).padStart(3, "0")}_00`;
  const name = `Copernicus_DSM_COG_10_${latStr}_${lonStr}_DEM`;
  return `${BASE_URL}/${name}/${name}.tif`;
}

/**
 * Get all 1° Copernicus COG tiles that overlap a bounding box.
 * Returns SW corner coordinates for each tile.
 */
export function getCopernicusTilesForBBox(bbox: BBox): CopernicusTile[] {
  const tiles: CopernicusTile[] = [];

  // Floor to get the SW corner of each 1° cell
  const minLat = Math.floor(bbox.south);
  const maxLat = Math.floor(bbox.north);
  const minLon = Math.floor(bbox.west);
  const maxLon = Math.floor(bbox.east);

  for (let lat = minLat; lat <= maxLat; lat++) {
    for (let lon = minLon; lon <= maxLon; lon++) {
      tiles.push({ lat, lon });
    }
  }
  return tiles;
}

/**
 * Get the geographic bounding box for a Copernicus 1° tile.
 * The tile covers [lat, lat+1) × [lon, lon+1) in EPSG:4326.
 */
export function copernicusTileBBox(tile: CopernicusTile): BBox {
  return {
    south: tile.lat,
    north: tile.lat + 1,
    west: tile.lon,
    east: tile.lon + 1,
  };
}
