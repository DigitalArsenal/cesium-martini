/**
 * Batch tile processor with concurrency control and progress tracking.
 */

import type { BBox, DEMSource, TileCoord } from "../config.ts";
import { iterTilesInBBox } from "../cog/tile-bounds.ts";
import { generateTile } from "./tile-generator.ts";
import { saveTile } from "../storage/local-store.ts";
import { loadProgress, saveProgress, type ProgressManifest } from "./progress.ts";

export interface BatchConfig {
  sources: DEMSource[];
  bbox: BBox;
  zoomLevels: number[];
  tileSize: number;
  concurrency: number;
  outputDir: string;
}

export interface BatchStats {
  generated: number;
  skippedOcean: number;
  skippedExisting: number;
  failed: number;
  elapsed: number;
}

/**
 * Generate all tiles within a bbox for the given zoom levels.
 * Processes tiles with bounded concurrency and tracks progress for resumability.
 */
export async function processBatch(config: BatchConfig): Promise<BatchStats> {
  const stats: BatchStats = {
    generated: 0,
    skippedOcean: 0,
    skippedExisting: 0,
    failed: 0,
    elapsed: 0,
  };
  const start = Date.now();
  const progress = await loadProgress(config.outputDir);

  for (const z of config.zoomLevels) {
    console.log(`\n--- Zoom level ${z} ---`);

    const tiles: TileCoord[] = [];
    for (const tile of iterTilesInBBox(config.bbox, z)) {
      tiles.push(tile);
    }
    console.log(`  ${tiles.length} tiles to process`);

    // Process in batches of `concurrency` size
    for (let i = 0; i < tiles.length; i += config.concurrency) {
      const batch = tiles.slice(i, i + config.concurrency);

      const results = await Promise.allSettled(
        batch.map(async (tile) => {
          const key = `${tile.z}/${tile.x}/${tile.y}`;

          // Skip if already generated
          if (progress.completed[key]) {
            stats.skippedExisting++;
            return;
          }

          try {
            const result = await generateTile(
              tile.z,
              tile.x,
              tile.y,
              config.sources,
              config.tileSize,
            );

            await saveTile(config.outputDir, tile.z, tile.x, tile.y, result.png);
            progress.completed[key] = true;

            if (result.isOcean) {
              stats.skippedOcean++;
            }
            stats.generated++;
          } catch (err) {
            stats.failed++;
            console.error(`  Failed: ${key} — ${err}`);
          }
        }),
      );

      // Check for unhandled rejections
      for (const r of results) {
        if (r.status === "rejected") {
          stats.failed++;
          console.error(`  Batch error: ${r.reason}`);
        }
      }

      // Periodic progress save (every 100 tiles)
      if ((i / config.concurrency) % 12 === 0 && i > 0) {
        await saveProgress(config.outputDir, progress);
        const pct = ((i / tiles.length) * 100).toFixed(1);
        console.log(
          `  z${z}: ${pct}% (${stats.generated} generated, ${stats.failed} failed)`,
        );
      }
    }

    await saveProgress(config.outputDir, progress);
    console.log(
      `  z${z} complete: ${stats.generated} generated, ` +
        `${stats.skippedOcean} ocean, ${stats.skippedExisting} skipped, ` +
        `${stats.failed} failed`,
    );
  }

  stats.elapsed = Date.now() - start;
  return stats;
}
