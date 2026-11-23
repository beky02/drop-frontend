// `pnpm contract:sync` (F01b AC 1 and AC 2). Every test acts on temporary copies: the repo's contracts/ is only
// read, never written (CLAUDE.md: never hand-edit contracts/).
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
import { GENERATED, compareSemver, readVersion } from "./sync-contracts.mjs";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SCRIPT = join(REPO, "scripts", "sync-contracts.mjs");
const SLOW = { timeout: 90_000 }; // a run generates both type files; the AC 2 tests also build TS programs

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
