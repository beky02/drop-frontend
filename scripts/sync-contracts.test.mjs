// `pnpm contract:sync` (F01b AC 1 and AC 2; the marks and the worktree default: F22c AC 1 and AC 4). Every test acts
// on temporary copies: the repo's contracts/ is only read, never written (CLAUDE.md: never hand-edit contracts/).
import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { afterEach, describe, expect, it } from "vitest";
import { check as prettierCheck, resolveConfig } from "prettier";
import { parse } from "yaml";
import {
  GENERATED,
  compareSemver,
  generateMarks,
  readMarks,
  readVersion,
} from "./sync-contracts.mjs";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SCRIPT = join(REPO, "scripts", "sync-contracts.mjs");
const SLOW = { timeout: 90_000 }; // a run generates both type files; the AC 2 tests also build TS programs
const MARKS = join(REPO, "scripts", "fixtures", "contract-marks");

/** The repo's contract version (the tests work on copies of it, whatever the last sync brought) and the next minor. */
const CURRENT = readFileSync(join(REPO, "contracts", "VERSION"), "utf8").trim();
const [MAJOR, MINOR] = CURRENT.split(".").map(Number);
const NEXT = `${MAJOR}.${MINOR + 1}.0`;
const literally = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const dirs = [];
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function tempDir(prefix) {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  dirs.push(dir);
  return dir;
}

/** A copy of the repo's contract, optionally changed: `edit(name, text) → text` per file. */
function source({ version, edit } = {}) {
  const dir = tempDir("contract-src-");
  for (const name of ["openapi.yaml", "ws-events.schema.json"]) {
    cpSync(join(REPO, "contracts", name), join(dir, name));
  }
  cpSync(join(REPO, "contracts", "golden"), join(dir, "golden"), { recursive: true });
  if (version) rewrite(dir, "openapi.yaml", (t) => t.replace(/^(  version: ).*$/m, `$1${version}`));
  if (edit) for (const name of listFiles(dir)) rewrite(dir, name, (t) => edit(name, t));
  return dir;
}

/** A workspace with a copy of the repo's contracts/ (VERSION = CURRENT) and nothing generated yet. */
function workspace({ version } = {}) {
  const root = tempDir("contract-root-");
  cpSync(join(REPO, "contracts"), join(root, "contracts"), { recursive: true });
  if (version) writeFileSync(join(root, "contracts", "VERSION"), `${version}\n`);
  return root;
}

function rewrite(dir, name, change) {
  const file = join(dir, name);
  writeFileSync(file, change(readFileSync(file, "utf8")));
}

function listFiles(dir, base = dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? listFiles(full, base) : [relative(base, full)];
  });
}

/** Every file under `dir` with its bytes, to prove a run wrote nothing. */
function snapshot(dir) {
  return Object.fromEntries(
    listFiles(dir)
      .sort()
      .map((file) => [file, readFileSync(join(dir, file), "utf8")]),
  );
}

function sync(root, { src, args = [] } = {}) {
  const env = { ...process.env };
  if (src === undefined) delete env.CONTRACTS_SRC;
  else env.CONTRACTS_SRC = src;
  const run = spawnSync(process.execPath, [SCRIPT, "--root", root, ...args], {
    env,
    encoding: "utf8",
  });
  return { status: run.status, out: `${run.stdout}${run.stderr}` };
}

/** git in a temp repo, with no identity, signing or hooks from the user's config. */
function git(cwd, ...args) {
  const run = spawnSync(
    "git",
    [
      "-c",
      "user.name=test",
      "-c",
      "user.email=test@example.invalid",
      "-c",
      "commit.gpgsign=false",
      "-c",
      "core.hooksPath=/dev/null",
      ...args,
    ],
    { cwd, encoding: "utf8" },
  );
  expect(run.status, `git ${args.join(" ")}: ${run.stderr}`).toBe(0);
}

describe("versions", () => {
  it("reads info.version from the OpenAPI document", () => {
    expect(readVersion("openapi: 3.1.0\ninfo:\n  title: X\n  version: 1.2.3\n")).toBe("1.2.3");
    expect(() => readVersion("info:\n  version: v1\n")).toThrow(/semver/);
    expect(() => readVersion("info: {}\n")).toThrow(/info\.version/);
  });

  it("orders versions by semver precedence", () => {
    expect(compareSemver("0.1.0", "0.1.0")).toBe(0);
    expect(compareSemver("0.1.1", "0.1.0")).toBeGreaterThan(0);
    expect(compareSemver("0.2.0", "0.10.0")).toBeLessThan(0); // numeric, not text
    expect(compareSemver("1.0.0", "0.99.99")).toBeGreaterThan(0);
    expect(compareSemver("1.0.0-rc.1", "1.0.0")).toBeLessThan(0);
    expect(compareSemver("1.0.0-rc.2", "1.0.0-rc.10")).toBeLessThan(0);
    expect(compareSemver("1.0.0-alpha", "1.0.0-alpha.1")).toBeLessThan(0);
  });
});

