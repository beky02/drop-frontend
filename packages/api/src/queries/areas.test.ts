// The queries by area (F22b): 13 files, one per area of F22a's path rule, each holding only its own reads and keys,
// all of them composed and re-exported, so a task adding a query edits its area's files only. Each area's own test
// (`<area>.test.ts`, through test-kit.ts) checks that its reads go to paths of the area.
import { existsSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import * as entry from "../index";
import { AREAS, type Area } from "../mocks/areas/index";
import * as auth from "./auth";
import * as awards from "./awards";
import * as bids from "./bids";
import * as config from "./config";
import * as drops from "./drops";
import * as barrel from "./index";
import * as join_ from "./join";
import { isUserScopedKey, queryKeys, type QueryPart } from "./keys";
import * as live from "./live";
import * as me from "./me";
import * as notifications from "./notifications";
import * as publicReads from "./public";
import * as support from "./support";
import * as wallet from "./wallet";
import * as winners from "./winners";
import { queriesOf, rootsOf } from "./test-kit";

const DIR = dirname(fileURLToPath(import.meta.url));

/** Every area's file, in F22a's order. */
const MODULES: Record<Area, Record<string, unknown>> = {
  auth,
  me,
  drops,
  join: join_,
  bids,
  wallet,
  awards,
  support,
  live,
  public: publicReads,
  config,
  winners,
  notifications,
};

/** The files in queries/ that are not an area's. */
const SHARED = ["index", "keys", "test-kit"];

const partOf = (area: string) => MODULES[area as Area][`${area}Part`] as QueryPart;

describe("queries by area (F22b)", () => {
  it("the 13 areas each have a file, and there is no other", () => {
    const files = readdirSync(DIR)
      .filter((file) => file.endsWith(".ts") && !file.endsWith(".test.ts"))
      .map((file) => file.slice(0, -".ts".length))
      .filter((name) => !SHARED.includes(name));
    expect(files.sort()).toEqual([...AREAS].sort());
    expect(Object.keys(MODULES)).toEqual([...AREAS]);
    for (const area of AREAS)
      expect({ area, part: typeof partOf(area) }).toEqual({ area, part: "object" });
  });

  it("the barrel and the package entry export every area's exports, as they are", () => {
    const exported = (module: object, name: string) => (module as Record<string, unknown>)[name];
    for (const [area, module] of Object.entries(MODULES)) {
      for (const [name, value] of Object.entries(module)) {
        expect({
          area,
          name,
          barrel: exported(barrel, name) === value,
          entry: exported(entry, name) === value,
        }).toEqual({ area, name, barrel: true, entry: true });
      }
    }
  });

  it("queryKeys is exactly the areas' keys, and no key is in two areas", () => {
    const owners = Object.keys(MODULES).flatMap((area) =>
      Object.keys(partOf(area).keys).map((name) => [name, area] as const),
    );
    const names = owners.map(([name]) => name);
    expect(names.filter((name, i) => names.indexOf(name) !== i)).toEqual([]);
    expect([...names].sort()).toEqual(Object.keys(queryKeys).sort());
    for (const [name, area] of owners) {
      const composed = (queryKeys as Record<string, unknown>)[name];
      expect({ name, area, same: composed === partOf(area).keys[name] }).toEqual({
        name,
        area,
        same: true,
      });
    }
  });

  it("a spectator holds only the roots its areas declare, each a root of that area's own keys", () => {
    const declared = Object.keys(MODULES).flatMap((area) =>
      partOf(area).spectatorRoots.map((root) => [root, area] as const),
    );
    for (const [root, area] of declared) {
      expect({ root, area, own: rootsOf(partOf(area)).includes(root) }).toEqual({
        root,
        area,
        own: true,
      });
    }
    const spectator = new Set<unknown>(declared.map(([root]) => root));
    const roots = new Set(Object.keys(MODULES).flatMap((area) => rootsOf(partOf(area))));
    for (const root of roots) {
      // With `signedIn: false` as the third item, only a declared root is answered without a token.
      expect({ root, userScoped: isUserScopedKey([root, "x", false]) }).toEqual({
        root,
        userScoped: !spectator.has(root),
      });
    }
  });

  it("every area with a query has its own test file, with a sample row per query", () => {
    for (const [area, module] of Object.entries(MODULES)) {
      if (queriesOf(module).length === 0) continue;
      expect({ area, test: existsSync(join(DIR, `${area}.test.ts`)) }).toEqual({
        area,
        test: true,
      });
    }
    // Today's ten reads, so a move that lost one fails here too.
    expect(Object.values(MODULES).flatMap(queriesOf).sort()).toEqual([
      "awardQuery",
      "bidLogQuery",
      "dailyRootQuery",
      "dropMeQuery",
      "dropQuery",
      "dropsQuery",
      "meQuery",
      "resultQuery",
      "shareQuery",
      "walletQuery",
    ]);
  });
});
