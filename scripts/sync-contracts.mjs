#!/usr/bin/env node
// Copies drop-backend's contract into contracts/ and regenerates the types the frontend builds on
// (contracts/SYNC.md, ADR-F02). contracts/ is never edited by hand; this script is the only writer.
//
//   pnpm contract:sync                    copy CONTRACTS_SRC → contracts/, write VERSION, regenerate both type files
//   pnpm contract:sync --check            report drift (source ↔ contracts/ ↔ generated files); write nothing
//   pnpm contract:sync --check-generated  generated files current with contracts/ (in `pnpm check`; no backend needed)
//   --root <dir>                          workspace to act on (default: this repo; the tests use temp copies)
//
// CONTRACTS_SRC defaults to ../drop-backend/contracts, resolved from the root. Exit codes: 0 ok, 1 drift or
// refused, 2 source not found.
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { compile } from "json-schema-to-typescript";
import openapiTS, { astToString } from "openapi-typescript";
import { parse } from "yaml";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OPENAPI = "openapi.yaml";
const WS = "ws-events.schema.json";
const VERSION = "contracts/VERSION";
export const GENERATED = {
  api: "packages/api/src/schema.d.ts",
  ws: "packages/live/src/ws-types.ts",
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

const banner = (source, version) =>
  `// Generated from contracts/${source} (contract VERSION ${version}) by \`pnpm contract:sync\`.\n` +
  `// Do not edit: change the contract in drop-backend, then sync (contracts/SYNC.md).\n\n`;

/** packages/api/src/schema.d.ts: `paths`, `components` and `operations` for openapi-fetch. */
export async function generateApiTypes(openapiText, version) {
  const ast = await openapiTS(openapiText, { silent: true });
  return banner(OPENAPI, version) + astToString(ast);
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
  return banner(WS, version) + types;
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

/** The generated files and VERSION that a contract folder implies, keyed by path from the root. */
async function generatedFrom(dir) {
  for (const name of [OPENAPI, WS]) assertRegular(join(dir, name), `${dir}/${name}`);
  const openapi = readFileSync(join(dir, OPENAPI), "utf8");
  const version = readVersion(openapi);
  return {
    version,
    files: {
      [VERSION]: `${version}\n`,
      [GENERATED.api]: await generateApiTypes(openapi, version),
      [GENERATED.ws]: await generateWsTypes(readFileSync(join(dir, WS), "utf8"), version),
    },
  };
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

  const src = resolve(root, process.env.CONTRACTS_SRC || "../drop-backend/contracts");
  if (!existsSync(join(src, OPENAPI)) || !existsSync(join(src, WS))) {
    console.error(
      `contract source not found: ${src} (set CONTRACTS_SRC to drop-backend/contracts).`,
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