describe("pnpm contract:sync", () => {
  it(
    "copies the contract from CONTRACTS_SRC, writes VERSION from info.version and regenerates both type files",
    SLOW,
    () => {
      const src = source({ version: NEXT });
      const root = workspace();

      const run = sync(root, { src });

      expect(run.status, run.out).toBe(0);
      for (const name of listFiles(src)) {
        expect(readFileSync(join(root, "contracts", name), "utf8"), name).toBe(
          readFileSync(join(src, name), "utf8"),
        );
      }
      expect(readFileSync(join(root, "contracts", "VERSION"), "utf8")).toBe(`${NEXT}\n`);
      const api = readFileSync(join(root, GENERATED.api), "utf8");
      expect(api).toMatch(
        new RegExp(
          `^// Generated from contracts/openapi\\.yaml \\(contract VERSION ${literally(NEXT)}\\)`,
        ),
      );
      expect(api).toContain('"/drops/{dropId}/registrations": {');
      expect(api).toContain('"Idempotency-Key": components["parameters"]["IdempotencyKey"];');
      const ws = readFileSync(join(root, GENERATED.ws), "utf8");
      expect(ws).toMatch(
        new RegExp(
          `^// Generated from contracts/ws-events\\.schema\\.json \\(contract VERSION ${literally(NEXT)}\\)`,
        ),
      );
      expect(ws).toMatch(/export type ServerMessage =[\s|]+Snapshot[\s|]+Registered/);
      expect(ws).toContain("recentBids: BidRow[];"); // not a union of 21 tuples
      expect(ws).not.toContain("[k: string]: unknown"); // no index signatures
      expect(run.out).toContain(`${CURRENT} → ${NEXT}`);
    },
  );

  it("deletes a golden CSV the backend removed", SLOW, () => {
    const src = source();
    const root = workspace();
    writeFileSync(join(root, "contracts", "golden", "retired_cases.csv"), "a,b\n1,2\n");

    expect(sync(root, { src }).status).toBe(0);
    expect(existsSync(join(root, "contracts", "golden", "retired_cases.csv"))).toBe(false);
    expect(existsSync(join(root, "contracts", "golden", "clock_cases.csv"))).toBe(true);
  });

  it("fails and writes nothing when the new VERSION is lower", SLOW, () => {
    const src = source({ version: "0.0.9" });
    const root = workspace();
    const before = snapshot(root);

    const run = sync(root, { src });

    expect(run.status).toBe(1);
    expect(run.out).toContain(`0.0.9 is lower than contracts/VERSION ${CURRENT}`);
    expect(snapshot(root)).toEqual(before);
  });

  it("fails on a version that is not semver", SLOW, () => {
    const src = source({ version: "next" });
    const root = workspace();
    const before = snapshot(root);

    const run = sync(root, { src });

    expect(run.status).toBe(1);
    expect(run.out).toMatch(/semver/);
    expect(snapshot(root)).toEqual(before);
  });

  it("warns when the contract changed but its version did not", SLOW, () => {
    const src = source({
      edit: (name, text) => (name === "openapi.yaml" ? `${text}# trailing note\n` : text),
    });
    const root = workspace();

    const run = sync(root, { src });

    expect(run.status).toBe(0);
    expect(run.out).toContain(`changed but info.version is still ${CURRENT}`);
  });
});

describe("pnpm contract:sync --check", () => {
  it("passes when contracts/ and the generated files match CONTRACTS_SRC", SLOW, () => {
    const src = source();
    const root = workspace();
    expect(sync(root, { src }).status).toBe(0);

    const run = sync(root, { src, args: ["--check"] });

    expect(run.status, run.out).toBe(0);
    expect(run.out).toMatch(/in sync/);
  });

  it("reports each drifted file, exits 1 and writes nothing", SLOW, () => {
    const root = workspace();
    expect(sync(root, { src: source() }).status).toBe(0);
    const src = source({
      edit: (name, text) => {
        if (name === join("golden", "clock_cases.csv")) return `${text}extra,0,0,0,0,0,0,row\n`;
        if (name === "ws-events.schema.json") return text.replace('"reason"', '"why"');
        return text;
      },
    });
    const before = snapshot(root);

    const run = sync(root, { src, args: ["--check"] });

    expect(run.status).toBe(1);
    expect(run.out).toContain("contracts/golden/clock_cases.csv");
    expect(run.out).toContain("contracts/ws-events.schema.json");
    expect(run.out).toContain(GENERATED.ws);
    expect(run.out).not.toContain(GENERATED.api); // the REST contract didn't change
    expect(snapshot(root)).toEqual(before);
  });

  it("fails when CONTRACTS_SRC is missing", () => {
    const root = workspace();
    const run = sync(root, { src: join(root, "no-such-folder"), args: ["--check"] });
    expect(run.status).toBe(2);
    expect(run.out).toMatch(/not found/);
  });
});

