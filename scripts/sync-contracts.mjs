#!/usr/bin/env node
// Copies drop-backend's contract into contracts/ and regenerates what the frontend builds on from it
// (contracts/SYNC.md, ADR-F02): the API and WS types, and the tables of what the server hasn't built yet (F22c).
// contracts/ is never edited by hand; this script is the only writer of it and of the generated files.
//
//   pnpm contract:sync                    copy CONTRACTS_SRC → contracts/, write VERSION, regenerate the three files
//   pnpm contract:sync --check            report drift (source ↔ contracts/ ↔ generated files); write nothing
//   pnpm contract:sync --check-generated  generated files current with contracts/ (in `pnpm check`; no backend needed)
//   --root <dir>                          workspace to act on (default: this repo; the tests use temp copies)
//
// CONTRACTS_SRC defaults to ../drop-backend/contracts next to the main checkout, so a linked worktree
// (.claude/worktrees/…) finds the same one; outside git, next to the root. Exit codes: 0 ok, 1 drift or refused,
// 2 source not found.
import { spawnSync } from "node:child_process";
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { compile } from "json-schema-to-typescript";
import openapiTS, { astToString } from "openapi-typescript";
import { format, resolveConfig } from "prettier";
import { parse } from "yaml";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OPENAPI = "openapi.yaml";
const WS = "ws-events.schema.json";
const VERSION = "contracts/VERSION";
export const GENERATED = {
  api: "packages/api/src/schema.d.ts",
  ws: "packages/live/src/ws-types.ts",
  marks: "packages/api/src/implemented.gen.ts",
};

const SEMVER =
  /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+[0-9A-Za-z.-]+)?$/;

/** `info.version` of an OpenAPI document; it must be semver (the backend bumps it on every change). */
export function readVersion(openapiText) {
  const version = parse(openapiText)?.info?.version;
  if (typeof version !== "string") throw new Error("openapi.yaml has no info.version.");
  if (!SEMVER.test(version)) throw new Error(`info.version "${version}" is not semver (x.y.z).`);
  return version;
}

/** Semver precedence: < 0 when a is older than b, 0 when equal, > 0 when newer. Build metadata is ignored. */
export function compareSemver(a, b) {
  const [, ...pa] = a.match(SEMVER);
  const [, ...pb] = b.match(SEMVER);
  for (let i = 0; i < 3; i++) {
    if (Number(pa[i]) !== Number(pb[i])) return Number(pa[i]) - Number(pb[i]);
  }
  const [preA, preB] = [pa[3], pb[3]];
  if (preA === preB) return 0;
  if (preA === undefined) return 1; // a release is newer than its pre-releases
  if (preB === undefined) return -1;
  const ia = preA.split(".");
  const ib = preB.split(".");
  for (let i = 0; i < Math.min(ia.length, ib.length); i++) {
    const [x, y] = [ia[i], ib[i]];
    if (x === y) continue;
    const [nx, ny] = [/^\d+$/.test(x), /^\d+$/.test(y)];
    if (nx && ny) return Number(x) - Number(y);
    if (nx !== ny) return nx ? -1 : 1; // numeric identifiers sort before text
    return x < y ? -1 : 1;
  }
  return ia.length - ib.length;
}

const banner = (sources, version) =>
  `// Generated from ${sources.map((s) => `contracts/${s}`).join(" and ")} (contract VERSION ${version}) by \`pnpm contract:sync\`.\n` +
  `// Do not edit: change the contract in drop-backend, then sync (contracts/SYNC.md).\n\n`;

/** packages/api/src/schema.d.ts: `paths`, `components` and `operations` for openapi-fetch. */
export async function generateApiTypes(openapiText, version) {
  const ast = await openapiTS(openapiText, { silent: true });
  return banner([OPENAPI], version) + astToString(ast);
}

/** packages/live/src/ws-types.ts: one type per message in ws-events.schema.json. */
export async function generateWsTypes(schemaText, version) {
  const types = await compile(JSON.parse(schemaText), "LiveMessage", {
    bannerComment: "",
    // Messages list the fields the contract defines; anything else the server sends is not typed (no index
    // signatures), and `maxItems: 20` stays an array instead of a union of 21 tuples.
    additionalProperties: false,
    ignoreMinAndMaxItems: true,
    format: true,
    // The contract's $refs are all internal; never fetch one over the network (this runs in CI).
    $refOptions: { resolve: { http: false } },
  });
  return banner([WS], version) + types;
}

