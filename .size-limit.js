// First-load budget per mini-app route (CLAUDE.md rule 10: < 300 KB gzipped). Next 16 no longer prints
// first-load sizes, so this reads each exported page and measures exactly what it loads: the HTML (with
// its inline payload) plus every script and stylesheet it references.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pageRoutes } from "./scripts/check-static-export.mjs";

const APP = "apps/miniapp";
const OUT = join(APP, "out");
const LIMIT = "300 KB";

if (!existsSync(OUT)) throw new Error(`${OUT} is missing: run \`pnpm build\` first.`);

/** The /_next/ scripts and stylesheets a page loads. */
function assetsOf(html) {
  const scripts = [...html.matchAll(/<script\b[^>]*\bsrc="(\/_next\/[^"]+)"/g)].map((m) => m[1]);
  const styles = [...html.matchAll(/<link\b[^>]*>/g)]
    .map((m) => m[0])
    .filter((tag) => /\brel="stylesheet"/.test(tag))
    .map((tag) => tag.match(/\bhref="(\/_next\/[^"]+)"/)?.[1])
    .filter(Boolean);
  return [...new Set([...scripts, ...styles])].map((path) => join(OUT, path));
}

export default pageRoutes(APP).map((route) => {
  const html = join(OUT, route, "index.html");
  return {
    name: `miniapp ${route}`,
    path: [html, ...assetsOf(readFileSync(html, "utf8"))],
    limit: LIMIT,
    gzip: true,
  };
});
