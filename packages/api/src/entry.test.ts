// The mini-app imports `@drop/api` in every build, live ones included: the mocks and MSW must never be
// reachable from it (they live behind `@drop/api/mocks*`). F01d's mock-free check proves it on the built
// output; this keeps the source honest.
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
    // Side-effect imports have no `from`: `import "./mocks/node";`
    ...text.matchAll(/^\s*import\s+["']([^"']+)["']/gm),
  ].map((m) => m[1]!);
  seen.set(file, specifiers);
  for (const specifier of specifiers) {
    if (!specifier.startsWith(".")) continue;
    const base = resolve(dirname(file), specifier);
    const target = [`${base}.ts`, `${base}.d.ts`, resolve(base, "index.ts")].find(existsSync);
    if (target) importGraph(target, seen);
  }
  return seen;
}

describe("@drop/api entry", () => {
  it("the main entry imports neither the mocks nor msw", () => {
    const graph = importGraph(resolve(SRC, "index.ts"));
    const files = [...graph.keys()].map((file) => file.slice(SRC.length + 1));
    const specifiers = [...graph.values()].flat();
    expect(files).toContain("client.ts");
    expect(files.filter((file) => file.startsWith("mocks/"))).toEqual([]);
    expect(specifiers.filter((s) => /^msw(\/|$)|^openapi-msw$|mocks/.test(s))).toEqual([]);
  });

  it("the mock entries are separate exports", () => {
    const pkg = JSON.parse(readFileSync(resolve(SRC, "../package.json"), "utf8")) as {
      exports: Record<string, string>;
    };
    expect(pkg.exports).toEqual({
      ".": "./src/index.ts",
      "./mocks": "./src/mocks/index.ts",
      "./mocks/browser": "./src/mocks/browser.ts",
      "./mocks/node": "./src/mocks/node.ts",
    });
  });
});