describe("where the contract comes from", () => {
  it(
    "defaults to ../drop-backend/contracts next to the root when CONTRACTS_SRC is unset",
    SLOW,
    () => {
      const parent = tempDir("contract-parent-");
      const root = join(parent, "drop-frontend");
      cpSync(join(REPO, "contracts"), join(root, "contracts"), { recursive: true });
      cpSync(source({ version: NEXT }), join(parent, "drop-backend", "contracts"), {
        recursive: true,
      });

      const run = sync(root); // CONTRACTS_SRC unset

      expect(run.status, run.out).toBe(0);
      expect(readFileSync(join(root, "contracts", "VERSION"), "utf8")).toBe(`${NEXT}\n`);
    },
  );

  it(
    "from a linked worktree, defaults to ../drop-backend/contracts next to the main checkout",
    SLOW,
    () => {
      const parent = tempDir("contract-parent-");
      const main = join(parent, "drop-frontend");
      cpSync(join(REPO, "contracts"), join(main, "contracts"), { recursive: true });
      cpSync(source({ version: NEXT }), join(parent, "drop-backend", "contracts"), {
        recursive: true,
      });
      git(main, "init", "-q");
      git(main, "add", "contracts");
      git(main, "commit", "-q", "-m", "contracts");
      const worktree = join(main, ".claude", "worktrees", "lane-b");
      git(main, "worktree", "add", "-q", "-b", "lane-b", worktree);

      // From the main checkout (a git repo now), as before: the contract next to it.
      const fromMain = sync(main, { args: ["--check"] }); // CONTRACTS_SRC unset
      expect(fromMain.status, fromMain.out).toBe(1); // drift (NEXT), not 2 (not found)
      expect(fromMain.out).toContain(join("drop-backend", "contracts"));

      // From the worktree: the same contract, not .claude/worktrees/drop-backend.
      const run = sync(worktree); // CONTRACTS_SRC unset
      expect(run.status, run.out).toBe(0);
      expect(readFileSync(join(worktree, "contracts", "VERSION"), "utf8")).toBe(`${NEXT}\n`);
      expect(readFileSync(join(main, "contracts", "VERSION"), "utf8")).toBe(`${CURRENT}\n`);
    },
  );

  it("refuses a symlink in the source or in contracts/, and writes nothing", SLOW, () => {
    const outside = join(tempDir("outside-"), "secret.csv");
    writeFileSync(outside, "private,data\n");

    const linkedSource = source();
    symlinkSync(outside, join(linkedSource, "golden", "linked_cases.csv"));
    const root = workspace();
    const before = snapshot(root);
    const fromLink = sync(root, { src: linkedSource });
    expect(fromLink.status).toBe(1);
    expect(fromLink.out).toMatch(/golden\/linked_cases\.csv is not a regular file/);
    expect(snapshot(root)).toEqual(before);

    const linkedRoot = workspace();
    rmSync(join(linkedRoot, "contracts", "golden", "clock_cases.csv"));
    symlinkSync(outside, join(linkedRoot, "contracts", "golden", "clock_cases.csv"));
    const intoLink = sync(linkedRoot, { src: source() });
    expect(intoLink.status).toBe(1);
    expect(intoLink.out).toMatch(/contracts\/golden\/clock_cases\.csv is not a regular file/);

    const linkedGenerated = workspace();
    mkdirSync(dirname(join(linkedGenerated, GENERATED.ws)), { recursive: true });
    symlinkSync(outside, join(linkedGenerated, GENERATED.ws));
    const intoGenerated = sync(linkedGenerated, { src: source() });
    expect(intoGenerated.status).toBe(1);
    expect(intoGenerated.out).toContain(`${GENERATED.ws} is not a regular file`);
    expect(readFileSync(outside, "utf8")).toBe("private,data\n");
  });

  it("regenerates from our own copy, no backend needed: CONTRACTS_SRC=contracts", SLOW, () => {
    const root = workspace();
    expect(sync(root, { src: source() }).status).toBe(0);
    rewrite(root, GENERATED.ws, (t) => `${t}// a generator upgrade changed this\n`);
    const contracts = snapshot(join(root, "contracts"));

    const stale = sync(root, { args: ["--check-generated"] });
    expect(stale.status).toBe(1);
    expect(stale.out).toContain("CONTRACTS_SRC=contracts pnpm contract:sync");

    const run = sync(root, { src: "contracts" });
    expect(run.status, run.out).toBe(0);
    expect(sync(root, { args: ["--check-generated"] }).status).toBe(0);
    expect(snapshot(join(root, "contracts"))).toEqual(contracts);
  });
});

