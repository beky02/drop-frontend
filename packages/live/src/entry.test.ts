// The mini-app bundles `@drop/live`: its main entry must never reach the test fake, the scripts, the schema
// validator, ajv or the schema JSON (they live behind `@drop/live/testing` and `@drop/live/validate`).
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const SRC = dirname(fileURLToPath(import.meta.url));

/** Every module specifier reachable from `file` through static and dynamic imports and re-exports. */
function importGraph(file: string, seen = new Map<string, string[]>()): Map<string, string[]> {
  if (seen.has(file)) return seen;
  const text = readFileSync(file, "utf8");
  const specifiers = [
    ...text.matchAll(/(?:import|export)\s[^;]*?from\s+["']([^"']+)["']/g),
    ...text.matchAll(/import\(\s*["']([^"']+)["']\s*\)/g),
    ...text.matchAll(/^\s*import\s+["']([^"']+)["']/gm),
  ].map((m) => m[1]!);
  seen.set(file, specifiers);
  for (const specifier of specifiers) {
    if (!specifier.startsWith(".")) continue;
    const base = resolve(dirname(file), specifier);
    const target = [`${base}.ts`, `${base}.tsx`, resolve(base, "index.ts")].find(existsSync);
    if (target) importGraph(target, seen);
  }
  return seen;
}

describe("@drop/live entry", () => {
  it("the main entry imports neither the testing helpers nor ajv nor the schema", () => {
    const graph = importGraph(resolve(SRC, "index.ts"));
    const files = [...graph.keys()].map((file) => file.slice(SRC.length + 1));
    const specifiers = [...graph.values()].flat();
    expect(files).toEqual(
      expect.arrayContaining([
        "client.ts",
        "drop-state.ts",
        "react.tsx",
        "time-sync.ts",
        "view.ts",
      ]),
    );
    expect(files.filter((file) => file.startsWith("testing/") || file === "validate.ts")).toEqual(
      [],
    );
    expect(specifiers.filter((s) => /ajv|\.json$|testing|validate|msw|mocks/.test(s))).toEqual([]);
  });
});
