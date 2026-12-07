// First-load budget per mini-app route (CLAUDE.md rule 10: < 300 KB). Next 16 no longer prints
// first-load sizes, so this reads each exported page and measures what a phone downloads on a cold
// load (scripts/first-load.mjs).
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pageRoutes } from "./scripts/check-static-export.mjs";
import { assetsOf } from "./scripts/first-load.mjs";

const APP = "apps/miniapp";
const OUT = join(APP, "out");
// The gate is CLAUDE.md rule 10's 300 KB budget per route. It was 290 KB (docs/v2/plan.md §4; F36 AC 4) until the
// owner's "do not worry about the under 290 KB for now" (7 Dec 2026).
const LIMIT = "300 KB";

if (!existsSync(OUT)) throw new Error(`${OUT} is missing: run \`pnpm build\` first.`);
// The budget is the live build's: a mock out/ (after `pnpm build:mock`, `pnpm screens` or e2e) would be measured
// with the mock loader in it.
if (existsSync(join(OUT, "mockServiceWorker.js"))) {
  throw new Error(`${OUT} is a mock build: run \`pnpm build\` (live) before \`pnpm size\`.`);
}

export default pageRoutes(APP).map((route) => {
  const html = join(OUT, route, "index.html");
  return {
    name: `miniapp ${route}`,
    path: [html, ...assetsOf(readFileSync(html, "utf8"), OUT)],
    limit: LIMIT,
    // Fonts are woff2 (already compressed); gzip barely changes them, so one setting fits all.
    gzip: true,
  };
});
