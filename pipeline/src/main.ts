/**
 * CLI entry point for the DEM-to-Terrarium tile pipeline.
 *
 * Commands:
 *   generate  Generate Terrarium tiles from open DEM sources
 *   serve     Start a local tile server for development
 *
 * Examples:
 *   deno task generate --bbox=5,45,16,48 --zoom=1,3,5,7
 *   deno task generate --global --zoom=1,3,5,7,9
 *   deno task serve --dir ./tiles --port 8000
 */

import { parseArgs } from "https://deno.land/std@0.224.0/cli/parse_args.ts";
import { DEFAULT_CONFIG, GLOBAL_BBOX, type BBox, type DEMSource } from "./config.ts";
import { processBatch } from "./pipeline/batch-processor.ts";
import { estimateLandTiles } from "./pipeline/zoom-strategy.ts";
import { startTileServer } from "./serve/gateway.ts";

const args = parseArgs(Deno.args, {
  string: ["bbox", "zoom", "dir", "sources"],
  boolean: ["global", "help"],
  default: {
    dir: DEFAULT_CONFIG.outputDir,
    zoom: DEFAULT_CONFIG.zoomLevels.join(","),
    sources: DEFAULT_CONFIG.sources.join(","),
    concurrency: String(DEFAULT_CONFIG.concurrency),
    port: "8000",
  },
});

const command = args._[0] as string;

if (args.help || !command) {
  printUsage();
  Deno.exit(0);
}

switch (command) {
  case "generate":
    await runGenerate();
    break;
  case "serve":
    runServe();
    break;
  default:
    console.error(`Unknown command: ${command}`);
    printUsage();
    Deno.exit(1);
}

async function runGenerate(): Promise<void> {
  const zoomLevels = (args.zoom as string).split(",").map(Number);
  const sources = (args.sources as string).split(",") as DEMSource[];
  const concurrency = Number(args.concurrency) || DEFAULT_CONFIG.concurrency;
  const outputDir = args.dir as string;

  let bbox: BBox;
  if (args.global) {
    bbox = GLOBAL_BBOX;
    console.log("Generating global tiles");
  } else if (args.bbox) {
    const parts = (args.bbox as string).split(",").map(Number);
    if (parts.length !== 4) {
      console.error("--bbox must be west,south,east,north");
      Deno.exit(1);
    }
    bbox = { west: parts[0], south: parts[1], east: parts[2], north: parts[3] };
    console.log(`Generating tiles for bbox: ${JSON.stringify(bbox)}`);
  } else {
    console.error("Specify --global or --bbox=west,south,east,north");
    Deno.exit(1);
  }

  console.log(`  Zoom levels: ${zoomLevels.join(", ")}`);
  console.log(`  Sources: ${sources.join(", ")}`);
  console.log(`  Concurrency: ${concurrency}`);
  console.log(`  Output: ${outputDir}`);

  const estimated = estimateLandTiles(zoomLevels);
  console.log(`  Estimated land tiles: ~${estimated.toLocaleString()}`);

  await Deno.mkdir(outputDir, { recursive: true });

  const stats = await processBatch({
    sources,
    bbox,
    zoomLevels,
    tileSize: DEFAULT_CONFIG.tileSize,
    concurrency,
    outputDir,
  });

  console.log(`\nDone in ${(stats.elapsed / 1000).toFixed(1)}s`);
  console.log(`  Generated: ${stats.generated}`);
  console.log(`  Ocean: ${stats.skippedOcean}`);
  console.log(`  Skipped (existing): ${stats.skippedExisting}`);
  console.log(`  Failed: ${stats.failed}`);
}

function runServe(): void {
  const dir = args.dir as string;
  const port = Number(args.port) || 8000;
  startTileServer({ dir, port });
}

function printUsage(): void {
  console.log(`
DEM-to-Terrarium Tile Pipeline

Usage:
  deno task generate [options]    Generate Terrarium PNG tiles
  deno task serve [options]       Start local tile server

Generate options:
  --global                        Generate tiles for the entire world
  --bbox=W,S,E,N                  Generate tiles for a bounding box (WGS84)
  --zoom=1,3,5,7,9,11,13,15      Zoom levels to generate (comma-separated)
  --sources=copernicus            DEM sources in priority order
  --concurrency=8                 Max parallel tile generations
  --dir=./tiles                   Output directory

Serve options:
  --dir=./tiles                   Tile directory to serve
  --port=8000                     HTTP port

Examples:
  # Generate Swiss Alps at low zoom
  deno task generate --bbox=5,45,16,48 --zoom=1,3,5,7

  # Generate globally at all configured levels
  deno task generate --global

  # Serve tiles for cesium-martini
  deno task serve --port 8000
`);
}
