/**
 * Resumable progress tracking.
 *
 * Saves a manifest of completed tiles to disk so the pipeline can be
 * restarted without re-generating tiles that already exist.
 */

import { join } from "https://deno.land/std@0.224.0/path/mod.ts";

export interface ProgressManifest {
  /** Map of "z/x/y" → true for completed tiles. */
  completed: Record<string, boolean>;
  /** ISO timestamp of last update. */
  lastUpdated: string;
}

const MANIFEST_FILE = "progress.json";

/** Load progress manifest from disk, or create a new empty one. */
export async function loadProgress(outputDir: string): Promise<ProgressManifest> {
  const path = join(outputDir, MANIFEST_FILE);
  try {
    const text = await Deno.readTextFile(path);
    return JSON.parse(text) as ProgressManifest;
  } catch {
    return { completed: {}, lastUpdated: new Date().toISOString() };
  }
}

/** Save progress manifest to disk. */
export async function saveProgress(
  outputDir: string,
  manifest: ProgressManifest,
): Promise<void> {
  const path = join(outputDir, MANIFEST_FILE);
  manifest.lastUpdated = new Date().toISOString();
  await Deno.writeTextFile(path, JSON.stringify(manifest));
}
