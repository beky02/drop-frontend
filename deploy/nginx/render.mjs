#!/usr/bin/env node
// Renders deploy/nginx/miniapp.conf.template for one deployment (F39; README.md here):
//
//   DROP_API_ORIGIN=… DROP_WS_ORIGIN=… DROP_IMAGE_ORIGINS=… DROP_FRAME_ANCESTORS=… \
//     node deploy/nginx/render.mjs apps/miniapp/out /etc/nginx/conf.d/miniapp.conf
//
// 1. The four origins must each be set: none has a default, and a value that isn't origins (a `;` would add a
//    directive, a quote would end the header) fails before anything is written.
// 2. `envsubst` fills exactly those four names, so nginx's own variables (`$uri`, `$drop_script_hashes`) stay.
// 3. Each page's inline scripts in `out/` become CSP sha256 sources in the conf's `map $uri` block, keyed by the file
//    nginx serves. The export's inline scripts change with every build, so render again with every build.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { findMockCode } from "../../scripts/api-mode.mjs";

export const TEMPLATE = join(dirname(fileURLToPath(import.meta.url)), "miniapp.conf.template");
export const MARKER = "# @script-hashes@";

const LABELS = String.raw`[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*(:\d{1,5})?`;
/** A wildcard covers subdomains of a name with at least two labels (`*.cdn.drop.et`, never `*.et`). */
const WILDCARD = String.raw`\*\.[A-Za-z0-9-]+\.[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*(:\d{1,5})?`;
const LOCAL = /^(localhost|127\.0\.0\.1)(:\d{1,5})?$/;
/**
 * Public suffixes of two labels or more, where anyone can own a name: a wildcard right over one would allow strangers'
 * hosts (F12f SEC-N1; F56: staging runs on Render and Vercel). Not the whole Public Suffix List: Ethiopia's second
 * levels and the hosting platforms this project may meet. A wildcard under a name below one (`*.cdn.drop.com.et`) stays.
 * To add one: the platform's entry in the PSL's private section, lower case, without `*.` or a port (a test checks each).
 */
export const PUBLIC_SUFFIXES = new Set([
  ...["com", "gov", "org", "edu", "net", "biz", "name", "info"].map((level) => `${level}.et`),
  "onrender.com",
  "vercel.app",
  "now.sh",
  "netlify.app",
  "herokuapp.com",
  "github.io",
  "githubusercontent.com",
  "pages.dev",
  "workers.dev",
  "r2.dev",
  "web.app",
  "firebaseapp.com",
  "appspot.com",
  "cloudfront.net",
  "amazonaws.com",
  "s3.amazonaws.com",
  "azurewebsites.net",
  "azureedge.net",
  "blob.core.windows.net",
  "fly.dev",
  "railway.app",
  "up.railway.app",
  "deno.dev",
  "ngrok.io",
  "ngrok-free.app",
  "trycloudflare.com",
  "co.uk",
  "com.au",
  // Image stores (security review SEC1).
  "blob.vercel-storage.com",
  "public.blob.vercel-storage.com",
  "supabase.co",
  "r2.cloudflarestorage.com",
  "digitaloceanspaces.com",
  "b-cdn.net",
  "storage.googleapis.com",
  "googleusercontent.com",
  "imgix.net",
]);
/** A wildcard host right over a public suffix (`*.onrender.com`), port and case aside. */
const overPublicSuffix = (host) => {
  if (!host.startsWith("*.")) return false;
  const base = host.slice(2).replace(/:\d+$/, "").toLowerCase();
  // Every AWS name (S3's per-region hosts, `s3.eu-west-1.amazonaws.com`…) is someone else's to hand out.
  return PUBLIC_SUFFIXES.has(base) || base.endsWith(".amazonaws.com");
};
/** Plain http and ws only to this machine (a test run); a deployment is https and wss. */
const origin =
  (schemes, insecure, { wildcard = false } = {}) =>
  (value) => {
    const host = wildcard ? `${WILDCARD}|${LABELS}` : LABELS;
    const match = new RegExp(String.raw`^(${schemes}|${insecure})://(${host})$`).exec(value);
    return (
      Boolean(match) &&
      (match[1] === schemes || LOCAL.test(match[2])) &&
      !overPublicSuffix(match[2])
    );
  };
const list = (one) => (value) => value.split(" ").every(one);

/** The four origins (README.md): what each may hold. Only the image hosts may use a wildcard (a CDN's names). */
export const VARIABLES = {
  DROP_API_ORIGIN: origin("https", "http"),
  DROP_WS_ORIGIN: origin("wss", "ws"),
  DROP_IMAGE_ORIGINS: list(origin("https", "http", { wildcard: true })),
  // The telebirr WebView's framing: 'none' when it loads the page top level, else the exact origins that frame it.
  DROP_FRAME_ANCESTORS: (value) =>
    value === "'none'" || list((one) => one === "'self'" || origin("https", "http")(one))(value),
};

