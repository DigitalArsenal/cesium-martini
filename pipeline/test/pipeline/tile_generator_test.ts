/**
 * Integration test: generate a real tile from Copernicus DEM.
 * Requires network access to fetch COG data from AWS S3.
 */

import { assertEquals } from "https://deno.land/std@0.224.0/assert/assert_equals.ts";
import { assertAlmostEquals } from "https://deno.land/std@0.224.0/assert/assert_almost_equals.ts";
import { generateTile } from "../../src/pipeline/tile-generator.ts";
import { decodeTerrarium } from "../../src/encode/terrarium.ts";

Deno.test({
  name: "generateTile — Swiss Alps z7/67/44 produces valid Terrarium PNG",
  // This test hits the network — may be slow on first run
  sanitizeResources: false,
  sanitizeOps: false,
  async fn() {
    const result = await generateTile(7, 67, 44, ["copernicus"], 256);

    // Should produce a PNG (starts with PNG magic bytes)
    assertEquals(result.png[0], 0x89); // PNG signature
    assertEquals(result.png[1], 0x50); // 'P'
    assertEquals(result.png[2], 0x4E); // 'N'
    assertEquals(result.png[3], 0x47); // 'G'

    // Should not be classified as ocean (Swiss Alps have elevation)
    assertEquals(result.isOcean, false);

    // PNG should be a reasonable size (not empty, not absurdly large)
    assertEquals(result.png.length > 1000, true, "PNG too small");
    assertEquals(result.png.length < 500000, true, "PNG too large");

    console.log(`  Tile z7/67/44: ${result.png.length} bytes`);
  },
});
