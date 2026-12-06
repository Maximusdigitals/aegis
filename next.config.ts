import type { NextConfig } from "next";

// GitHub Pages hosting: when GITHUB_PAGES=true, the app is built as a
// static export under the /aegis base path, which is where a project
// site lives: https://maximusdigitals.github.io/aegis/
// A static export has no server, so /api/resolve, /api/trades,
// /api/ohlcv and /api/history are removed for the export build and
// the browser calls GeckoTerminal (CoinGecko's DEX terminal, same
// onchain data, no key) directly instead.
const isPages = process.env.GITHUB_PAGES === "true";

const nextConfig: NextConfig = {
  ...(isPages
    ? {
        output: "export" as const,
        basePath: "/aegis",
        assetPrefix: "/aegis/",
        trailingSlash: true,
        images: { unoptimized: true },
      }
    : {}),
  cacheComponents: !isPages,
  partialPrefetching: !isPages,
  // Build-time flag the browser code reads: on the static host there
  // is no server, so the engine skips the /api/* attempts entirely
  // instead of firing a request that 404s and falling back.
  env: { NEXT_PUBLIC_STATIC_HOST: isPages ? "1" : "" },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