// ---------------------------------------------------------------- the contract's marks (F22c)
// drop-backend marks what its server hasn't built yet (its tools/contract_marks.py, contract 0.13.0):
// `x-implemented: false` with `x-task: B19` where `_markable` allows it, `x-unimplemented-values: {VALUE: B16}` on an
// enum, and `x-pending: [{task, change}]` on what is served today but changes later. The sync refuses a bad mark as
// drop-backend's check does and writes the rest to implemented.gen.ts, the tables F23's gate reads.
const IMPLEMENTED = "x-implemented";
const TASK = "x-task";
const VALUES = "x-unimplemented-values";
const PENDING = "x-pending";
const TASK_ID = /^B\d{2}[a-z]?$/;
const HTTP_METHODS = new Set(["get", "put", "post", "delete", "patch", "head", "options", "trace"]);
const MARKABLE_IN = new Set(["properties", "$defs", "schemas", "responses"]); // a child of these mappings
const MARKABLE_LISTS = new Set(["parameters", "oneOf", "anyOf"]); // an entry of these lists
const VARIANTS = new Set(["oneOf", "anyOf"]); // a marked entry stands for its $def, which is listed instead

/** implemented.gen.ts's tables, in its order, with what each key names (F22c plan D1). */
const TABLES = {
  operations: "An operation: `GET /drops/{dropId}/bids`",
  responses:
    "A response: `GET /drops/{dropId}/bids 401`, or a component one: `#/components/responses/Name`",
  requestBodies: "A request body: `POST /drops/{dropId}/registrations body`",
  parameters:
    "A parameter: `GET /drops/{dropId}/bids?order` (query), `… path:dropId`, `… header:Name`, `… cookie:name`;\n" +
    "a path-level one under each operation of its path that isn't marked and doesn't declare its own",
  schemas: "A whole schema: `ProductCategory` (an OpenAPI `$defs` entry: `Schema/$defs/Name`)",
  properties:
    "A property, at any depth: `DropSummary.code`, `DropSummary.product.imageSmall`, `Schema.list[].field`,\n" +
    "`POST /awards/{dropId}/claim body.recipientName`, `GET /path 200.field`",
  values:
    "An enum value (`x-unimplemented-values`): `ErrorCode.ENTRY_FEE_ACK_REQUIRED`, `Problem.reason.TOO_SHORT`,\n" +
    "`GET /wallet/ledger?group.VALUE`",
  wsMessages: "A WS message, by its `type`: `ws:lobby`, `ws:lobby.tick`",
  wsDefs: "A WS `$defs` entry that isn't a message: `ws:lobbyFields`",
  wsProperties: "A WS property: `ws:snapshot.maxBids`, `ws:snapshot.phase.kind`",
  wsValues: "A WS enum value: `ws:phase.kind.VALUE`",
};

const isObject = (node) => node !== null && typeof node === "object" && !Array.isArray(node);
const isMarked = (node) => isObject(node) && node[IMPLEMENTED] === false;
const pointerOf = (seg) =>
  `/${seg.map((s) => s.replaceAll("~", "~0").replaceAll("/", "~1")).join("/")}`;

function resolveRef(doc, ref) {
  let node = doc;
  for (const part of ref.slice(2).split("/")) {
    const key = part.replaceAll("~1", "/").replaceAll("~0", "~");
    if (!isObject(node) || !(key in node)) return undefined;
    node = node[key];
  }
  return node;
}

const deref = (doc, node) =>
  typeof node?.$ref === "string" && node.$ref.startsWith("#/") ? resolveRef(doc, node.$ref) : node;

/** drop-backend's `_markable`: a child of `properties`, `$defs`, `schemas` or `responses`, a `requestBody`, an
 * operation, or an entry of `parameters`, `oneOf` or `anyOf`. */
function markable(seg, inList) {
  if (inList !== null) return MARKABLE_LISTS.has(inList);
  if (seg.length < 2) return false;
  if (MARKABLE_IN.has(seg.at(-2)) || seg.at(-1) === "requestBody") return true;
  return seg.length === 3 && seg[0] === "paths" && HTTP_METHODS.has(seg[2]);
}

