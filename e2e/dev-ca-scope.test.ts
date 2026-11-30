// F44 (AC 2, plan D2): drop-backend's dev CA is trusted by the real-backend smoke only. `NODE_EXTRA_CA_CERTS` (Node's
// extra roots) and `ignoreHTTPSErrors` (a browser context that takes any certificate) may appear in the smoke's config
// and the smoke itself, nowhere else in the code (the app, the packages, the other e2e, the scripts, any config), and
// never in a config's `use` (which would reach every context the smoke opens, F29b's page included).
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { afterAll, describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "..");
const NAMES = ["NODE_EXTRA_CA_CERTS", "ignoreHTTPSErrors"] as const;
/** Where either name may be: the smoke's config, the smoke, and this test. */
const ALLOWED = new Set([
  "playwright.smoke.config.ts",
  "e2e/live-backend.smoke.ts",
  "e2e/dev-ca-scope.test.ts",
]);
const SKIP = new Set([
  "node_modules",
  ".next",
  "out",
  ".turbo",
  "dist",
  "coverage",
  "test-results",
  "screenshots",
]);
const CODE = /\.(?:[cm]?[jt]sx?|json)$/;

/** The code under `root` that could set either: apps, packages, e2e, scripts, and the root's configs. */
function codeFiles(root: string): string[] {
  const found: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      if (SKIP.has(name)) continue;
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (CODE.test(name)) found.push(path);
    }
  };
  for (const dir of ["apps", "packages", "e2e", "scripts"]) {
    try {
      walk(join(root, dir));
    } catch {
      // not in this tree
    }
  }
  for (const name of readdirSync(root)) {
    if (/^(?:playwright.*|vitest.*|turbo|package)\.(?:[cm]?[jt]s|json)$/.test(name)) {
      found.push(join(root, name));
    }
  }
  return found;
}

/** Every file outside ALLOWED that names either, as "path: name". */
export function strayTrust(root: string): string[] {
  return codeFiles(root).flatMap((path) => {
    const where = relative(root, path).split("\\").join("/");
    if (ALLOWED.has(where)) return [];
    const text = readFileSync(path, "utf8");
    return NAMES.filter((name) => text.includes(name)).map((name) => `${where}: ${name}`);
  });
}

/** The text of a config's `use: { … }` block (braces matched), or "" without one. */
export function useBlock(config: string): string {
  const start = config.search(/\buse:\s*\{/);
  if (start < 0) return "";
  const open = config.indexOf("{", start);
  let depth = 0;
  for (let at = open; at < config.length; at += 1) {
    if (config[at] === "{") depth += 1;
    if (config[at] === "}") depth -= 1;
    if (depth === 0) return config.slice(open, at + 1);
  }
  return config.slice(open);
}

const temps: string[] = [];
afterAll(() => {
  for (const dir of temps.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe("the dev CA's reach (F44 AC 2)", () => {
  it("NODE_EXTRA_CA_CERTS and ignoreHTTPSErrors appear only in the smoke's config and the smoke", () => {
    expect(strayTrust(ROOT)).toEqual([]);
  });

  it("never in a Playwright config's `use`: no context but the room's takes any certificate", () => {
    for (const name of readdirSync(ROOT).filter((file) => /^playwright.*\.ts$/.test(file))) {
      expect(useBlock(readFileSync(join(ROOT, name), "utf8")), name).not.toContain(
        "ignoreHTTPSErrors",
      );
    }
  });

  it("finds one planted outside: a config's use, an app file, a script (the check isn't vacuous)", () => {
    const root = mkdtempSync(join(tmpdir(), "dev-ca-scope-"));
    temps.push(root);
    mkdirSync(join(root, "apps/miniapp/src"), { recursive: true });
    mkdirSync(join(root, "scripts"), { recursive: true });
    mkdirSync(join(root, "e2e"), { recursive: true });
    writeFileSync(
      join(root, "playwright.config.ts"),
      "export default { use: { viewport: { width: 1 }, ignoreHTTPSErrors: true } };",
    );
    writeFileSync(join(root, "apps/miniapp/src/live.ts"), "process.env.NODE_EXTRA_CA_CERTS = 'x';");
    writeFileSync(join(root, "scripts/run.mjs"), "const ok = 1;");
    writeFileSync(join(root, "e2e/live-backend.smoke.ts"), "ignoreHTTPSErrors: true");
    expect(strayTrust(root)).toEqual([
      "apps/miniapp/src/live.ts: NODE_EXTRA_CA_CERTS",
      "playwright.config.ts: ignoreHTTPSErrors",
    ]);
    expect(useBlock(readFileSync(join(root, "playwright.config.ts"), "utf8"))).toContain(
      "ignoreHTTPSErrors",
    );
  });
});
