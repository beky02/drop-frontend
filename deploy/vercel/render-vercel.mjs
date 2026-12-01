#!/usr/bin/env node
// The mini-app's Vercel deploy (F56; README.md here): after each release build, Vercel's Build Output from the export.
//
//   DROP_API_ORIGIN=… DROP_WS_ORIGIN=… DROP_IMAGE_ORIGINS=… DROP_FRAME_ANCESTORS=… \
//     node deploy/vercel/render-vercel.mjs apps/miniapp/out .vercel/output
//
// It writes `<dest>/static/` (the export) and `<dest>/config.json` (Build Output API v3 routes), never a `vercel.json`:
// Vercel reads that before the build, and these routes carry this build's own inline-script hashes.
// 1. The same checks as the nginx kit (deploy/nginx/render.mjs): the four origins required and checked, never a mock
//    build, never a page with an inline style; and the API base the build was given must be DROP_API_ORIGIN.
// 2. The same headers: the CSP and the three others are read from the nginx template's own server block, so one policy
//    serves both hosts; each page's CSP carries its own inline scripts' hashes.
// 3. Vercel matches routes on the request path, not the file it serves (nginx's `$uri`): each page gets one route for
//    `/x`, `/x/` and `/x/index.html`; the rest one default route that carries the 404 page's hashes (an unknown path is
//    served it). The header routes never overlap, so no header depends on which of two matching rules wins.
// 4. `/d/<code>` goes to the API's share page (`GET /share/{code}`; drop-backend B28: staging has no share server).
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { findMockCode } from "../../scripts/api-mode.mjs";
import { TEMPLATE, checkEnv, inlineStyled, scriptHashes } from "../nginx/render.mjs";

const IMMUTABLE = "public, max-age=31536000, immutable";
/** A share link's code as the contract's share host reads it: `DR-`, `DR` or nothing, then 5 letters or digits. */
const SHARE = "^/d/((?:[Dd][Rr]-?)?[A-Za-z0-9]{5})/?$";

/** The nginx template's server-level headers (the CSP with its `$drop_script_hashes` and `${DROP_…}` still in it). */
export function templateHeaders(template = readFileSync(TEMPLATE, "utf8")) {
  // The server block up to its first `location` directive (a comment may say the word before it).
  const start = template.indexOf("server {");
  const end = start + template.slice(start).search(/^\s*location\s/m);
  const server = template.slice(start, end);
  const headers = {};
  // Only directives: a commented-out `# add_header` is no header (review Q1).
  for (const [, name, value] of server.matchAll(/^\s*add_header ([A-Za-z-]+) "([^"]*)" always;/gm))
    headers[name] = value;
  for (const name of [
    "Content-Security-Policy",
    "X-Content-Type-Options",
    "Referrer-Policy",
    "Permissions-Policy",
  ]) {
    if (!headers[name])
      throw new Error(`render-vercel.mjs: the nginx template's server block has no ${name}`);
  }
  return headers;
}

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The request paths a page is served under: `/x`, `/x/`, `/x/index.html` (Home: `/`, `/index.html`); any other file as is. */
export function pagePattern(uri) {
  if (!/^\/[A-Za-z0-9/._-]+$/.test(uri))
    throw new Error(`render-vercel.mjs: a page name a route can't match safely: ${uri}`);
  if (uri === "/index.html") return "/(?:index\\.html)?";
  if (uri.endsWith("/index.html"))
    return `${escape(uri.slice(0, -"/index.html".length))}(?:/|/index\\.html)?`;
  return escape(uri);
}

/**
 * The Build Output config for `out/` and the four origins: the share rewrite, one header route per page, the hashed
 * assets', the default's, then the filesystem and the 404 page. Throws, before anything is written, on what the nginx kit
 * refuses and on an API base other than DROP_API_ORIGIN.
 */
