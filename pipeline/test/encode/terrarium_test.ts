import { assertEquals } from "https://deno.land/std@0.224.0/assert/assert_equals.ts";
import { assertAlmostEquals } from "https://deno.land/std@0.224.0/assert/assert_almost_equals.ts";
import { encodeTerrarium, decodeTerrarium } from "../../src/encode/terrarium.ts";

Deno.test("Terrarium encode/decode roundtrip — sea level", () => {
  const elevation = new Float32Array([0]);
  const rgba = encodeTerrarium(elevation, 1);
  const decoded = decodeTerrarium(rgba, 1);
  assertAlmostEquals(decoded[0], 0, 1); // within 1m
});

Deno.test("Terrarium encode/decode roundtrip — Mount Everest", () => {
  const elevation = new Float32Array([8848]);
  const rgba = encodeTerrarium(elevation, 1);
  const decoded = decodeTerrarium(rgba, 1);
  assertAlmostEquals(decoded[0], 8848, 1);
});

Deno.test("Terrarium encode/decode roundtrip — Dead Sea", () => {
  const elevation = new Float32Array([-430]);
  const rgba = encodeTerrarium(elevation, 1);
  const decoded = decodeTerrarium(rgba, 1);
  assertAlmostEquals(decoded[0], -430, 1);
});

Deno.test("Terrarium encode/decode roundtrip — deep ocean", () => {
  const elevation = new Float32Array([-10994]); // Mariana Trench
  const rgba = encodeTerrarium(elevation, 1);
  const decoded = decodeTerrarium(rgba, 1);
  assertAlmostEquals(decoded[0], -10994, 1);
});

Deno.test("Terrarium encode/decode roundtrip — 256x256 tile", () => {
  const size = 256;
  const elevation = new Float32Array(size * size);
  // Fill with varying elevations
  for (let i = 0; i < elevation.length; i++) {
    elevation[i] = (i / elevation.length) * 9000 - 500; // -500 to 8500m
  }

  const rgba = encodeTerrarium(elevation, size);
  assertEquals(rgba.length, size * size * 4);

  const decoded = decodeTerrarium(rgba, size);
  for (let i = 0; i < elevation.length; i++) {
    assertAlmostEquals(decoded[i], elevation[i], 1);
  }
});

Deno.test("Terrarium encoding matches cesium-martini decoder", () => {
  // cesium-martini's mapzen.worker.ts decodes as:
  //   r * 256 + g + b / 256 - 32768
  // Our encoding must produce bytes that decode correctly with that formula.
  const testElevations = [0, 100.5, -200.25, 8848, -10994, 32767, -32768];

  for (const h of testElevations) {
    const elevation = new Float32Array([h]);
    const rgba = encodeTerrarium(elevation, 1);
    const r = rgba[0], g = rgba[1], b = rgba[2];

    // Apply cesium-martini's decode formula
    const decoded = r * 256 + g + b / 256 - 32768;
    assertAlmostEquals(decoded, h, 1, `Failed for elevation ${h}`);
  }
});