/**
 * The marks that are malformed or sit where none may: drop-backend's `_check`, except its rule that a marked property
 * can't be required (it keeps drop-backend's implemented view valid and hides no mark; its CI runs it). One rule is
 * ours: a marked `oneOf`/`anyOf` entry must `$ref` its definition, as drop-backend lists nothing for it otherwise
 * (F22c plan D3, D4).
 */
export function markProblems(doc) {
  const problems = [];
  const walk = (node, seg, inList, underMark) => {
    if (Array.isArray(node)) {
      node.forEach((value, i) => walk(value, [...seg, String(i)], seg.at(-1) ?? null, underMark));
      return;
    }
    if (!isObject(node)) return;
    const at = pointerOf(seg);
    const marked = isMarked(node);
    if (IMPLEMENTED in node && !marked) {
      problems.push(`${at}: x-implemented must be false (drop the key once it is built)`);
    }
    if (marked) {
      if (!markable(seg, inList))
        problems.push(`${at}: x-implemented can't go here (not a markable node)`);
      if (!TASK_ID.test(String(node[TASK] ?? ""))) {
        problems.push(`${at}: x-task must name a task, such as B19`);
      }
      if (VARIANTS.has(inList)) {
        const ref = node.$ref;
        if (typeof ref !== "string" || !ref.startsWith("#/")) {
          problems.push(`${at}: a marked ${inList} entry must $ref its definition, marked too`);
        } else if (!isMarked(resolveRef(doc, ref))) {
          problems.push(`${at}: marked, but ${ref} isn't`);
        }
      }
    } else if (TASK in node && !(IMPLEMENTED in node)) {
      problems.push(`${at}: x-task without x-implemented: false`);
    }
    const ref = node.$ref;
    if (!marked && !underMark && typeof ref === "string" && ref.startsWith("#/")) {
      if (isMarked(resolveRef(doc, ref))) {
        // Its target is listed and it isn't: a lookup by where it sits would read it as built.
        problems.push(`${at}: not marked, but ${ref} is (the view would lose its target)`);
      }
    }
    const values = node[VALUES];
    if (values != null) {
      if (!isObject(values)) {
        problems.push(`${at}: x-unimplemented-values must map each enum value to its task`);
      } else {
        const allowed = (Array.isArray(node.enum) ? node.enum : []).map(String);
        for (const [value, task] of Object.entries(values)) {
          if (!allowed.includes(value)) {
            problems.push(`${at}: x-unimplemented-values names ${value}, which isn't in its enum`);
          }
          if (!TASK_ID.test(String(task))) {
            problems.push(
              `${at}: x-unimplemented-values ${value}: ${JSON.stringify(task)} is not a task id`,
            );
          }
        }
      }
    }
    const entries = node[PENDING];
    if (entries != null) {
      const good =
        Array.isArray(entries) &&
        entries.length > 0 &&
        entries.every(
          (e) =>
            isObject(e) &&
            TASK_ID.test(String(e.task ?? "")) &&
            String("change" in e ? e.change : "").trim(),
        );
      if (!good)
        problems.push(`${at}: each x-pending entry needs a task (such as B19) and a change`);
    }
    for (const [key, value] of Object.entries(node)) {
      walk(value, [...seg, key], null, underMark || marked);
    }
  };
  walk(doc, [], null, false);
  return problems;
}

/** The key's tail: `.name` per `properties` step, `[]` per `items`; media types, `schema` and allOf/oneOf/anyOf
 * indexes say nothing a lookup needs (as drop-backend's labels); any other step stays, as `/step`. */
function tail(rest) {
  let out = "";
  for (let i = 0; i < rest.length; i++) {
    const part = rest[i];
    if (part === "properties" && i + 1 < rest.length) out += `.${rest[++i]}`;
    else if (part === "items") out += "[]";
    else if (["content", "allOf", "oneOf", "anyOf"].includes(part)) i++;
    else if (part !== "schema") out += `/${part}`;
  }
  return out;
}

/** `?name` for a query parameter, ` in:name` for the others; a `$ref` parameter by its target. A parameter that has
 * neither is a problem (`seg` is where it sits). */
