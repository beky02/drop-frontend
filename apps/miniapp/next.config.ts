import { createRequire } from "node:module";
import { dirname, join, relative } from "node:path";
import type { NextConfig } from "next";
import { resolveApiMode, resolveFakeLivePort } from "../../scripts/api-mode.mjs";

// The mini-app ships as static files inside the telebirr WebView (ADR-F01, CLAUDE.md rule 1).
// Only these keys belong here; scripts/check-static-export.mjs fails `pnpm check` on anything else
// that needs a server (rewrites, redirects, headers…).
//
// NEXT_PUBLIC_API_MODE (F01d): "mock" answers the API from F01c's MSW mocks, "live" talks to drop-backend.
// Unset is mock under `next dev` and live under `next build`; any other value fails here. The resolved value is
// inlined, so the code only ever sees "mock" or "live", and a live build drops the mock import entirely.
//
// NEXT_PUBLIC_FAKE_LIVE_PORT (F20a): where the mock's live tickets point, always this checkout's fake live server
// (scripts/ports.mjs); a different value set in the shell or an .env file fails here. `api-mode.mjs build` sets it too,
// so it is in the build's cache key (turbo shares its cache between worktrees).

// `next/constants`' PHASE_DEVELOPMENT_SERVER; the string itself, because plain Node (the static-export guard)
// can't resolve `next/constants` without its `.js`.
const PHASE_DEVELOPMENT_SERVER = "phase-development-server";

/**
 * Mock mode only: Turbopack can't resolve msw's `"./browser"` export (its `"node": null` condition comes before
 * `"default"`), so point it at the file. Taken from the msw that @drop/api installs.
 */
function mswBrowserAlias(): string {
  const require = createRequire(join(import.meta.dirname, "../../packages/api/package.json"));
  const file = join(dirname(require.resolve("msw/package.json")), "lib/browser/index.js");
  return `./${relative(import.meta.dirname, file)}`;
}

export default function config(phase: string): NextConfig {
  const mode = resolveApiMode(process.env.NEXT_PUBLIC_API_MODE, {
    dev: phase === PHASE_DEVELOPMENT_SERVER,
  });
  return {
    output: "export",
    trailingSlash: true,
    images: { unoptimized: true },
    reactStrictMode: true,
    // F102: a desktop page's CSS stays on its own route. Turbopack's default (`true`) merged every desktop page's
    // skeleton and Winners' lazy desktop stylesheet into the one file every route loads (about 3.15 kB gzipped on each
    // phone's first load). The cost-based grouping with a low request cost (1000 bytes) keeps them apart, for one or two
    // more stylesheet requests fetched in parallel; CSS under about 1 kB can still merge. Guarded by
    // e2e/desktop-off-phone.spec.ts, not by `pnpm size`: the option is experimental, so re-check it on a Next upgrade.
    experimental: { cssChunking: { type: "graph", requestCost: 1000 } },
    transpilePackages: [
      "@drop/api",
      "@drop/core-ts",
      "@drop/i18n",
      "@drop/live",
      "@drop/telebirr",
      "@drop/ui",
    ],
    env: {
      NEXT_PUBLIC_API_MODE: mode,
      NEXT_PUBLIC_FAKE_LIVE_PORT: resolveFakeLivePort(process.env.NEXT_PUBLIC_FAKE_LIVE_PORT),
    },
    ...(mode === "mock"
      ? { turbopack: { resolveAlias: { "msw/browser": mswBrowserAlias() } } }
      : {}),
  };
}