export function vercelConfig({ outDir, env, template }) {
  const values = checkEnv(env);
  const base = env.NEXT_PUBLIC_API_BASE_URL;
  if (base !== undefined && base !== "" && new URL(base).origin !== values.DROP_API_ORIGIN)
    throw new Error(
      `render-vercel.mjs: NEXT_PUBLIC_API_BASE_URL (${base}) isn't on DROP_API_ORIGIN (${values.DROP_API_ORIGIN}): the CSP would block every API call`,
    );
  const mock = findMockCode(outDir);
  if (mock.workers.length > 0 || mock.markers.length > 0)
    throw new Error(
      `render-vercel.mjs: ${outDir} is a mock build (${[...mock.workers, ...mock.markers].slice(0, 3).join(", ")}): build it with \`pnpm build:release\``,
    );
  const styled = inlineStyled(outDir);
  if (styled.length > 0)
    throw new Error(
      `render-vercel.mjs: ${styled.slice(0, 3).join(", ")} carry an inline style (a style attribute or <style>): the CSP refuses it`,
    );
  const pages = scriptHashes(outDir);
  for (const page of ["/index.html", "/404.html"]) {
    if (!pages[page])
      throw new Error(`render-vercel.mjs: ${outDir} has no ${page} with inline scripts`);
  }

  const shared = templateHeaders(template);
  /** A value with the four origins filled in; a `${…}` without one, or any nginx variable left, is refused (Q1). */
  const fill = (value) => {
    const filled = value.replace(/\$\{([A-Za-z_]+)\}/g, (_, name) => {
      if (!(name in values))
        throw new Error(
          `render-vercel.mjs: the nginx template uses \${${name}}, which has no value here`,
        );
      return values[name];
    });
    if (filled.includes("$"))
      throw new Error(`render-vercel.mjs: a header still holds a variable: ${filled}`);
    return filled;
  };
  /** Every header nginx's server block sends, its CSP with these hashes, and the path's Cache-Control (Q1). */
  const headers = (hashes, cache) => ({
    ...Object.fromEntries(
      Object.entries(shared).map(([name, value]) => [
        name,
        fill(
          name === "Content-Security-Policy"
            ? value.replace("$drop_script_hashes", hashes.join(" "))
            : value,
        ),
      ]),
    ),
    "Cache-Control": cache,
  });
  const notFound = pages["/404.html"];
  const patterns = Object.keys(pages).map(pagePattern);
  return {
    version: 3,
    routes: [
      // First and final: the API's page keeps its own headers, never a page's CSP.
      // GET and HEAD only, as the contract's share host (any other method: the 404 page; security review SEC3).
      { src: SHARE, methods: ["GET", "HEAD"], dest: `${values.DROP_API_ORIGIN}/v1/share/$1` },
      ...Object.entries(pages).map(([uri, hashes]) => ({
        src: `^${pagePattern(uri)}$`,
        headers: headers(hashes, "no-cache"),
        continue: true,
      })),
      // `[\s\S]`, not `.`: a decoded %0A in a path still gets a header route (security review SEC2).
      { src: "^/_next/static/[\\s\\S]*$", headers: headers(notFound, IMMUTABLE), continue: true },
      {
        src: `^(?!(?:${patterns.join("|")})$)(?!/_next/static/)[\\s\\S]*$`,
        headers: headers(notFound, "no-cache"),
        continue: true,
      },
      { handle: "filesystem" },
      // The 404 page with its own headers, asked again: never a missing chunk's year-long cache (review Q3).
      { src: "^/", dest: "/404.html", status: 404, headers: headers(notFound, "no-cache") },
    ],
  };
}

/**
 * What the routes do for a request path up to the filesystem, as Vercel processes them (in order; a route with
 * `continue` applies its headers and goes on; one with a `dest` and no `continue` ends there): its headers, and the
 * rewrite's `dest` when one ends it. The tests and `e2e/live-build.spec.ts` read the deploy through this.
 */
export function routeFor(config, pathname) {
  const headers = {};
  for (const route of config.routes) {
    if (route.handle) break;
    if (!new RegExp(route.src).test(pathname)) continue;
    Object.assign(headers, route.headers ?? {});
    if (!route.continue) {
      const dest = route.dest ? pathname.replace(new RegExp(route.src), route.dest) : undefined;
      return { headers, dest, status: route.status };
    }
  }
  return { headers };
}

/** The headers the routes give a request path. */
export const headersFor = (config, pathname) => routeFor(config, pathname).headers;

/** What a Build Output this script writes holds: anything else in `dest` (a `vercel build`'s functions) is refused. */
const OURS = new Set(["static", "config.json"]);

/**
 * The Build Output: the config first (it throws before anything is written); then the old one's files go, the export is
 * copied, and `config.json` is written last, so a copy that fails midway leaves no config to deploy (review Q4).
 */
export function writeOutput({ outDir, dest, env }) {
  const config = vercelConfig({ outDir, env });
  mkdirSync(dest, { recursive: true });
  const foreign = readdirSync(dest).filter((name) => !OURS.has(name));
  if (foreign.length > 0)
    throw new Error(
      `render-vercel.mjs: ${dest} holds ${foreign.join(", ")}, not this script's: clear it first`,
    );
  rmSync(join(dest, "config.json"), { force: true });
  rmSync(join(dest, "static"), { recursive: true, force: true });
  cpSync(outDir, join(dest, "static"), { recursive: true });
  writeFileSync(join(dest, "config.json"), `${JSON.stringify(config, null, 2)}\n`);
  return config;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const [outDir, dest] = process.argv.slice(2);
  if (!outDir || !dest) {
    console.error(
      "usage: node deploy/vercel/render-vercel.mjs <apps/miniapp/out> <.vercel/output>",
    );
    process.exit(2);
  }
  try {
    writeOutput({ outDir, dest, env: process.env });
    const pages = Object.keys(scriptHashes(outDir)).length;
    console.log(`render-vercel.mjs: wrote ${dest} (${pages} pages, each with its own CSP)`);
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}