function paramSuffix(doc, entry, seg, problems) {
  const param = deref(doc, entry);
  if (!isObject(param) || typeof param.name !== "string" || typeof param.in !== "string") {
    problems.push(
      param === undefined
        ? `${OPENAPI} ${pointerOf(seg)}: $ref ${entry.$ref} doesn't resolve`
        : `${OPENAPI} ${pointerOf(seg)}: a parameter needs a name and an in`,
    );
    return " ?";
  }
  return param.in === "query" ? `?${param.name}` : ` ${param.in}:${param.name}`;
}

/** Whether operation `op` declares its own parameter of `param`'s name and `in` (OpenAPI: it wins over the path's). */
const declares = (doc, op, param) =>
  (Array.isArray(op?.parameters) ? op.parameters : []).some((entry) => {
    const own = deref(doc, entry);
    return own?.name === param?.name && own?.in === param?.in;
  });

const messageType = (doc, name) => {
  const type = doc.$defs?.[name]?.properties?.type?.const;
  return typeof type === "string" && type ? type : null;
};

/**
 * The keys of the node at `seg`: where it sits, the way F23 looks it up (F22c plan D1). One key, except for a
 * path-level parameter and what is in it (its enum, its pending): one per operation of the path that isn't marked whole
 * (listed as such) and doesn't declare its own (D2).
 */
function keysOf(doc, seg, file, problems) {
  if (file !== "openapi" || seg[0] !== "paths" || seg[2] !== "parameters" || seg.length < 4) {
    return [keyOf(doc, seg, file, problems)];
  }
  const [, path, , index, ...rest] = seg;
  const item = doc.paths[path];
  const entry = item.parameters[index];
  const suffix = paramSuffix(doc, entry, seg.slice(0, 4), problems);
  return Object.entries(item)
    .filter(([method, op]) => HTTP_METHODS.has(method) && !isMarked(op))
    .filter(([, op]) => !declares(doc, op, deref(doc, entry)))
    .map(([method]) => `${method.toUpperCase()} ${path}${suffix}${tail(rest)}`);
}

/** The key of a node that isn't in a path-level parameter (`keysOf` has those). */
function keyOf(doc, seg, file, problems) {
  if (file === "ws") {
    if (!seg.length) return WS;
    if (seg[0] === "$defs" && seg.length > 1) {
      return `ws:${messageType(doc, seg[1]) ?? seg[1]}${tail(seg.slice(2))}`;
    }
    return `ws:#${pointerOf(seg)}`;
  }
  if (!seg.length) return OPENAPI;
  const [root, name, step, ...rest] = seg;
  if (root === "paths" && name !== undefined) {
    if (step === undefined) return name;
    if (!HTTP_METHODS.has(step)) return `${name}${tail([step, ...rest])}`;
    const head = `${step.toUpperCase()} ${name}`;
    if (rest[0] === "parameters" && rest.length > 1) {
      const entry = doc.paths[name][step].parameters[rest[1]];
      return `${head}${paramSuffix(doc, entry, seg.slice(0, 5), problems)}${tail(rest.slice(2))}`;
    }
    if (rest[0] === "requestBody") return `${head} body${tail(rest.slice(1))}`;
    if (rest[0] === "responses" && rest.length > 1)
      return `${head} ${rest[1]}${tail(rest.slice(2))}`;
    return `${head}${tail(rest)}`;
  }
  if (root === "components" && step !== undefined) {
    return name === "schemas"
      ? `${step}${tail(rest)}`
      : `#/components/${name}/${step}${tail(rest)}`;
  }
  return `#${pointerOf(seg)}`;
}

/** The table a marked node goes to (only a markable one gets here). */
function tableOf(doc, seg, inList, file) {
  if (file === "ws") {
    if (seg.length === 2 && seg[0] === "$defs")
      return messageType(doc, seg[1]) ? "wsMessages" : "wsDefs";
    return seg.at(-2) === "properties" ? "wsProperties" : "wsDefs";
  }
  if (inList === "parameters") return "parameters";
  if (seg.length === 3 && seg[0] === "paths") return "operations";
  if (seg.at(-2) === "properties") return "properties"; // even one named `requestBody`
  if (seg.at(-1) === "requestBody") return "requestBodies";
  return seg.at(-2) === "responses" ? "responses" : "schemas";
}

