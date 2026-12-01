// F44 (AC 2, plan D2; review Q1–Q3, SEC1, SEC2, S1): drop-backend's dev CA is trusted by the real-backend smoke only.
// - `NODE_EXTRA_CA_CERTS` (Node's extra roots) is set only by the smoke's global setup (the smoke reads it back).
// - `ignoreHTTPSErrors` (a browser context that takes any certificate) appears only in the smoke, once, in the room's own
//   `browser.newContext`, never in a `test.use` (a config can't name it at all).
// - No other way of switching certificate checks off appears anywhere: Node's TLS switch, `rejectUnauthorized`,
//   Chromium's `--ignore-certificate-errors` flags.
// - The global setup is named by the smoke's config (and the smoke reads its helpers), nowhere else.
// Scanned: the code in apps, packages, e2e and scripts, the root's configs, and the CI workflows.
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { afterAll, describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "..");
const SELF = "e2e/dev-ca-scope.test.ts";
const SMOKE = "e2e/live-backend.smoke.ts";
const SETUP = "e2e/smoke-dev-ca.setup.ts";
/** Its own test (F12g SEC2): imports `untrustable` only, never the setup that trusts the CA. */
const SETUP_TEST = "e2e/smoke-dev-ca.setup.test.ts";

/** Each name, and the only files it may be in. */
const ALLOWED: Record<string, readonly string[]> = {
  NODE_EXTRA_CA_CERTS: [SETUP, SMOKE],
  ignoreHTTPSErrors: [SMOKE],
  "smoke-dev-ca.setup": ["playwright.smoke.config.ts", SMOKE, SETUP_TEST],
  NODE_TLS_REJECT_UNAUTHORIZED: [],
  rejectUnauthorized: [],
  "ignore-certificate-errors": [],
};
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

/** The files under `root` that could reach a certificate check. A missing tree is skipped; any other error throws. */
function scanned(root: string): string[] {
  const found: string[] = [];
  const walk = (dir: string, take: RegExp) => {
    for (const name of readdirSync(dir)) {
      if (SKIP.has(name)) continue;
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path, take);
      else if (take.test(name)) found.push(path);
    }
  };
  for (const dir of ["apps", "packages", "e2e", "scripts"]) {
    if (existsSync(join(root, dir))) walk(join(root, dir), CODE);
  }
  if (existsSync(join(root, ".github"))) walk(join(root, ".github"), /\.ya?ml$/);
  for (const name of readdirSync(root)) {
    if (/^(?:playwright.*|vitest.*|turbo|package)\.(?:[cm]?[jt]s|json)$/.test(name))
      found.push(join(root, name));
  }
  return found;
}

/** Every name in a file it may not be in, as "path: name". */
export function strayTrust(root: string): string[] {
  return scanned(root).flatMap((path) => {
    const where = relative(root, path).split("\\").join("/");
    if (where === SELF) return [];
    const text = readFileSync(path, "utf8");
    return Object.entries(ALLOWED)
      .filter(([name, files]) => text.includes(name) && !files.includes(where))
      .map(([name]) => `${where}: ${name}`);
  });
}

/** The smoke's `ignoreHTTPSErrors` properties: where each is, and whether in a `browser.newContext({…})` or a `test.use`. */
export function contextsTakingAnyCertificate(smoke: string) {
  return [...smoke.matchAll(/ignoreHTTPSErrors\s*:/g)].map((match) => {
    const before = smoke.slice(0, match.index);
    const opened = Math.max(
      before.lastIndexOf("browser.newContext("),
      before.lastIndexOf("test.use("),
    );
    const call =
      opened < 0 ? null : before.slice(opened).startsWith("test.use(") ? "test.use" : "newContext";
    // Still inside that call's argument: its parentheses aren't closed before the property.
    const inside = opened >= 0 && depthOf(before.slice(opened)) > 0;
    return { at: match.index, call: inside ? call : null };
  });
}

function depthOf(text: string): number {
  let depth = 0;
  for (const char of text) {
    if (char === "(") depth += 1;
    if (char === ")") depth -= 1;
  }
  return depth;
}

const temps: string[] = [];
afterAll(() => {
  for (const dir of temps.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe("the dev CA's reach (F44 AC 2)", () => {
  it("each name only where it may be: the CA in the smoke's setup, any-certificate in the smoke, no other TLS switch", () => {
    expect(strayTrust(ROOT)).toEqual([]);
  });

  it("the smoke takes any certificate in one context, the room's own `browser.newContext`, never in a test.use", () => {
    expect(
      contextsTakingAnyCertificate(readFileSync(join(ROOT, SMOKE), "utf8")).map(({ call }) => call),
    ).toEqual(["newContext"]);
  });

  it("finds what's planted: a config's projects, a script, a workflow, an app file, the setup (the checks aren't vacuous)", () => {
    const root = mkdtempSync(join(tmpdir(), "dev-ca-scope-"));
    temps.push(root);
    const plant = (path: string, text: string) => {
      mkdirSync(dirname(join(root, path)), { recursive: true });
      writeFileSync(join(root, path), text);
    };
    plant(
      "playwright.config.ts",
      "export default { projects: [{ use: { ignoreHTTPSErrors: true } }] };",
    );
    plant("scripts/run.mjs", "process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';");
    plant(".github/workflows/ci.yml", "env:\n  NODE_EXTRA_CA_CERTS: /tmp/ca.pem\n");
    plant("apps/miniapp/src/live.ts", "connect({ rejectUnauthorized: false });");
    plant(SETUP, "process.env.NODE_EXTRA_CA_CERTS = ca; // ignoreHTTPSErrors");
    plant(SMOKE, "browser.newContext({ ignoreHTTPSErrors: true }); import './smoke-dev-ca.setup';");
    plant("e2e/other.ts", "import x from './smoke-dev-ca.setup';");
    expect(strayTrust(root).sort()).toEqual(
      [
        ".github/workflows/ci.yml: NODE_EXTRA_CA_CERTS",
        "apps/miniapp/src/live.ts: rejectUnauthorized",
        "e2e/other.ts: smoke-dev-ca.setup",
        `${SETUP}: ignoreHTTPSErrors`,
        "playwright.config.ts: ignoreHTTPSErrors",
        "scripts/run.mjs: NODE_TLS_REJECT_UNAUTHORIZED",
      ].sort(),
    );
    const smoke = [
      "const room = await browser.newContext({ viewport, ignoreHTTPSErrors: true });",
      "test.use({ ignoreHTTPSErrors: true });",
      "const options = { ignoreHTTPSErrors: true };",
    ].join("\n");
    expect(contextsTakingAnyCertificate(smoke).map(({ call }) => call)).toEqual([
      "newContext",
      "test.use",
      null,
    ]);
  });
});
