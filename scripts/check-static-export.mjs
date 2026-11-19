#!/usr/bin/env node
// Enforces CLAUDE.md rule 1 for apps/miniapp: the mini-app is a static export served from files inside
// the telebirr WebView. `next build` already fails on Server Actions, cookies, proxy and dynamic
// segments, but only warns on rewrites/redirects/headers, so this guard checks the whole list.
//
//   node scripts/check-static-export.mjs --source   source + next.config (part of `pnpm check`)
//   node scripts/check-static-export.mjs --out      one HTML file per route in out/ (after the build)
//   --app <dir>                                     app to check (default apps/miniapp)
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, join, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";

const SOURCE_FILE = /\.(tsx?|jsx?|mjs|cjs)$/;

const SOURCE_RULES = [
  {
    rule: "server-action",
    test: /^\s*["']use server["']/m,
    message: "Server Actions need a server; send mutations to the API from the client.",
  },
  {
    rule: "next-headers",
    test: /from\s+["']next\/headers["']/,
    message: "cookies(), headers() and draftMode() need a server.",
  },
  {
    rule: "next-server",
    test: /from\s+["']next\/server["']/,
    message: "next/server is for proxy and route handlers, which a static export can't run.",
  },
  {
    rule: "dynamic-rendering",
    test: /export\s+const\s+(dynamic\s*=\s*["']force-dynamic["']|revalidate\s*=|dynamicParams\s*=\s*true)/,
    message: "Dynamic rendering and ISR need a server; the export is built once.",
  },
];

/** Every file under `dir` (relative paths with forward slashes), skipping build output. */
function walk(dir, root = dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    if (["node_modules", ".next", "out", ".turbo"].includes(name)) return [];
    const full = join(dir, name);
    return statSync(full).isDirectory()
      ? walk(full, root)
      : [relative(root, full).split(sep).join("/")];
  });
}

/** Source rules: file contents and file-system conventions that need a server. */
export function checkSource(appDir) {
  const violations = [];
  const files = walk(appDir);
  for (const file of files) {
    const name = basename(file);
    const inApp = file.startsWith("app/");
    if (/^(src\/)?(middleware|proxy)\.(ts|js|mjs)$/.test(file)) {
      violations.push({ file, rule: "proxy", message: "Proxy (middleware) needs a server." });
    }
    if (inApp && /^route\.(tsx?|jsx?)$/.test(name)) {
      violations.push({
        file,
        rule: "route-handler",
        message: "Route handlers need a server; the API is drop-backend.",
      });
    }
    if (inApp && file.split("/").some((part) => part.startsWith("["))) {
      violations.push({
        file,
        rule: "dynamic-segment",
        message: "No dynamic segments: use ?id= with useSearchParams inside <Suspense>.",
      });
    }
    if (inApp && file.split("/").some((part) => /^\(\.{1,3}\)/.test(part))) {
      violations.push({
        file,
        rule: "intercepting-route",
        message: "Intercepting routes need a server.",
      });
    }
    if ((inApp || file.startsWith("src/")) && SOURCE_FILE.test(name)) {
      const text = readFileSync(join(appDir, file), "utf8");
      for (const { rule, test, message } of SOURCE_RULES) {
        if (test.test(text)) violations.push({ file, rule, message });
      }
    }
  }
  return violations;
}

/** next.config rules: the export settings are on and nothing that needs a server is configured. */
export async function checkConfig(appDir) {
  const file = ["next.config.ts", "next.config.mjs", "next.config.js"].find((f) =>
    existsSync(join(appDir, f)),
  );
  if (!file)
    return [{ file: "next.config.ts", rule: "config-missing", message: "No next.config found." }];

  const mod = await import(`${pathToFileURL(resolve(appDir, file)).href}?t=${Date.now()}`);
  const exported = mod.default;
  const config =
    typeof exported === "function"
      ? await exported("phase-production-build", { defaultConfig: {} })
      : exported;

  const violations = [];
  const flag = (rule, message) => violations.push({ file, rule, message });
  if (config?.output !== "export") flag("output", "output must be 'export'.");
  if (config?.trailingSlash !== true)
    flag("trailing-slash", "trailingSlash must be true (one folder per route for nginx).");
  if (config?.images?.unoptimized !== true && !config?.images?.loader) {
    flag(
      "images",
      "images.unoptimized must be true (or a custom loader): the default loader needs a server.",
    );
  }
  for (const key of ["rewrites", "redirects", "headers"]) {
    if (config?.[key] !== undefined)
      flag(key, `${key} need a server; a static export ignores them.`);
  }
  return violations;
}

/** The route each `app/**\/page.*` file exports to, e.g. app/drop/live/page.tsx → /drop/live. */
export function pageRoutes(appDir) {
  return walk(join(appDir, "app"))
    .filter((f) => /(^|\/)page\.(tsx?|jsx?)$/.test(f))
    .map((f) => f.split("/").slice(0, -1))
    .filter((parts) => !parts.some((p) => p.startsWith("_"))) // private folders are not routes
    .map((parts) => {
      // Route groups `(name)` and parallel-route slots `@name` don't appear in the URL.
      const url = parts.filter((p) => !/^\(.*\)$/.test(p) && !p.startsWith("@"));
      return `/${url.join("/")}`;
    })
    .sort();
}

/** Built-output rule: every page became `out/<route>/index.html` (trailingSlash). */
export function checkOut(appDir) {
  const out = join(appDir, "out");
  if (!existsSync(out))
    return [{ file: "out/", rule: "out-missing", message: "No out/ folder: run the build first." }];
  return pageRoutes(appDir)
    .map((route) => ({ route, file: join("out", route, "index.html").split(sep).join("/") }))
    .filter(({ file }) => !existsSync(join(appDir, file)))
    .map(({ route, file }) => ({
      file,
      rule: "html-missing",
      message: `Route ${route} has no HTML file.`,
    }));
}

async function main(argv) {
  const appIndex = argv.indexOf("--app");
  const appDir = resolve(appIndex >= 0 ? argv[appIndex + 1] : "apps/miniapp");
  const mode = argv.includes("--out") ? "out" : "source";
  const violations =
    mode === "out" ? checkOut(appDir) : [...checkSource(appDir), ...(await checkConfig(appDir))];

  const label = relative(process.cwd(), appDir) || ".";
  if (violations.length === 0) {
    const detail =
      mode === "out" ? `${pageRoutes(appDir).length} routes exported` : "no server-only features";
    console.log(`static export (${mode}) OK: ${label}, ${detail}.`);
    return 0;
  }
  console.error(`static export (${mode}) FAILED for ${label} (CLAUDE.md rule 1):`);
  for (const v of violations) console.error(`  ${v.file}: [${v.rule}] ${v.message}`);
  return 1;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  process.exitCode = await main(process.argv.slice(2));
}