describe("--check-generated (part of pnpm check)", () => {
  it("fails when a generated file is stale or VERSION disagrees with info.version", SLOW, () => {
    const root = workspace();
    expect(sync(root, { src: source() }).status).toBe(0);
    expect(sync(root, { args: ["--check-generated"] }).status).toBe(0);

    rewrite(root, GENERATED.api, (t) => `${t}export type HandEdit = 1;\n`);
    const stale = sync(root, { args: ["--check-generated"] });
    expect(stale.status).toBe(1);
    expect(stale.out).toContain(GENERATED.api);

    expect(sync(root, { src: source() }).status).toBe(0);
    writeFileSync(join(root, "contracts", "VERSION"), "0.0.1\n");
    const version = sync(root, { args: ["--check-generated"] });
    expect(version.status).toBe(1);
    expect(version.out).toContain("contracts/VERSION");
  });

  it("passes on this repo (needs no drop-backend checkout)", SLOW, () => {
    const run = sync(REPO, {
      src: join(tempDir("none-"), "missing"),
      args: ["--check-generated"],
    });
    expect(run.status, run.out).toBe(0);
  });
});

/** The marks fixture as parsed documents (each call a fresh copy the test may edit), and as text. */
function fixture() {
  const text = {
    openapi: readFileSync(join(MARKS, "openapi.yaml"), "utf8"),
    ws: readFileSync(join(MARKS, "ws-events.schema.json"), "utf8"),
  };
  return { text, openapi: parse(text.openapi), ws: JSON.parse(text.ws) };
}