/** The four origins from `env`, or an error naming each one unset or not origins. */
export function checkEnv(env) {
  const problems = [];
  for (const [name, valid] of Object.entries(VARIABLES)) {
    const value = env[name];
    if (value === undefined || value.trim() === "")
      problems.push(`${name} is not set (it has no default)`);
    else if (!valid(value))
      problems.push(`${name} isn't a space-separated list of origins: ${JSON.stringify(value)}`);
  }
  if (problems.length > 0) throw new Error(`render.mjs: ${problems.join("; ")}`);
  return Object.fromEntries(Object.keys(VARIABLES).map((name) => [name, env[name]]));
}

/** An HTML page's inline scripts' text, as the browser hashes it (CR LF read as LF); a script with `src` has none. */
export function inlineScripts(html) {
  const scripts = [];
  for (const [, attributes, text] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)) {
    if (/\ssrc\s*=/i.test(` ${attributes}`)) continue;
    scripts.push(text.replace(/\r\n?/g, "\n"));
  }
  return scripts;
}

/** A CSP hash source for a script's text. */
export const hashSource = (text) =>
  `'sha256-${createHash("sha256").update(text, "utf8").digest("base64")}'`;

function htmlFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return htmlFiles(path);
    return name.endsWith(".html") ? [path] : [];
  });
}

/** Every page in `out/` → its inline scripts' hash sources, keyed by the URI nginx serves it under. */
export function scriptHashes(outDir) {
  const pages = {};
  for (const file of htmlFiles(outDir).sort()) {
    const uri = `/${relative(outDir, file).split(sep).join("/")}`;
    const hashes = [...new Set(inlineScripts(readFileSync(file, "utf8")).map(hashSource))];
    if (hashes.length > 0) pages[uri] = hashes;
  }
  return pages;
}

/** The pages of `out/` with a `style` attribute or a `<style>` element, which `style-src-attr 'none'` blocks. */
export function inlineStyled(outDir) {
  return htmlFiles(outDir)
    .filter((file) => /<style[\s>]|\sstyle=/i.test(readFileSync(file, "utf8")))
    .map((file) => `/${relative(outDir, file).split(sep).join("/")}`)
    .sort();
}

/** The map's lines for `scriptHashes`' result. */
export function mapLines(pages, indent = "    ") {
  return Object.entries(pages).map(([uri, hashes]) => {
    if (/["\\\s;{}$]/.test(uri)) throw new Error(`render.mjs: a page name nginx can't key: ${uri}`);
    return `${indent}"${uri}" "${hashes.join(" ")}";`;
  });
}

/** `envsubst` with exactly the four names: every other `$…` is nginx's and stays as written. */
export function substitute(template, values) {
  const names = Object.keys(VARIABLES)
    .map((name) => `\${${name}}`)
    .join(" ");
  try {
    return execFileSync("envsubst", [names], {
      input: template,
      encoding: "utf8",
      env: { PATH: process.env.PATH ?? "", ...values },
    });
  } catch (error) {
    if (error?.code === "ENOENT")
      throw new Error(
        "render.mjs: envsubst isn't installed (GNU gettext: gettext-base, or brew install gettext)",
      );
    throw error;
  }
}

/** The rendered conf: the template with the four origins and the pages' script hashes. */
export function render({ template = readFileSync(TEMPLATE, "utf8"), env, outDir }) {
  const values = checkEnv(env);
  const marker = template.split("\n").find((line) => line.trim() === MARKER);
  if (!marker) throw new Error(`render.mjs: the template has no "${MARKER}" line`);
  // Never the mock build: its worker, fixtures and test bridge must not reach a deployment (security review SEC4).
  const mock = findMockCode(outDir);
  if (mock.workers.length > 0 || mock.markers.length > 0)
    throw new Error(
      `render.mjs: ${outDir} is a mock build (${[...mock.workers, ...mock.markers].slice(0, 3).join(", ")}): build it live`,
    );
  // Never a page with an inline style: the CSP sends `style-src-attr 'none'`, so it would ship broken (F42, review SEC1).
  const styled = inlineStyled(outDir);
  if (styled.length > 0)
    throw new Error(
      `render.mjs: ${styled.slice(0, 3).join(", ")} carry an inline style (a style attribute or <style>): the CSP refuses it`,
    );
  const pages = scriptHashes(outDir);
  if (!pages["/index.html"])
    throw new Error(`render.mjs: ${outDir} has no index.html with inline scripts`);
  const indent = marker.slice(0, marker.indexOf("#"));
  // A function: a replacement string would read `$&` and friends.
  const lines = mapLines(pages, indent).join("\n");
  const conf = substitute(template, values).replace(marker, () => lines);
  const left = /\$\{[^}]*\}/.exec(conf);
  if (left) throw new Error(`render.mjs: ${left[0]} is left in the conf`);
  return conf;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const [outDir, dest] = process.argv.slice(2);
  if (!outDir || !dest) {
    console.error("usage: node deploy/nginx/render.mjs <apps/miniapp/out> <rendered conf>");
    process.exit(2);
  }
  try {
    writeFileSync(dest, render({ env: process.env, outDir }));
    console.log(`render.mjs: wrote ${dest}`);
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}
