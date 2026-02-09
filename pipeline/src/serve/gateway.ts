/**
 * Local HTTP tile server for development and testing.
 *
 * Serves tiles from the local Z/X/Y directory with CORS headers
 * so cesium-martini can fetch them from a browser.
 *
 * Usage: deno task serve --dir ./tiles --port 8000
 */

import { join } from "https://deno.land/std@0.224.0/path/mod.ts";

export interface ServeConfig {
  dir: string;
  port: number;
}

export function startTileServer(config: ServeConfig): void {
  const { dir, port } = config;

  Deno.serve({ port }, async (req: Request) => {
    const url = new URL(req.url);
    const path = url.pathname;

    // CORS preflight
    if (req.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders() });
    }

    // Health check
    if (path === "/health") {
      return new Response("ok", { headers: corsHeaders() });
    }

    // Serve tile: /{z}/{x}/{y}.png
    const match = path.match(/^\/(\d+)\/(\d+)\/(\d+)\.png$/);
    if (!match) {
      return new Response("Not found", { status: 404, headers: corsHeaders() });
    }

    const filePath = join(dir, match[1], match[2], `${match[3]}.png`);
    try {
      const data = await Deno.readFile(filePath);
      return new Response(data, {
        headers: {
          ...corsHeaders(),
          "content-type": "image/png",
          "cache-control": "public, max-age=86400",
        },
      });
    } catch {
      return new Response("Tile not found", {
        status: 404,
        headers: corsHeaders(),
      });
    }
  });

  console.log(`Tile server running at http://localhost:${port}/`);
  console.log(`  Serving tiles from: ${dir}`);
  console.log(`  URL pattern: http://localhost:${port}/{z}/{x}/{y}.png`);
}

function corsHeaders(): Record<string, string> {
  return {
    "access-control-allow-origin": "*",
    "access-control-allow-methods": "GET, OPTIONS",
    "access-control-allow-headers": "*",
  };
}
