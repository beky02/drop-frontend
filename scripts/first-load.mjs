// What a phone downloads on a cold load of an exported page (moved here from .size-limit.js for F05b, so the
// mock-build check in scripts/api-mode.mjs reads the same list): the HTML (with its inline payload), every script
// and stylesheet it loads, and every font it preloads. `noModule` scripts are left out: module-capable WebViews never
// fetch them.
import { join } from "node:path";

const tags = (html, name) =>
  [...html.matchAll(new RegExp(`<${name}\\b[^>]*>`, "g"))].map((m) => m[0]);
const attr = (tag, name) => tag.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1];
const isNextAsset = (path) => typeof path === "string" && path.startsWith("/_next/");

/** The /_next/ files a page's HTML makes the browser download on first load, as paths under `outDir`. */
export function assetsOf(html, outDir) {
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
    join(outDir, path),
  );
}
