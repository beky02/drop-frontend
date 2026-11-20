import type { NextConfig } from "next";

// The mini-app ships as static files inside the telebirr WebView (ADR-F01, CLAUDE.md rule 1).
// Only these keys belong here; scripts/check-static-export.mjs fails `pnpm check` on anything else
// that needs a server (rewrites, redirects, headers…).
const config: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  reactStrictMode: true,
  transpilePackages: ["@drop/api", "@drop/i18n", "@drop/ui"],
};

export default config;
