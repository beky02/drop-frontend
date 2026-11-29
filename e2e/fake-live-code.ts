// The fake live server's code fingerprint (F31b; main's live-socket regression, 29 Nov 2026). Playwright reuses a fake
// live server already on this checkout's port (`reuseExistingServer`), and `pnpm dev` keeps one running for days: after a
// contract sync or a change to the live package, that server still speaks the old messages, the mock build's live client
// refuses them and stays `connecting` (live-socket.spec.ts failed 3/3 on main for that reason). So the server reports the
// fingerprint of the code it started from, Playwright asks `/health/<this checkout's>`, and a stale server answers
// 409 (one older than this check, 404): not reused. Test infrastructure only.
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/**
 * What the server runs or sends: its own file, the ports script, the live package's and core-ts's code (not their tests:
 * the live package's testing imports core-ts; review Q8, L4), the WS contract. A sync changes `ws-types.ts` (its header
 * names the version): restart `pnpm dev` after one.
 */
export function fakeLiveSources(root = ROOT): string[] {
  const walk = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) return walk(path);
      return /\.ts$/.test(entry.name) && !/\.test\.ts$/.test(entry.name) ? [path] : [];
    });
  return [
    join(root, "e2e/fake-live-server.ts"),
    join(root, "e2e/fake-live-code.ts"),
    join(root, "scripts/ports.mjs"),
    join(root, "contracts/ws-events.schema.json"),
    ...walk(join(root, "packages/live/src")),
    ...walk(join(root, "packages/core-ts/src")),
  ]
    .map((path) => relative(root, path))
    .sort();
}

/** A short hash over those files' paths and contents: the same code, the same fingerprint. */
export function fakeLiveCode(
  root = ROOT,
  read: (path: string) => string = (path) => readFileSync(join(root, path), "utf8"),
): string {
  const hash = createHash("sha256");
  for (const path of fakeLiveSources(root)) hash.update(`${path}\0${read(path)}\0`);
  return hash.digest("hex").slice(0, 16);
}
