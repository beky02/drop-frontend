#!/usr/bin/env node
// Serves a static export the way production nginx will (F12): try_files $uri $uri.html $uri/ =404.
// Playwright runs the e2e suite against it, so tests see exactly the files that ship.
//
//   node scripts/serve-static.mjs [dir] [port]      defaults: apps/miniapp/out, this checkout's static port (4173 in the
//                                                  main checkout; scripts/ports.mjs)
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { portsFor } from "./ports.mjs";

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".map": "application/json",
};

const isFile = (path) => existsSync(path) && statSync(path).isFile();

/** The file nginx's try_files would answer with, or null for a 404. Never leaves `root`. */
export function resolveRequest(root, urlPath) {
  let path;
  try {
    path = decodeURIComponent(urlPath.split("?")[0] ?? "/");
  } catch {
    return null;
  }
  const target = normalize(join(root, path));
  if (target !== root && !target.startsWith(root + sep)) return null;
  for (const candidate of [target, `${target}.html`, join(target, "index.html")]) {
    if (isFile(candidate)) return candidate;
  }
  return null;
}

export function createStaticServer(dir) {
  const root = resolve(dir);
  return createServer((req, res) => {
    const file = resolveRequest(root, req.url ?? "/");
    const notFound = join(root, "404.html");
    const [status, body] = file ? [200, file] : [404, isFile(notFound) ? notFound : null];
    res.writeHead(status, {
      "content-type": body ? (TYPES[extname(body)] ?? "application/octet-stream") : "text/plain",
      "cache-control": "no-store",
    });
    if (body) createReadStream(body).pipe(res);
    else res.end("Not found");
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const [dir = "apps/miniapp/out", port = String(portsFor().static)] = process.argv.slice(2);
  if (!existsSync(dir)) {
    console.error(`${dir} doesn't exist: build the mini-app first (pnpm build).`);
    process.exit(1);
  }
  createStaticServer(dir).listen(Number(port), "127.0.0.1", () => {
    console.log(`serving ${dir} on http://127.0.0.1:${port}`);
  });
}
