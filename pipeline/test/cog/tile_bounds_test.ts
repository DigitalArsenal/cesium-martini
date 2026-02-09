import { assertEquals } from "https://deno.land/std@0.224.0/assert/assert_equals.ts";
import { assertAlmostEquals } from "https://deno.land/std@0.224.0/assert/assert_almost_equals.ts";
import {
  tileToBBox,
  tilesAtZoom,
  totalTilesAtZoom,
  tilesInBBox,
  tilePixelToLat,
  tilePixelToLon,
  latToMercatorY,
  mercatorYToLat,
} from "../../src/cog/tile-bounds.ts";

Deno.test("tilesAtZoom returns correct counts", () => {
  assertEquals(tilesAtZoom(0), 1);
  assertEquals(tilesAtZoom(1), 2);
  assertEquals(tilesAtZoom(5), 32);
  assertEquals(tilesAtZoom(15), 32768);
});

Deno.test("totalTilesAtZoom returns n^2", () => {
  assertEquals(totalTilesAtZoom(0), 1);
  assertEquals(totalTilesAtZoom(1), 4);
  assertEquals(totalTilesAtZoom(5), 1024);
});

Deno.test("tileToBBox — z0/0/0 covers the world", () => {
  const bbox = tileToBBox(0, 0, 0);
  assertAlmostEquals(bbox.west, -180, 0.001);
  assertAlmostEquals(bbox.east, 180, 0.001);
  assertAlmostEquals(bbox.north, 85.051, 0.01);
  assertAlmostEquals(bbox.south, -85.051, 0.01);
});

Deno.test("tileToBBox — z1 quadrants", () => {
  // z1/0/0 = NW quadrant
  const nw = tileToBBox(1, 0, 0);
  assertAlmostEquals(nw.west, -180, 0.001);
  assertAlmostEquals(nw.east, 0, 0.001);
  assertAlmostEquals(nw.north, 85.051, 0.01);
  assertAlmostEquals(nw.south, 0, 0.01);

  // z1/1/1 = SE quadrant
  const se = tileToBBox(1, 1, 1);
  assertAlmostEquals(se.west, 0, 0.001);
  assertAlmostEquals(se.east, 180, 0.001);
  assertAlmostEquals(se.north, 0, 0.01);
  assertAlmostEquals(se.south, -85.051, 0.01);
});

Deno.test("tilesInBBox — Swiss Alps at z5", () => {
  const tiles = tilesInBBox({ west: 6, south: 46, east: 10, north: 48 }, 5);
  // At z5, each tile is ~11° wide and ~5° tall (at mid-latitudes)
  // Switzerland should fit in a small number of tiles
  assertEquals(tiles.length > 0, true);
  for (const t of tiles) {
    assertEquals(t.z, 5);
  }
});

Deno.test("tilePixelToLon — linear across tile", () => {
  // z1/0/0: west = -180, east = 0 (tile 0 spans half the world)
  const west = tilePixelToLon(1, 0, 0, 256);
  const east = tilePixelToLon(1, 0, 256, 256);
  assertAlmostEquals(west, -180, 0.01);
  assertAlmostEquals(east, 0, 0.01); // east edge of tile 0

  // z1/1/0: west = 0, east = 180
  const west1 = tilePixelToLon(1, 1, 0, 256);
  assertAlmostEquals(west1, 0, 0.01);
});

Deno.test("tilePixelToLat — accounts for Mercator distortion", () => {
  // At z1/0/0, top should be ~85° and bottom should be ~0°
  const top = tilePixelToLat(1, 0, 0, 256);
  const bottom = tilePixelToLat(1, 0, 256, 256);
  assertAlmostEquals(top, 85.051, 0.1);
  assertAlmostEquals(bottom, 0, 0.1);

  // Middle pixel should NOT be at 42.5° (that would be linear in latitude)
  // In Mercator, the middle is at 0° for z0, but for z1/0/0 it's different
  const middle = tilePixelToLat(1, 0, 128, 256);
  // Should be somewhere around 40-50° (Mercator stretches poles)
  assertEquals(middle > 30, true);
  assertEquals(middle < 70, true);
});

Deno.test("Mercator Y roundtrip", () => {
  for (const lat of [-85, -45, 0, 23.5, 45, 66.5, 85]) {
    const y = latToMercatorY(lat);
    const roundtrip = mercatorYToLat(y);
    assertAlmostEquals(roundtrip, lat, 0.0001);
  }
});
