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

/** A file that brings in an index-based name: an import or re-export of it, or `@drop/ui`'s whole root (`ui.PhaseBadge`). */
function usesIndexNames(text: string): boolean {
  const statements = text.match(/^\s*(import|export)\b[^;]*;/gms) ?? [];
  return (
    statements.some((statement) => INDEX_NAMES.test(statement)) ||
    /import\s*\*\s*as\s+\w+\s+from\s*["']@drop\/ui["']/.test(text) ||
    /import\(\s*["']@drop\/ui(\/phase[^"']*)?["']\s*\)/.test(text)
  );
}

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

describe("the phase word comes from `kind` only (F46)", () => {
  it("the check sees every way in: named, renamed and re-exported names, `@drop/ui`'s namespace, import()", () => {
    for (const text of [
      'import { PhaseBadge } from "@drop/ui";',
      'import {\n  Banner,\n  PHASE_NAMES as names,\n} from "@drop/ui";',
      'export { assertPhase } from "@drop/ui";',
      'import * as ui from "@drop/ui";\nui.Banner;',
      'const ui = await import("@drop/ui");',
    ])
      expect(usesIndexNames(text), text).toBe(true);
    expect(usesIndexNames('import { Banner, isFinalPhase } from "@drop/ui/kit";')).toBe(false);
  });

  it("no V2 file imports V1's index-based phase names", () => {
    const files = sources(SRC).map((path) => relative(SRC, path));
    const using = files.filter((file) => usesIndexNames(readFileSync(join(SRC, file), "utf8")));
    // Not vacuous: V1's Detail is found, so the walk and the check both work.
    expect(using).toEqual(expect.arrayContaining([...V1]));
    expect(using.filter((file) => !V1.has(file))).toEqual([]);
  });
});