/** Runs implemented.gen.ts's TypeScript and returns its exports. */
function evaluate(tsText) {
  const { outputText } = ts.transpileModule(tsText, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const exports = {};
  new Function("exports", outputText)(exports);
  return exports;
}

/** What the fixture's marks must give, table by table (F22c plan D1, D2). */
const FIXTURE_TABLES = {
  operations: { "PUT /things/{thingId}": "B99" },
  responses: { "#/components/responses/Gone": "B90", "GET /things 403": "B96" },
  requestBodies: { "POST /things body": "B97" },
  parameters: {
    "DELETE /things header:tenant": "B91", // path-level, under each operation that doesn't declare its own
    "GET /things header:tenant": "B91",
    "GET /things/{thingId} cookie:session": "B82",
    "GET /things/{thingId} header:X-Region": "B83", // path-level; PUT is marked whole
    "GET /things/{thingId} header:X-Trace": "B81",
    "GET /things/{thingId} path:thingId": "B80",
    "GET /things?cursor": "B94", // a $ref parameter, by its target's name
    "GET /things?order": "B93",
  },
  schemas: { "Box/$defs/Inner": "B31", Category: "B19", Dog: "B30", Kite: "B32" },
  properties: {
    "Detail.endedAt": "B19",
    "GET /things 200.cursor": "B94",
    "POST /things/{thingId}/claim body.recipientName": "B23",
    "Thing.code": "B19",
    "Thing.product.imageSmall": "B19",
    "Thing.requestBody": "B19", // a property named requestBody is still a property
    "Thing.tags[].label": "B19",
  },
  values: {
    "ErrorCode.ENTRY_FEE_ACK_REQUIRED": "B20",
    "GET /things/{thingId}?view.short": "B84", // on a path-level parameter: per operation, as its marks
    "GET /things?group.BIDS": "B95",
    "Thing.status.DONE": "B21",
  },
  wsMessages: { "ws:hello": "B40", "ws:lobby": "B21", "ws:round.tick": "B21" },
  wsDefs: { "ws:lobbyFields": "B21" },
  wsProperties: {
    "ws:round.tick": "B22", // the property `tick` of `round`, beside the message `round.tick`
    "ws:snapshot.maxBids": "B20",
    "ws:snapshot.phase.kind": "B26",
  },
  wsValues: { "ws:snapshot.status.ENDED": "B21" },
};
const FIXTURE_PENDING = [
  { at: "GET /things", task: "B92", change: "newest first" },
  { at: "GET /things", task: "B92a", change: "twenty a page" },
  { at: "GET /things/{thingId}?view", task: "B84", change: "short by default" },
  { at: "Thing", task: "B70", change: "id becomes a code" },
  { at: "Thing.legacy", task: "B18a", change: "always empty" },
  { at: "openapi.yaml", task: "B90", change: "a rule for the whole contract" },
  { at: "ws-events.schema.json", task: "B50", change: "pings every 2 s" },
  { at: "ws:snapshot", task: "B21", change: "no snapshot for a lobby sub" },
];
const EMPTY_TABLES = Object.fromEntries(Object.keys(FIXTURE_TABLES).map((name) => [name, {}]));

const mark = (task) => ({ "x-implemented": false, "x-task": task });

/** A misplaced or malformed mark: the edit that makes it, and what the refusal must say. */
const REFUSED = [
  [
    "x-implemented on a node that can't carry it",
    (o) => Object.assign(o.info, mark("B19")),
    "openapi.yaml /info: x-implemented can't go here",
  ],
  [
    "x-implemented on the WS root",
    (o, w) => Object.assign(w, mark("B21")),
    "ws-events.schema.json /: x-implemented can't go here",
  ],
  [
    "x-implemented: true",
    (o) => (o.components.schemas.Thing.properties.id["x-implemented"] = true),
    "/components/schemas/Thing/properties/id: x-implemented must be false",
  ],
  [
    "x-task without the mark",
    (o) => (o.components.schemas.Thing.properties.id["x-task"] = "B19"),
    "/components/schemas/Thing/properties/id: x-task without x-implemented: false",
  ],
  [
    "a task id that isn't drop-backend's",
    (o) => (o.components.schemas.Thing.properties.code["x-task"] = "F23"),
    "/components/schemas/Thing/properties/code: x-task must name a task",
  ],
  [
    "a value that isn't in its enum",
    (o) => (o.components.schemas.ErrorCode["x-unimplemented-values"].HANDLE_TAKEN = "B16"),
    "/components/schemas/ErrorCode: x-unimplemented-values names HANDLE_TAKEN, which isn't in its enum",
  ],
  [
    "a value without a task id",
    (o) => (o.components.schemas.Thing.properties.status["x-unimplemented-values"].DONE = "soon"),
    '/components/schemas/Thing/properties/status: x-unimplemented-values DONE: "soon" is not a task id',
  ],
  [
    "x-unimplemented-values that isn't a mapping",
    (o) => (o.components.schemas.Thing.properties.status["x-unimplemented-values"] = ["DONE"]),
    "/components/schemas/Thing/properties/status: x-unimplemented-values must map each enum value",
  ],
  [
    "an x-pending entry without a change",
    (o) => (o.components.schemas.Thing["x-pending"] = [{ task: "B70" }]),
    "/components/schemas/Thing: each x-pending entry needs a task (such as B19) and a change",
  ],
  [
    "an x-pending that isn't a list",
    (o) => (o.components.schemas.Thing["x-pending"] = { task: "B70", change: "x" }),
    "/components/schemas/Thing: each x-pending entry needs a task (such as B19) and a change",
  ],
  [
    "an empty x-pending",
    (o) => (o.components.schemas.Thing["x-pending"] = []),
    "/components/schemas/Thing: each x-pending entry needs a task (such as B19) and a change",
  ],
  [
    "an x-pending entry without a task id",
    (o) => (o.components.schemas.Thing["x-pending"] = [{ task: "F1", change: "x" }]),
    "/components/schemas/Thing: each x-pending entry needs a task (such as B19) and a change",
  ],
  [
    "an unmarked $ref to a marked schema (it would read as built)",
    (o) =>
      (o.components.schemas.Thing.properties.category = { $ref: "#/components/schemas/Category" }),
    "/components/schemas/Thing/properties/category: not marked, but #/components/schemas/Category is",
  ],
  [
    "a marked oneOf entry whose $def isn't marked",
    (o, w) => Object.assign(w.$defs.ServerMessage.oneOf[1], mark("B22")),
    "ws-events.schema.json /$defs/ServerMessage/oneOf/1: marked, but #/$defs/round isn't",
  ],
  [
    "a marked oneOf entry without a $ref (stricter than drop-backend: it would list nothing)",
    (o) => o.components.schemas.Pet.oneOf.push({ type: "object", ...mark("B30") }),
    "/components/schemas/Pet/oneOf/2: a marked oneOf entry must $ref",
  ],
  [
    "two marks with one key and different tasks",
    (o) =>
      (o.components.schemas.Detail.allOf[0] = {
        type: "object",
        properties: { endedAt: { type: "string", ...mark("B20") } },
      }),
    'two marks have the key "Detail.endedAt" (properties) and different tasks: /components/schemas/Detail/allOf/0/properties/endedAt (B20), /components/schemas/Detail/allOf/1/properties/endedAt (B19)',
  ],
  [
    "a marked parameter without a name",
    (o) =>
      (o.paths["/things"].get.parameters[0] = {
        in: "query",
        schema: { type: "string" },
        ...mark("B93"),
      }),
    "/paths/~1things/get/parameters/0: a parameter needs a name and an in",
  ],
  [
    "a marked parameter whose $ref doesn't resolve",
    (o) => (o.paths["/things"].get.parameters[1].$ref = "#/components/parameters/Nope"),
    "/paths/~1things/get/parameters/1: $ref #/components/parameters/Nope doesn't resolve",
  ],
  [
    "two problems at once (both named, in one refusal)",
    (o) => {
      Object.assign(o.info, mark("B19"));
      o.paths["/things"].get.parameters[1].$ref = "#/components/parameters/Nope";
    },
    /\/info: x-implemented can't go here[^]*\/paths\/~1things\/get\/parameters\/1: \$ref/,
  ],
];

describe("the contract's marks: implemented.gen.ts (F22c AC 1)", () => {
  it("lists every mark of the fixture in its table, keyed as F23 looks it up", () => {
    const { openapi, ws } = fixture();

    const { tables, pending, found } = readMarks(openapi, ws);

    expect(tables).toEqual(FIXTURE_TABLES);
    expect(pending).toEqual(FIXTURE_PENDING);
    expect(
      found.filter((f) => f.key.endsWith(" header:tenant")).map((f) => [f.key, f.pointer]),
    ).toEqual([
      ["GET /things header:tenant", "/paths/~1things/parameters/0"],
      ["DELETE /things header:tenant", "/paths/~1things/parameters/0"],
    ]);
    for (const [name, table] of Object.entries(tables)) {
      expect(Object.keys(table), name).toEqual(Object.keys(table).sort()); // a sync's diff is its marks
    }
  });

  it("writes them as `as const` tables, Prettier-clean", async () => {
    const { text } = fixture();

    const file = await generateMarks(text.openapi, text.ws, "9.0.0");

    expect(file).toMatch(
      /^\/\/ Generated from contracts\/openapi\.yaml and contracts\/ws-events\.schema\.json \(contract VERSION 9\.0\.0\)/,
    );
    expect(file).toContain("} as const;");
    const filepath = join(REPO, GENERATED.marks);
    const config = await resolveConfig(filepath); // the repo's, tailwind plugin included (`pnpm format:check`)
    expect(await prettierCheck(file, { ...config, filepath })).toBe(true);
    const { NOT_IMPLEMENTED, PENDING } = evaluate(file);
    expect(NOT_IMPLEMENTED).toEqual(FIXTURE_TABLES);
    expect(PENDING).toEqual(FIXTURE_PENDING);
  });

  it("keeps one entry for two marks with one key and one task, as drop-backend lists both", () => {
    const { openapi, ws } = fixture();
    openapi.components.schemas.Detail.allOf[0] = {
      type: "object",
      properties: { endedAt: { type: "string", ...mark("B19") } },
    };

    const { tables, found } = readMarks(openapi, ws);

    expect(tables).toEqual(FIXTURE_TABLES);
    expect(found.filter((f) => f.key === "Detail.endedAt")).toHaveLength(2);
  });

  it.each(REFUSED)("refuses %s, naming where it sits", (_name, edit, message) => {
    const { openapi, ws } = fixture();
    edit(openapi, ws);

    expect(() => readMarks(openapi, ws)).toThrow(message);
  });

  // Empty on 0.12.1 (F22c); 0.13.x carries drop-backend's marks (its CHANGELOG lists each with its task).
  it("on today's contracts/ the tables hold 0.13's marks, and the committed file is exactly them", async () => {
    const openapi = readFileSync(join(REPO, "contracts", "openapi.yaml"), "utf8");
    const ws = readFileSync(join(REPO, "contracts", "ws-events.schema.json"), "utf8");

    const { tables, pending } = readMarks(parse(openapi), JSON.parse(ws));
    expect(Object.keys(tables).sort()).toEqual(Object.keys(EMPTY_TABLES).sort());
    // 0.13.8 served the handle rename (B16e): its mark, the last of B16's, is gone. 0.13.10 served GET /winners
    // (B23a), 0.13.24 My drops (B22b part 1), 0.13.30 the photo consent (B23c) and 0.13.32 the postpone (B25): their
    // marks are gone too; no operation is marked (F54).
    expect(tables.operations).not.toHaveProperty("GET /me/drops");
    expect(tables.operations).not.toHaveProperty("PUT /awards/{dropId}/photo-consent");
    expect(tables.properties).not.toHaveProperty(
      "PATCH /admin/claims/{dropId} body.publicPhotoUrl",
    );
    expect(tables.operations).toEqual({});
    expect(tables.operations).not.toHaveProperty("GET /me/notifications");
    expect(tables.properties).not.toHaveProperty("Me.unreadNotifications");
    // 0.13.21 wrote DROP_STARTING (B22c) and 0.13.27 the inbox's last two (B22f: CLAIM_UPDATE, DEMO_CREDIT): their value
    // marks are gone, and 0.13.32 (B25) served the postpone's: no value is marked (F54).
    for (const value of ["DROP_STARTING", "CLAIM_UPDATE", "DEMO_CREDIT", "DROP_POSTPONED"])
      expect(tables.values).not.toHaveProperty(`Notification.type.${value}`);
    expect(tables.values).toEqual({});
    for (const key of ["DropSummary.postponedFromStartAt", "AdminDropRow.postponedFromStartAt"])
      expect(tables.properties).not.toHaveProperty(key);
    // 0.13.31 served the player's own receipts (B23b, request 017): its marks are gone (F51).
    expect(tables.schemas).not.toHaveProperty("MyBidReceipt");
    expect(tables.properties).not.toHaveProperty("MyDropState.bids");
    // 0.13.28 served the phases' kind (B26b part 1): its marks are gone; admin create's kinds read B26c (F46).
    expect(tables.properties).not.toHaveProperty("Phase.kind");
    for (const key of ["ws:phase.kind", "ws:lobbyFields.phase.kind"])
      expect(tables.wsProperties).not.toHaveProperty(key);
    // 0.13.36 served admin create's kinds (B26c with B25c): no property is marked (F68).
    expect(tables.properties).toEqual({});
    expect(pending.filter((entry) => entry.task === "B26b")).toEqual([]);
    // 0.13.26 served Me's four fields (B22d part 1) and 0.13.29 the rest (B22e: stats, onboarding, the checklist's
    // preference, the smsReminders default): their marks and pendings are gone (F47).
    for (const field of [
      "phoneMaskedOwn",
      "verification",
      "pendingClaim",
      "handleChangeableAt",
      "stats",
      "onboarding",
    ])
      expect(tables.properties).not.toHaveProperty(`Me.${field}`);
    for (const key of ["Preferences.homeChecklistHidden", "PreferencesPatch.homeChecklistHidden"])
      expect(tables.properties).not.toHaveProperty(key);
    expect(pending.filter((entry) => ["B22d", "B22e"].includes(entry.task))).toEqual([]);
    expect(tables.operations).not.toHaveProperty("PATCH /me/handle");
    expect(tables.operations).not.toHaveProperty("GET /winners");
    // 0.13.15 served the lobby (B21a): no WS message is marked. 0.13.17 served the pause's fields (B21b) and 0.13.18
    // the entry-fee tick (B20b): their marks are gone, and 0.13.32 the postpone's new start (B25): no WS property is
    // marked (F54).
    expect(tables.wsMessages).toEqual({});
    expect(tables.wsProperties).toEqual({});
    expect(tables.wsProperties).not.toHaveProperty("ws:paused.remainingMs");
    expect(tables.requestBodies).not.toHaveProperty("POST /drops/{dropId}/registrations body");
    expect(pending.length).toBeGreaterThan(0);
    // 0.13.34 (B25a) removed the funding gate: its five pendings are gone (no T−30 rule, POSTPONED no longer produced on
    // DropStatus and GET /drops, admin publish, WS postponed) (F59). 0.13.36 (B26c, B25c) served admin create's: their
    // six go; B21h's and B23f's stay (F68).
    expect(pending.filter((entry) => ["B25a", "B25c", "B26c"].includes(entry.task))).toEqual([]);
    expect([...new Set(pending.map((entry) => entry.task))].sort()).toEqual(["B21h", "B23f"]);
    const committed = readFileSync(join(REPO, GENERATED.marks), "utf8");
    expect(committed).toBe(await generateMarks(openapi, ws, CURRENT));
    const generated = evaluate(committed);
    expect(generated.NOT_IMPLEMENTED).toEqual(tables);
    expect(generated.PENDING).toEqual(pending);
    // F22c C1: a `$ref`'d body's component, so its marked fields would gate the operation (none since 0.13.29).
    expect(generated.REQUEST_BODY_SCHEMAS).toMatchObject({
      "PATCH /me/preferences": "PreferencesPatch",
    });
  });

  it("a refused mark fails the sync and writes nothing", SLOW, () => {
    const src = source({
      version: NEXT,
      edit: (name, text) =>
        name === "openapi.yaml"
          ? text.replace("lateByMs: { type: integer", "lateByMs: { x-task: B21, type: integer")
          : text,
    });
    const root = workspace();
    const before = snapshot(root);

    const run = sync(root, { src });

    expect(run.status).toBe(1);
    expect(run.out).toContain(
      "openapi.yaml /components/schemas/Problem/properties/lateByMs: x-task without x-implemented: false",
    );
    expect(snapshot(root)).toEqual(before);
  });

  it(
    "a mark synced from CONTRACTS_SRC lands in implemented.gen.ts; --check-generated holds it",
    SLOW,
    () => {
      const src = source({
        version: NEXT,
        edit: (name, text) =>
          name === "openapi.yaml"
            ? text
                .replace(
                  "  /drops:\n    get:\n",
                  "  /drops:\n    get:\n      x-implemented: false\n      x-task: B19\n",
                )
                .replace(
                  "lateByMs: { type: integer",
                  "lateByMs: { x-implemented: false, x-task: B21, type: integer",
                )
            : text,
      });
      const root = workspace();

      const run = sync(root, { src });

      expect(run.status, run.out).toBe(0);
      const { NOT_IMPLEMENTED } = evaluate(readFileSync(join(root, GENERATED.marks), "utf8"));
      expect(NOT_IMPLEMENTED.operations).toMatchObject({ "GET /drops": "B19" });
      expect(NOT_IMPLEMENTED.properties).toMatchObject({ "Problem.lateByMs": "B21" });
      expect(sync(root, { args: ["--check-generated"] }).status).toBe(0);

      rewrite(root, GENERATED.marks, (t) => t.replace('"B19"', '"B20"'));
      const stale = sync(root, { args: ["--check-generated"] });
      expect(stale.status).toBe(1);
      expect(stale.out).toContain(GENERATED.marks);
    },
  );
});

/**
 * Type-checks a workspace package of this repo with some files swapped for other text — the real code, the
 * swapped-in generated types — and returns the errors in that package's own files.
 */
function typecheck(pkg, swaps) {
  const dir = join(REPO, "packages", pkg);
  const parsed = ts.getParsedCommandLineOfConfigFile(join(dir, "tsconfig.json"), undefined, {
    ...ts.sys,
    onUnRecoverableConfigFileDiagnostic: (d) => {
      throw new Error(ts.flattenDiagnosticMessageText(d.messageText, "\n"));
    },
  });
  const replaced = new Map(
    Object.entries(swaps).map(([file, text]) => [resolve(REPO, file), text]),
  );
  const host = ts.createCompilerHost(parsed.options);
  const { getSourceFile, readFile, fileExists } = host;
  host.getSourceFile = (fileName, languageVersion, ...rest) =>
    replaced.has(resolve(fileName))
      ? ts.createSourceFile(fileName, replaced.get(resolve(fileName)), languageVersion)
      : getSourceFile.call(host, fileName, languageVersion, ...rest);
  host.readFile = (fileName) => replaced.get(resolve(fileName)) ?? readFile.call(host, fileName);
  host.fileExists = (fileName) =>
    replaced.has(resolve(fileName)) || fileExists.call(host, fileName);
  const program = ts.createProgram({ rootNames: parsed.fileNames, options: parsed.options, host });
  return ts
    .getPreEmitDiagnostics(program)
    .filter((d) => d.file && resolve(d.file.fileName).startsWith(dir))
    .map((d) => ({
      file: relative(REPO, d.file.fileName),
      message: ts.flattenDiagnosticMessageText(d.messageText, " "),
    }));
}

/** Runs the real script with CONTRACTS_SRC = `src` into a temp workspace; returns the generated file. */
function generatedFrom(src, file) {
  const root = workspace();
  const run = sync(root, { src });
  expect(run.status, run.out).toBe(0);
  return readFileSync(join(root, file), "utf8");
}

describe("a contract change breaks typecheck where it is used (AC 2)", () => {
  it("a renamed field in a modified copy passed as CONTRACTS_SRC breaks packages/api", SLOW, () => {
    const unchanged = generatedFrom(source(), GENERATED.api);
    expect(typecheck("api", { [GENERATED.api]: unchanged })).toEqual([]);

    const renamed = source({
      edit: (name, text) =>
        name === "openapi.yaml"
          ? text.replace("lateByMs: { type: integer", "lateMs: { type: integer")
          : text,
    });
    const errors = typecheck("api", { [GENERATED.api]: generatedFrom(renamed, GENERATED.api) });

    const inProblem = errors.filter((e) => e.file === "packages/api/src/problem.ts");
    expect(inProblem.length, JSON.stringify(errors, null, 2)).toBeGreaterThan(0);
    expect(inProblem.some((e) => e.message.includes("lateByMs"))).toBe(true);
  });

  it(
    "a renamed field in a modified copy passed as CONTRACTS_SRC breaks packages/live",
    SLOW,
    () => {
      const unchanged = generatedFrom(source(), GENERATED.ws);
      expect(typecheck("live", { [GENERATED.ws]: unchanged })).toEqual([]);

      const renamed = source({
        edit: (name, text) => {
          if (name !== "ws-events.schema.json") return text;
          const schema = JSON.parse(text);
          const bid = schema.$defs.bid;
          bid.required = bid.required.map((key) => (key === "deadlineAt" ? "deadline" : key));
          bid.properties.deadline = bid.properties.deadlineAt;
          delete bid.properties.deadlineAt;
          return `${JSON.stringify(schema, null, 2)}\n`;
        },
      });
      const errors = typecheck("live", { [GENERATED.ws]: generatedFrom(renamed, GENERATED.ws) });

      const inTest = errors.filter((e) => e.file === "packages/live/src/ws-types.test.ts");
      expect(inTest.length, JSON.stringify(errors, null, 2)).toBeGreaterThan(0);
      expect(inTest.some((e) => e.message.includes("deadlineAt"))).toBe(true);
    },
  );
});

// Keeps the helper honest: the temp workspace starts with the repo's contracts/ exactly.
it("the temp workspace is a faithful copy of contracts/", () => {
  const root = workspace();
  expect(snapshot(join(root, "contracts"))).toEqual(snapshot(join(REPO, "contracts")));
});
