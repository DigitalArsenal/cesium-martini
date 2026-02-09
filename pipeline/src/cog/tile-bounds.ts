/**
 * Convert between slippy map tile coordinates and geographic bounding boxes.
 * All geographic coordinates are WGS84 (EPSG:4326).
 * Mercator projection math for Web Mercator (EPSG:3857).
 */

import type { BBox, TileCoord } from "../config.ts";

/** Convert tile coordinates to a WGS84 bounding box. */
export function tileToBBox(z: number, x: number, y: number): BBox {
  return {
    west: tileToLon(x, z),
    east: tileToLon(x + 1, z),
    north: tileToLat(y, z),
    south: tileToLat(y + 1, z),
  };
}

/** Number of tiles along one axis at a given zoom level. */
export function tilesAtZoom(z: number): number {
  return 1 << z; // 2^z
}

/** Total tile count at a zoom level. */
export function totalTilesAtZoom(z: number): number {
  const n = tilesAtZoom(z);
  return n * n;
}

/** Get all tile coordinates within a bounding box at a given zoom level. */
export function tilesInBBox(bbox: BBox, z: number): TileCoord[] {
  const minX = lonToTileX(bbox.west, z);
  const maxX = lonToTileX(bbox.east, z);
  const minY = latToTileY(bbox.north, z); // north = smaller y
  const maxY = latToTileY(bbox.south, z);

  const tiles: TileCoord[] = [];
  for (let x = minX; x <= maxX; x++) {
    for (let y = minY; y <= maxY; y++) {
      tiles.push({ z, x, y });
    }
  }
  return tiles;
}

/** Iterate tile coordinates within a bounding box at a given zoom level (memory-efficient). */
export function* iterTilesInBBox(bbox: BBox, z: number): Generator<TileCoord> {
  const minX = lonToTileX(bbox.west, z);
  const maxX = lonToTileX(bbox.east, z);
  const minY = latToTileY(bbox.north, z);
  const maxY = latToTileY(bbox.south, z);

  for (let x = minX; x <= maxX; x++) {
    for (let y = minY; y <= maxY; y++) {
      yield { z, x, y };
    }
  }
}

// --- Mercator projection utilities ---

/** Convert latitude to Mercator Y coordinate (radians). */
export function latToMercatorY(lat: number): number {
  const latRad = (lat * Math.PI) / 180;
  return Math.log(Math.tan(Math.PI / 4 + latRad / 2));
}

/** Convert Mercator Y coordinate (radians) to latitude. */
export function mercatorYToLat(y: number): number {
  return (180 / Math.PI) * Math.atan(Math.sinh(y));
}

/**
 * For a pixel row within a Web Mercator tile, compute the latitude.
 * The y-axis of a Mercator tile is linear in Mercator-Y space, not in latitude.
 */
export function tilePixelToLat(
  z: number,
  tileY: number,
  pixelY: number,
  tileSize: number,
): number {
  const n = tilesAtZoom(z);
  // Mercator Y range for this tile
  const yTop = Math.PI * (1 - (2 * tileY) / n);
  const yBottom = Math.PI * (1 - (2 * (tileY + 1)) / n);
  // Interpolate in Mercator space
  const mercY = yTop + (pixelY / tileSize) * (yBottom - yTop);
  return mercatorYToLat(mercY);
}

/**
 * For a pixel column within a Web Mercator tile, compute the longitude.
 * The x-axis is linear in longitude.
 */
export function tilePixelToLon(
  z: number,
  tileX: number,
  pixelX: number,
  tileSize: number,
): number {
  const n = tilesAtZoom(z);
  return ((tileX + pixelX / tileSize) / n) * 360 - 180;
}

// --- Internal helpers ---

function tileToLon(x: number, z: number): number {
  return (x / tilesAtZoom(z)) * 360 - 180;
}

function tileToLat(y: number, z: number): number {
  const n = Math.PI - (2 * Math.PI * y) / tilesAtZoom(z);
  return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
}

function lonToTileX(lon: number, z: number): number {
  return Math.floor(((lon + 180) / 360) * tilesAtZoom(z));
}

function latToTileY(lat: number, z: number): number {
  const latRad = (lat * Math.PI) / 180;
  const n = tilesAtZoom(z);
  return Math.floor(
    (n * (1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI)) /
      2,
  );
}
