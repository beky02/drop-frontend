// F22a AC 2: every area's files hold only its own operations, and the composers are exactly the areas. The areas are
// read from the folder itself, so an area that isn't listed, or a file an area lacks, fails here too.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { HttpHandler } from "msw";
import { describe, expect, it } from "vitest";
import { MOCK_BASE_URL } from "../../constants";
import { createFixtures, type Fixtures } from "../fixtures";
import { createHandlers } from "../handlers";
import { OPERATIONS, USER_OPERATIONS, splitOperation, type UserOperation } from "../operations";
import type { MockContext } from "../respond";
import { createMockDb, type MockDb } from "../store";
import { AREAS, areaOf, type Area } from "./index";
import { createHandlerKit, type HandlerKit } from "./kit";
import { REQUESTS } from "./requests";
import { FIXTURE_IDS, createSample, type Sample } from "./sample";

const FILES = ["operations", "fixtures", "store", "handlers", "requests"] as const;

type Table = Record<string, unknown>;
interface AreaModules {
  operations: { OPERATIONS: Table };
  fixtures: { createFixtures(sample: Sample): Table };
  store: { createStore(fixtures: Fixtures): Table; createCounters(fixtures: Fixtures): Table };
  handlers: { createHandlers(kit: HandlerKit): Record<string, HttpHandler> };
  requests: { REQUESTS: Table };
}

const HERE = new URL(".", import.meta.url);
const folders = readdirSync(HERE).filter((name) => statSync(new URL(name, HERE)).isDirectory());

async function load(area: Area): Promise<AreaModules> {
  const [operations, fixtures, store, handlers, requests] = (await Promise.all(
    FILES.map((file) => import(`./${area}/${file}.ts`)),
  )) as [
    AreaModules["operations"],
    AreaModules["fixtures"],
    AreaModules["store"],
    AreaModules["handlers"],
    AreaModules["requests"],
  ];
  return { operations, fixtures, store, handlers, requests };
}

const NOW = new Date("2026-11-25T12:00:00.000Z");
function context(): MockContext {
  let db: MockDb | null = null;
  return {
    db: () => (db ??= createMockDb(NOW)),
    log: [],
    now: () => NOW,
    baseUrl: MOCK_BASE_URL,
    liveUrl: "wss://api.drop.test/v1/live",
    earlierPages: false,
    inFlight: new Map(),
    repeats: new Map(),
    before: new Map(),
    lost: new Map(),
  };
}

/** `GET https://…/v1/drops/:dropId/me` → `GET /drops/{dropId}/me`. */
function routeOf(handler: HttpHandler): string {
  const { method, path } = handler.info as { method: string; path: string };
  return `${method} ${path.slice(MOCK_BASE_URL.length).replace(/:(\w+)/g, "{$1}")}`;
}

const areaOfOperation = (op: string) => areaOf(splitOperation(op as UserOperation)[1]);