/**
 * Every mark of both documents, as implemented.gen.ts lists them: `tables` (key → task, keys sorted), `pending`
 * (sorted by `at`) and `found` (each listed mark with its key and JSON pointer, for a check against drop-backend's
 * `marks()`). As `marks()`: nothing inside a marked node, and a marked oneOf/anyOf entry stands for its $def. Two
 * marks with one key and one task are one entry. Throws once, naming every refused mark, and two marks with one key
 * but different tasks (F22c plan D3).
 */
export function readMarks(openapi, ws) {
  const files = { openapi: [OPENAPI, openapi], ws: [WS, ws] };
  const problems = Object.values(files).flatMap(([name, doc]) =>
    markProblems(doc).map((p) => `${name} ${p}`),
  );
  const tables = Object.fromEntries(Object.keys(TABLES).map((name) => [name, new Map()]));
  const pending = [];
  const found = [];
  const add = (file, table, key, task, seg) => {
    const pointer = pointerOf(seg);
    const twin = tables[table].get(key);
    if (twin && twin.task !== task) {
      problems.push(
        `${files[file][0]} two marks have the key "${key}" (${table}) and different tasks: ` +
          `${twin.pointer} (${twin.task}), ${pointer} (${task})`,
      );
    }
    if (!twin) tables[table].set(key, { task, pointer });
    found.push({ file, table, key, task, pointer });
  };
  const walk = (doc, node, seg, inList, file) => {
    if (Array.isArray(node)) {
      node.forEach((value, i) => walk(doc, value, [...seg, String(i)], seg.at(-1) ?? null, file));
      return;
    }
    if (!isObject(node)) return;
    if (isMarked(node)) {
      if (VARIANTS.has(inList)) return;
      const table = tableOf(doc, seg, inList, file);
      for (const key of keysOf(doc, seg, file, problems))
        add(file, table, key, String(node[TASK]), seg);
      return;
    }
    if (isObject(node[VALUES])) {
      const table = file === "ws" ? "wsValues" : "values";
      for (const at of keysOf(doc, seg, file, problems)) {
        for (const [value, task] of Object.entries(node[VALUES])) {
          add(file, table, `${at}.${value}`, String(task), seg);
        }
      }
    }
    if (Array.isArray(node[PENDING])) {
      for (const at of keysOf(doc, seg, file, problems)) {
        for (const entry of node[PENDING].filter(isObject)) {
          pending.push({ at, task: String(entry.task), change: String(entry.change) });
        }
      }
    }
    for (const [key, value] of Object.entries(node)) {
      if (key !== VALUES && key !== PENDING) walk(doc, value, [...seg, key], null, file);
    }
  };
  for (const [file, [, doc]] of Object.entries(files)) walk(doc, doc, [], null, file);
  if (problems.length) {
    throw new Error(
      `the contract's marks are refused:\n${problems.map((p) => `  ${p}`).join("\n")}`,
    );
  }
  const byKey = ([a], [b]) => (a < b ? -1 : a > b ? 1 : 0);
  return {
    tables: Object.fromEntries(
      Object.entries(tables).map(([name, map]) => [
        name,
        Object.fromEntries([...map].sort(byKey).map(([key, { task }]) => [key, task])),
      ]),
    ),
    pending: pending.sort((a, b) => byKey([a.at], [b.at])),
    found,
  };
}

/**
 * Each operation whose JSON body is a `$ref` to a component schema → that schema's name (F22c C1): a mark on the
 * component (`PreferencesPatch.homeChecklistHidden`) is keyed at the component, so the request gate reads this to
 * know which component a body is. Inline bodies are keyed `<op> body.<field>` already.
 */
