/** Pipeline configuration types and defaults. */

export interface BBox {
  west: number;  // min longitude
  south: number; // min latitude
  east: number;  // max longitude
  north: number; // max latitude
}

export interface TileCoord {
  z: number;
  x: number;
  y: number;
}

export type DEMSource = "copernicus" | "srtm";

export interface GenerateConfig {
  /** DEM sources in priority order. Falls back to next if tile unavailable. */
  sources: DEMSource[];
  /** Bounding box to generate (WGS84). Omit for global. */
  bbox?: BBox;
  /** Zoom levels to generate. Default: odd levels 1-15. */
  zoomLevels: number[];
  /** Output tile size in pixels. Default: 256. */
  tileSize: number;
  /** Max concurrent tile generations. Default: 8. */
  concurrency: number;
  /** Output directory for tiles. Default: ./tiles */
  outputDir: string;
}

export const DEFAULT_CONFIG: GenerateConfig = {
  sources: ["copernicus"],
  zoomLevels: [1, 3, 5, 7, 9, 11, 13, 15],
  tileSize: 256,
  concurrency: 8,
  outputDir: "./tiles",
};

export const GLOBAL_BBOX: BBox = {
  west: -180,
  south: -85.051129,
  east: 180,
  north: 85.051129,
};
