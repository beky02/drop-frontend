import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ROUTES } from "./routes";

// docs/v2/routes.md is the list of V2 routes; ROUTES is what the app builds (F21c). Pages ↔ ROUTES is checked by
// scripts/check-static-export.test.mjs.
const ROUTES_MD = readFileSync(join(import.meta.dirname, "../../../docs/v2/routes.md"), "utf8");

/** The table's routed paths: rows with a task, every backticked `/path` in the Route column, without its query. */
function tablePaths(): Map<string, string> {
  const paths = new Map<string, string>();
  for (const line of ROUTES_MD.split("\n")) {
    const cells = line.split(/(?<!\\)\|/).map((cell) => cell.trim());
    if (cells.length < 6 || !cells[3]?.includes("`")) continue;
    const [, , , route, task] = cells;
    if (!task || task === "—" || task === "Task") continue;
    // "F34 (hidden), V11 later" → F34.
    const builder = task.match(/F\d{2}[a-z]?/)?.[0] ?? task;
    for (const [, path] of route!.matchAll(/`(\/[^`?\s]*)/g)) paths.set(path!, builder);
  }
  return paths;
}

/** The V1 routes routes.md lists as going when their V2 route lands. */
function oldPaths(): string[] {
  const section = ROUTES_MD.slice(ROUTES_MD.indexOf("**Old routes go"));
  return [...section.matchAll(/`(\/[^`?\s]*)`/g)].map((match) => match[1]!);
}

describe("routes.ts and docs/v2/routes.md stay in step", () => {
  const rows = new Set<string>(ROUTES.map((route) => route.path));

  it("reads the table (a guard on the parser)", () => {
    const paths = tablePaths();
    expect(paths.size).toBeGreaterThanOrEqual(31);
    expect(paths.get("/login/code")).toBe("F33");
    expect(paths.has("/drop")).toBe(true);
    expect([...paths.keys()].some((path) => path.includes("?"))).toBe(false);
  });

  it("every route with a task in routes.md has a row", () => {
    expect([...tablePaths().keys()].filter((path) => !rows.has(path))).toEqual([]);
  });

  it("every row is a V2 route or an old route routes.md says goes later", () => {
    const known = new Set([...tablePaths().keys(), ...oldPaths()]);
    expect([...rows].filter((path) => !known.has(path))).toEqual([]);
  });

  it("each row names its boards and the task that builds it", () => {
    for (const route of ROUTES) {
      expect(route.frames.length, route.path).toBeGreaterThan(0);
      expect(route.task, route.path).toMatch(/^F\d{2}[a-z]?$/);
    }
  });

  it("a new V2 row carries routes.md's task", () => {
    const tasks = tablePaths();
    for (const route of ROUTES) {
      if ("headingKey" in route || !route.task.match(/^F(2[1-9]|3\d)/)) continue;
      expect(route.task, route.path).toBe(tasks.get(route.path));
    }
  });
});