export function requestBodySchemas(openapi) {
  const out = {};
  for (const [path, item] of Object.entries(openapi.paths ?? {})) {
    for (const method of ["get", "put", "post", "delete", "patch"]) {
      const ref = item?.[method]?.requestBody?.content?.["application/json"]?.schema?.$ref;
      const name =
        typeof ref === "string" ? /^#\/components\/schemas\/([^/]+)$/.exec(ref)?.[1] : undefined;
      if (name) out[`${method.toUpperCase()} ${path}`] = name;
    }
  }
  return Object.fromEntries(Object.entries(out).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
}

/** packages/api/src/implemented.gen.ts: the marks as `as const` tables, formatted with this repo's Prettier config
 * (resolved here, not from `--root`, so a temp workspace writes the same bytes; it has no classes to sort). */
export async function generateMarks(openapiText, wsText, version) {
  const { tables, pending } = readMarks(parse(openapiText), JSON.parse(wsText));
  const doc = (text, indent) =>
    text.includes("\n")
      ? `${indent}/**\n${text
          .split("\n")
          .map((line) => `${indent} * ${line}`)
          .join("\n")}\n${indent} */\n`
      : `${indent}/** ${text} */\n`;
  const body = Object.entries(TABLES)
    .map(
      ([name, what]) =>
        `${doc(`${what}.`, "  ")}  ${name}: ${JSON.stringify(tables[name], null, 2)},`,
    )
    .join("\n");
  const text =
    banner([OPENAPI, WS], version) +
    doc(
      "What the real server hasn't built yet, from the contract's `x-implemented: false` + `x-task` and\n" +
        "`x-unimplemented-values` marks (drop-backend's tools/contract_marks.py): key → the task that builds it.\n" +
        "A key that isn't listed is built. One table per kind, so a WS message and a WS property never collide.",
      "",
    ) +
    `export const NOT_IMPLEMENTED = {\n${body}\n} as const;\n\n` +
    doc(
      "`x-pending`: served today, changing later (`at` is the key of where it sits). For docs only; never gate on it.",
      "",
    ) +
    `export const PENDING = ${JSON.stringify(pending, null, 2)} as const;\n\n` +
    doc(
      "Each operation whose JSON body is a component schema → its name: a mark on that schema's fields\n" +
        "(`properties`: `PreferencesPatch.homeChecklistHidden`) applies to the operation's body (F22c C1).",
      "",
    ) +
    `export const REQUEST_BODY_SCHEMAS = ${JSON.stringify(requestBodySchemas(parse(openapiText)), null, 2)} as const;\n`;
  const {
    plugins: _plugins,
    tailwindStylesheet: _tailwind,
    ...options
  } = (await resolveConfig(join(REPO, GENERATED.marks))) ?? {};
  return format(text, { ...options, parser: "typescript" });
}

/**
 * Refuses anything but a plain file: a symlink would copy a file from outside the contract into contracts/
 * (and a commit), or write through to wherever it points. A missing file is fine (it is about to be written).
 */
function assertRegular(file, label) {
  let stat = null;
  try {
    stat = lstatSync(file);
  } catch {
    return;
  }
  if (!stat.isFile()) throw new Error(`${label} is not a regular file; refusing to follow it.`);
}

/** The files a contract folder is made of: the two schemas and the golden CSVs, as paths inside it. */
function contractFiles(dir, label) {
  const golden = existsSync(join(dir, "golden"))
    ? readdirSync(join(dir, "golden"))
        .filter((name) => name.endsWith(".csv"))
        .sort()
        .map((name) => `golden/${name}`)
    : [];
  const files = [OPENAPI, WS, ...golden];
  for (const name of files) assertRegular(join(dir, name), `${label}/${name}`);
  return files;
}

/** The generated files and VERSION that a contract folder implies, keyed by path from the root. The marks go first:
 * a refused one fails before anything is generated or written. */
async function generatedFrom(dir) {
  for (const name of [OPENAPI, WS]) assertRegular(join(dir, name), `${dir}/${name}`);
  const openapi = readFileSync(join(dir, OPENAPI), "utf8");
  const ws = readFileSync(join(dir, WS), "utf8");
  const version = readVersion(openapi);
  const marks = await generateMarks(openapi, ws, version);
  return {
    version,
    files: {
      [VERSION]: `${version}\n`,
      [GENERATED.api]: await generateApiTypes(openapi, version),
      [GENERATED.ws]: await generateWsTypes(ws, version),
      [GENERATED.marks]: marks,
    },
  };
}

/**
 * CONTRACTS_SRC's default: ../drop-backend/contracts next to the main checkout. From a linked worktree
 * (.claude/worktrees/…) git's common dir is the main checkout's `.git`, so every checkout finds the same one. When
 * the root isn't a checkout's top level (the tests' temp copies), next to the root.
 */
function defaultSource(root) {
  const git = spawnSync(
    "git",
    ["rev-parse", "--path-format=absolute", "--show-toplevel", "--git-common-dir"],
    { cwd: root, encoding: "utf8" },
  );
  const [top, common] = git.status === 0 ? git.stdout.trim().split("\n") : [];
  const checkout =
    top && top === realpathSync(root) && basename(common) === ".git" ? dirname(common) : root;
  return resolve(checkout, "../drop-backend/contracts");
}

/** Paths whose content on disk differs from `files` (or is missing). */
function drift(root, files) {
  return Object.entries(files)
    .filter(([path, text]) => {
      const file = join(root, path);
      return !existsSync(file) || !readFileSync(file).equals(Buffer.from(text));
    })
    .map(([path]) => path);
}

async function main(argv) {
  const flag = (name) => argv.includes(name);
  const rootAt = argv.indexOf("--root");
  const root = resolve(rootAt >= 0 ? argv[rootAt + 1] : REPO);
  const contracts = join(root, "contracts");

  if (flag("--check-generated")) {
    const { files } = await generatedFrom(contracts);
    const stale = drift(root, files);
    if (stale.length) {
      console.error(
        `contract types are stale against contracts/: ${stale.join(", ")}.\n` +
          "Generated files are never edited by hand. Regenerate them from our own copy (no backend checkout\n" +
          "needed): `CONTRACTS_SRC=contracts pnpm contract:sync`.",
      );
      return 1;
    }
    console.log("contract types OK: generated files match contracts/.");
    return 0;
  }

  const src = process.env.CONTRACTS_SRC
    ? resolve(root, process.env.CONTRACTS_SRC)
    : defaultSource(root);
  if (!existsSync(join(src, OPENAPI)) || !existsSync(join(src, WS))) {
    console.error(
      `contract source not found: ${src} (the default is ../drop-backend/contracts next to the main checkout;\n` +
        "set CONTRACTS_SRC to drop-backend/contracts).",
    );
    return 2;
  }

  // Everything is computed before anything is written: a refused version or a generator error leaves
  // contracts/ as it was.
  const { version, files: generated } = await generatedFrom(src);
  const current = existsSync(join(root, VERSION))
    ? readFileSync(join(root, VERSION), "utf8").trim()
    : null;
  if (current && !SEMVER.test(current)) {
    console.error(
      `contracts/VERSION "${current}" is not semver; it is written by this script only.`,
    );
    return 1;
  }
  if (current && compareSemver(version, current) < 0) {
    console.error(
      `contract sync refused: ${version} is lower than contracts/VERSION ${current}. Sync from a newer drop-backend.`,
    );
    return 1;
  }

  const copies = Object.fromEntries(
    contractFiles(src, "CONTRACTS_SRC").map((name) => [
      `contracts/${name}`,
      readFileSync(join(src, name)),
    ]),
  );
  const files = { ...copies, ...generated };
  const removed = contractFiles(contracts, "contracts")
    .filter((name) => name.startsWith("golden/") && !(`contracts/${name}` in copies))
    .map((name) => `contracts/${name}`);
  for (const path of [...Object.keys(files), ...removed]) assertRegular(join(root, path), path);
  const changed = drift(root, files);

  if (flag("--check")) {
    const all = [...changed, ...removed.map((path) => `${path} (removed upstream)`)];
    if (all.length) {
      const contractDrift = all.some((path) => path.startsWith("contracts/"));
      console.error(
        `out of sync with ${src}:\n${all.map((p) => `  ${p}`).join("\n")}\n` +
          (contractDrift
            ? "Run `pnpm contract:sync` (its own PR, `contracts: sync <version>`)."
            : "contracts/ matches; run `pnpm contract:sync` to regenerate the types."),
      );
      return 1;
    }
    console.log(`contracts/ is in sync with ${src} (VERSION ${version}).`);
    return 0;
  }

  for (const path of changed) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), files[path]);
  }
  for (const path of removed) rmSync(join(root, path));

  const contractChanged = [...changed, ...removed].some(
    (path) => path.startsWith("contracts/") && path !== VERSION,
  );
  if (current === version && contractChanged) {
    console.warn(
      `warning: the contract changed but info.version is still ${version}; ask drop-backend to bump it.`,
    );
  }
  console.log(
    `contract sync: ${current ?? "none"} → ${version}; ` +
      (changed.length + removed.length
        ? `${[...changed, ...removed.map((p) => `${p} (removed)`)].join(", ")}`
        : "nothing changed"),
  );
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).then(
    (code) => process.exit(code),
    (error) => {
      console.error(`contract sync failed: ${error.message}`);
      process.exit(1);
    },
  );
}
