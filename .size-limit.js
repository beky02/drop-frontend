// First-load budget per mini-app route (CLAUDE.md rule 10: < 300 KB). Next 16 no longer prints
// first-load sizes, so this reads each exported page and measures what a phone downloads on a cold
// load: the HTML (with its inline payload), every script and stylesheet it loads, and every font it
// preloads. `noModule` scripts are left out: module-capable WebViews never fetch them.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pageRoutes } from "./scripts/check-static-export.mjs";

const APP = "apps/miniapp";
const OUT = join(APP, "out");
const LIMIT = "300 KB";

if (!existsSync(OUT)) throw new Error(`${OUT} is missing: run \`pnpm build\` first.`);
// The budget is the live build's: a mock out/ (after `pnpm build:mock`, `pnpm screens` or e2e) would be measured
// with the mock loader in it.
if (existsSync(join(OUT, "mockServiceWorker.js"))) {
  throw new Error(`${OUT} is a mock build: run \`pnpm build\` (live) before \`pnpm size\`.`);
}

const tags = (html, name) =>
  [...html.matchAll(new RegExp(`<${name}\\b[^>]*>`, "g"))].map((m) => m[0]);
const attr = (tag, name) => tag.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1];
const isNextAsset = (path) => typeof path === "string" && path.startsWith("/_next/");

/** The /_next/ files a page makes the browser download on first load. */
export function assetsOf(html) {
  const scripts = tags(html, "script")
    .filter((tag) => !/\bnomodule\b/i.test(tag))
    .map((tag) => attr(tag, "src"));
  const links = tags(html, "link");
  const styles = links
    .filter((tag) => attr(tag, "rel") === "stylesheet")
    .map((tag) => attr(tag, "href"));
  const fonts = links
    .filter((tag) => attr(tag, "rel") === "preload" && attr(tag, "as") === "font")
    .map((tag) => attr(tag, "href"));
  return [...new Set([...scripts, ...styles, ...fonts].filter(isNextAsset))].map((path) =>
    join(OUT, path),
  );
}

export default pageRoutes(APP).map((route) => {
  const html = join(OUT, route, "index.html");
  return {
    name: `miniapp ${route}`,
    path: [html, ...assetsOf(readFileSync(html, "utf8"))],
    limit: LIMIT,
    // Fonts are woff2 (already compressed); gzip barely changes them, so one setting fits all.
    gzip: true,
  };
});
