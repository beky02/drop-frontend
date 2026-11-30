// F46 (0.13.28): V2 names a phase by its `kind` only; V1's index-based names (`PHASE_NAMES`, `assertPhase`,
// `PhaseBadge`) would name a 6–8-phase drop's null-kind phases by position, or throw on a sixth. Only V1's unrouted
// Detail may import them (until it goes, BACKLOG F04g).
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = join(__dirname, "../..");
/** V1's Detail (unrouted): the only files allowed the index-based names. */
const V1 = new Set(["features/drop/detail-content.tsx"]);
const INDEX_NAMES = /\b(PHASE_NAMES|assertPhase|PhaseBadge)\b/;

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

describe("the phase word comes from `kind` only (F46)", () => {
  it("no V2 file imports V1's index-based phase names", () => {
    const offenders = sources(SRC)
      .map((path) => relative(SRC, path))
      .filter((file) => !V1.has(file))
      .filter((file) => {
        const text = readFileSync(join(SRC, file), "utf8");
        return (
          text.split("\n").some((line) => /^\s*import\b/.test(line) && INDEX_NAMES.test(line)) ||
          /import\s*\{[^}]*\b(PHASE_NAMES|assertPhase|PhaseBadge)\b[^}]*\}\s*from/s.test(text)
        );
      });
    expect(offenders).toEqual([]);
  });
});