describe("the areas (F22a)", async () => {
  const modules = Object.fromEntries(
    await Promise.all(AREAS.map(async (area) => [area, await load(area)] as const)),
  ) as Record<Area, AreaModules>;
  const sample = createSample(NOW);
  const fixtures = createFixtures(NOW);
  const kit = createHandlerKit(context());

  it("the 14 areas are listed, each with its five files, and no other folder", () => {
    expect(AREAS).toHaveLength(14);
    expect([...folders].sort()).toEqual([...AREAS].sort());
    for (const area of AREAS) {
      // An area's own tests sit next to its files (`handlers.test.ts`); anything else is a sixth module.
      const files = readdirSync(new URL(`${area}/`, HERE)).filter(
        (name) => !name.endsWith(".test.ts"),
      );
      expect(files.sort(), area).toEqual(FILES.map((file) => `${file}.ts`).sort());
    }
  });

  it("every composer lists all 14 areas, so filling an empty area never edits one", () => {
    // [composer, the area file it imports, what it must do with each]
    const composers: [string, string, ((name: string) => string)[]][] = [
      ["../operations.ts", "operations", [(name) => `...${name}.OPERATIONS,`]],
      ["../fixtures.ts", "fixtures", [(name) => `...build(${name}.createFixtures, sample),`]],
      [
        "../store.ts",
        "store",
        [
          (name) => `...build(${name}.createStore, fixtures),`,
          (name) => `...build(${name}.createCounters, fixtures),`,
        ],
      ],
      ["../handlers.ts", "handlers", [(name) => `...build(${name}.createHandlers, kit),`]],
      ["./requests.ts", "requests", [(name) => `...${name}.REQUESTS,`]],
    ];
    for (const [composer, file, uses] of composers) {
      const source = readFileSync(new URL(composer, HERE), "utf8");
      for (const area of AREAS) {
        const imported = new RegExp(
          `^import \\* as (\\w+) from "\\./(?:areas/)?${area}/${file}";$`,
          "m",
        ).exec(source);
        expect(imported?.[1], `${composer} imports ${area}/${file}`).toBeDefined();
        for (const use of uses) {
          expect(source, `${composer}: ${area}`).toContain(use(imported![1]!));
        }
      }
    }
  });

  it("no area file imports a composer's values (a cycle that would load half-built)", () => {
    const composers = [
      "../store.ts",
      "../fixtures.ts",
      "../operations.ts",
      "../handlers.ts",
      "../index.ts",
      "./requests.ts",
    ].map((path) => fileURLToPath(new URL(path, HERE)));
    const dir = fileURLToPath(HERE);
    const files = [
      ...readdirSync(dir).filter(
        (name) => name.endsWith(".ts") && !name.endsWith(".test.ts") && name !== "requests.ts",
      ),
      ...AREAS.flatMap((area) => FILES.map((file) => `${area}/${file}.ts`)),
    ];
    for (const file of files) {
      const path = resolve(dir, file);
      const source = readFileSync(path, "utf8");
      for (const [, specifier] of source.matchAll(/^import (?!type\b)[^;]*? from "([^"]+)";$/gms)) {
        if (!specifier!.startsWith(".")) continue;
        const target = resolve(
          dirname(path),
          specifier!.endsWith(".ts") ? specifier! : `${specifier}.ts`,
        );
        expect(composers.includes(target), `${file} imports ${specifier}`).toBe(false);
      }
    }
  });

  it("every operation row, handler and test request sits in the area its path belongs to", () => {
    for (const area of AREAS) {
      const { operations, handlers, requests } = modules[area];
      for (const op of Object.keys(operations.OPERATIONS)) {
        expect({ op, area: areaOfOperation(op) }).toEqual({ op, area });
      }
      for (const [op, handler] of Object.entries(handlers.createHandlers(kit))) {
        expect({ op, area: areaOfOperation(op), route: routeOf(handler) }).toEqual({
          op,
          area,
          route: op,
        });
      }
      for (const op of Object.keys(requests.REQUESTS)) {
        expect({ op, area: areaOfOperation(op) }).toEqual({ op, area });
      }
    }
  });

  it("the composed tables are exactly the areas' rows, none in two areas", () => {
    const rows = AREAS.flatMap((area) => Object.keys(modules[area].operations.OPERATIONS));
    expect(new Set(rows).size).toBe(rows.length);
    expect([...rows].sort()).toEqual([...USER_OPERATIONS].sort());
    for (const area of AREAS) {
      const own = modules[area];
      for (const [op, row] of Object.entries(own.operations.OPERATIONS)) {
        expect(OPERATIONS[op as UserOperation], op).toBe(row);
      }
      expect(Object.keys(own.handlers.createHandlers(kit)).sort(), area).toEqual(
        Object.keys(own.operations.OPERATIONS).sort(),
      );
      expect(Object.keys(own.requests.REQUESTS).sort(), area).toEqual(
        Object.keys(own.operations.OPERATIONS).sort(),
      );
      for (const [op, send] of Object.entries(own.requests.REQUESTS)) {
        expect(REQUESTS[op as UserOperation], op).toBe(send);
      }
    }
    const routes = Object.values(createHandlers(context())).map(routeOf);
    expect(routes.sort()).toEqual([...USER_OPERATIONS].sort());
  });

  it("no two areas share a sample, state or counter name, and the mock's state is exactly theirs", () => {
    const owners = new Map<string, string>();
    const claim = (name: string, owner: string) => {
      expect({ name, owner: owners.get(name) ?? owner }).toEqual({ name, owner });
      owners.set(name, owner);
    };
    const counters: string[] = [];
    for (const area of AREAS) {
      const { fixtures: own, store } = modules[area];
      for (const name of Object.keys(own.createFixtures(sample))) claim(name, `${area} fixtures`);
      for (const name of Object.keys(store.createStore(fixtures))) claim(name, `${area} store`);
      for (const name of Object.keys(store.createCounters(fixtures))) {
        claim(`counters.${name}`, `${area} counters`);
        counters.push(name);
      }
    }
    const db = createMockDb(NOW);
    expect(Object.keys(db).sort()).toEqual(
      [
        ...[...owners.keys()].filter((name) => !name.startsWith("counters.")),
        "counters",
        "idempotency",
      ].sort(),
    );
    expect(Object.keys(db.counters).sort()).toEqual(counters.sort());
  });

  it("the areas' sample data agree where they meet: join's spend, wallet's ledger and me's limits", () => {
    const { myDrops, ledger, me } = fixtures;
    const debits = (dropId: string, type?: string) =>
      -ledger
        .filter(
          (row) => row.dropId === dropId && row.amountSantim < 0 && (!type || row.type === type),
        )
        .reduce((total, row) => total + row.amountSantim, 0);
    for (const [dropId, mine] of Object.entries(myDrops)) {
      expect({ dropId, spent: debits(dropId) }).toEqual({ dropId, spent: mine.spentSantim });
      expect({ dropId, entry: debits(dropId, "ENTRY_FEE_DEBIT") }).toEqual({
        dropId,
        entry: mine.entryPaidSantim,
      });
    }
    // Every drop the ledger charged for is one the user joined.
    const charged = new Set(ledger.filter((row) => row.amountSantim < 0).map((row) => row.dropId));
    expect([...charged].sort()).toEqual(Object.keys(myDrops).sort());
    // At this clock the whole history falls in this month, and only the live drop today (Addis, UTC+3).
    const addisDay = (iso: string) =>
      new Date(Date.parse(iso) + 3 * 3600_000).toISOString().slice(0, 10);
    const today = ledger.filter(
      (row) => row.amountSantim < 0 && addisDay(row.createdAt) === addisDay(NOW.toISOString()),
    );
    expect(me.limits.todaySpentSantim).toBe(
      -today.reduce((total, row) => total + row.amountSantim, 0),
    );
    expect(new Set(today.map((row) => row.dropId))).toEqual(new Set([FIXTURE_IDS.galaxy]));
    expect(me.limits.monthSpentSantim).toBe(
      -ledger
        .filter((row) => row.amountSantim < 0)
        .reduce((total, row) => total + row.amountSantim, 0),
    );
  });

  it("0.13.1's user-facing paths map to their areas, and a path no area claims throws", () => {
    const paths: Record<string, Area> = {
      // 0.12.1
      "/auth/telebirr": "auth",
      "/auth/refresh": "auth",
      "/me": "me",
      "/me/consent": "me",
      "/me/preferences": "me",
      "/me/limits": "me",
      "/me/break": "me",
      "/drops": "drops",
      "/drops/{dropId}": "drops",
      "/drops/{dropId}/registrations": "join",
      "/drops/{dropId}/me": "join",
      "/drops/{dropId}/bids": "bids",
      "/drops/{dropId}/result": "drops",
      "/drops/{dropId}/share": "drops",
      "/wallet": "wallet",
      "/wallet/ledger": "wallet",
      "/wallet/topups": "wallet",
      "/wallet/topups/{orderId}": "wallet",
      "/awards/{dropId}": "awards",
      "/awards/{dropId}/claim": "awards",
      "/awards/{dropId}/callback": "awards",
      "/support/cases": "support",
      "/live/ticket": "live",
      "/public/drops/{dropId}/log.csv": "public",
      "/public/hash/daily/{date}": "public",
      // 0.13.1 (drop-backend c41e52f)
      "/config": "config",
      "/auth/otp/request": "auth",
      "/auth/otp/verify": "auth",
      "/auth/signup": "auth",
      "/auth/logout": "auth",
      "/handles/check": "auth",
      "/handles/suggest": "auth",
      "/me/handle": "me",
      "/me/drops": "me",
      "/me/notifications": "notifications",
      "/me/notifications/read": "notifications",
      "/drops/by-code/{code}": "drops",
      "/awards/{dropId}/photo-consent": "awards",
      "/winners": "winners",
      // 0.13.43–0.13.44 (B34a, B34b)
      "/polls/current": "polls",
      "/polls/{pollId}/votes": "polls",
    };
    expect(Object.fromEntries(Object.keys(paths).map((path) => [path, areaOf(path)]))).toEqual(
      paths,
    );
    for (const path of ["/admin/drops", "/webhooks/telebirr", "/mee", "/drop", "/"]) {
      expect(() => areaOf(path), path).toThrow(/no area/);
    }
  });
});
