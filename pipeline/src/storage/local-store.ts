/**
 * Local filesystem tile storage in Z/X/Y directory structure.
 *
 * Output: {outputDir}/{z}/{x}/{y}.png
 */

import { join } from "https://deno.land/std@0.224.0/path/mod.ts";
import { ensureDir } from "https://deno.land/std@0.224.0/fs/ensure_dir.ts";

/**
 * Save a tile PNG to disk in the standard Z/X/Y layout.
 */
export async function saveTile(
  outputDir: string,
  z: number,
  x: number,
  y: number,
  png: Uint8Array,
): Promise<string> {
  const dir = join(outputDir, String(z), String(x));
  await ensureDir(dir);

  const path = join(dir, `${y}.png`);
  await Deno.writeFile(path, png);
  return path;
}

/**
 * Check if a tile already exists on disk.
 */
export async function tileExists(
  outputDir: string,
  z: number,
  x: number,
  y: number,
): Promise<boolean> {
  const path = join(outputDir, String(z), String(x), `${y}.png`);
  try {
    await Deno.stat(path);
    return true;
  } catch {
    return false;
  }
}
