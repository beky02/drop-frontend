#!/usr/bin/env node
// NEXT_PUBLIC_API_MODE for apps/miniapp (F01d): `mock` answers every API request from F01c's MSW mocks in the
// browser, `live` talks to drop-backend. Unset means `mock` under `next dev` and `live` under `next build`, so an
// unset production build never ships mocks. apps/miniapp/next.config.ts imports resolveApiMode() from here.
//
//   node scripts/api-mode.mjs dev <app>                       before `next dev`: worker into public/ (mock) or out (live)
//   node scripts/api-mode.mjs finish-build <app>              after `next build`: out/ gets the worker iff it has MSW code
//   node scripts/api-mode.mjs check <app> --expect live|mock [--release]  out/ is mock-free (live) or complete (mock);
//                                                            --release: and no API base on this machine (predeploy,
//                                                            build:vercel)
//   node scripts/api-mode.mjs build live|mock                 clean out/, build with the mode set, check it
import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
} from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { assetsOf } from "./first-load.mjs";
import { MAIN_PORTS, portsFor } from "./ports.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const MODES = ["mock", "live"];
export const WORKER = "mockServiceWorker.js";

/**
 * The live room's demo panel's marker (F06e: its `data-drop-demo`): a mock build must contain it, so the live check
 * for it isn't vacuous.
 */
export const DEMO_MARKER = "__dropLiveDemo__";

/**
 * The live demo's sim switch (src/lib/live-demo/flag.ts, its sessionStorage key): only the mock build's demo panel and
 * mocks read it, so a live build may not contain it (F12e, BACKLOG F22a; a fresh live build had none, 30 Nov 2026).
 */
export const SIM_MARKER = "drop.mocks.sim";

/**
 * Strings that survive minification in MSW's browser code (its messages to the worker and its default worker
 * URL) and in ours (the Playwright handle). A live build may contain none of them.
 */
export const MOCK_MARKERS = [
  "mockServiceWorker",
  "MOCKING_ENABLED",
  "INTEGRITY_CHECK_REQUEST",
  "__dropMocks",
  // The mock server itself (createMockApi), so handlers and fixtures are caught without any browser code.
  "__dropMockApi__",
  // The mock API's host: in a live build the client's mock branch folds away with it.
  "api.drop.test",
  // The mock telebirr bridge (F02b): its marker (and the `window.__dropTelebirr` handle) and drop-backend B04's mock
  // auth code. A live build signs in only through telebirr's real bridge.
  "__dropTelebirr",
  "test-+251",
  // The live client's handle for Playwright (F05b, src/lib/mocks.ts).
  "__dropLive",
  // The live room's demo panel (F06e, src/lib/live-demo/panel.tsx).
  DEMO_MARKER,
  // Its sim switch (F12e).
  SIM_MARKER,
];

/** The contract's local server: the API base of a build that doesn't set NEXT_PUBLIC_API_BASE_URL (src/lib/api.ts). */
export const LOCAL_API_BASE = "http://localhost:8000/v1";
/**
 * The plain-`http:` allow-list of a dev or smoke build (as deploy/nginx/render.mjs allows): narrow on purpose, the three
 * names those builds use. A release build's refusal is wider (`isThisMachine`).
 */
const THIS_MACHINE = new Set(["localhost", "127.0.0.1", "[::1]"]);

/**
 * Whether a parsed URL's hostname is this machine as a literal address or a standard name (F74, F12i SEC-M4, SEC3): the
 * URL parser already writes `127.1`, `2130706433`, `0x7f000001` and `0177.0.0.1` as `127.0.0.1`, `[0:0:0:0:0:0:0:1]` as
 * `[::1]`, and `LOCALHOST.` as `localhost.`; what is left to name: `localhost` and `*.localhost` (a trailing dot too), the
 * hosts-file names `localhost.localdomain`, `ip6-localhost`, `ip6-loopback`; all of 127/8 and `0.0.0.0`; `[::1]`, `[::]`,
 * `[::ffff:127.x.y.z]` and `[::ffff:0.0.0.0]` (written `[::ffff:7fxx:xxxx]`, `[::ffff:0:0]`), and the old IPv4-compatible
 * `[::127.x.y.z]` (`[::7fxx:xxxx]`). A DNS name that resolves here can't be told at build time.
 */
export function isThisMachine(hostname) {
  const host = hostname.toLowerCase().replace(/\.$/, "");
  return (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host === "localhost.localdomain" ||
    host === "ip6-localhost" ||
    host === "ip6-loopback" ||
    /^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host) ||
    host === "0.0.0.0" ||
    host === "[::1]" ||
    host === "[::]" ||
    host === "[::ffff:0:0]" ||
    /^\[::(ffff:)?7f[0-9a-f]{2}:[0-9a-f]{1,4}\]$/.test(host)
  );
}
/**
 * This machine as a build's inlined output may spell it, for the scan of `out/` (F72, F56 review SEC4): `localhost` in any
 * case and with a trailing dot, all of 127/8, 0.0.0.0, `[::1]` and its long forms, and `[::ffff:127.x.y.z]`. The release
 * check on the configured base parses it and asks `isThisMachine`.
 */
const LOOPBACK_HOST = String.raw`(?:localhost\.?|127(?:\.\d{1,3}){3}|0\.0\.0\.0|\[(?:0{0,4}:){2,7}0{0,3}1\]|\[::ffff:127(?:\.\d{1,3}){3}\])`;
/**
 * An API base on this machine as a build inlines it (`http://localhost:8000/v1`, `http://127.0.0.2:8001/api`, …), whatever
 * its path: the host and port, then a path, a quote or the end, so `localhost.example` or `127.0.0.1.nip.io` isn't one.
 */
const LOOPBACK_API_BASE = new RegExp(
  String.raw`https?://${LOOPBACK_HOST}(?::\d{1,5})?(?=[/"'\x60\s]|$)`,
  "i",
);

/**
 * NEXT_PUBLIC_API_BASE_URL for a live build (F12e, F01d Q8/SEC4), checked before the build starts. `https:` anywhere
 * but this machine in a release build (F74, `isThisMachine`);
 * plain `http:` only to this machine (a smoke or e2e run, as deploy/nginx/render.mjs allows). A release build
 * (`pnpm build:release`, DROP_RELEASE=1) must set it, and to `https:`: an unset base would ship pointing at localhost.
 * Returns the base the build will use; throws otherwise.
 */
export function resolveApiBase(value, { release }) {
  if (value === undefined || value === "") {
    if (release) {
      throw new Error(
        "NEXT_PUBLIC_API_BASE_URL must be set for a release build (an https: URL): unset, the app would talk to " +
          `${LOCAL_API_BASE}.`,
      );
    }
    return LOCAL_API_BASE;
  }
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`NEXT_PUBLIC_API_BASE_URL is ${JSON.stringify(value)}: not a URL.`);
  }
  if (url.protocol === "https:") {
    // A release build never talks to this machine, however its base spells it (F74, F12i SEC-M4).
    if (release && isThisMachine(url.hostname)) {
      throw new Error(
        `NEXT_PUBLIC_API_BASE_URL is ${JSON.stringify(value)}: a release build can't talk to this machine.`,
      );
    }
    return value;
  }
  if (url.protocol !== "http:") {
    throw new Error(
      `NEXT_PUBLIC_API_BASE_URL is ${JSON.stringify(value)}: the API is https: (or http: to this machine).`,
    );
  }
  if (release || !THIS_MACHINE.has(url.hostname)) {
    throw new Error(
      `NEXT_PUBLIC_API_BASE_URL is ${JSON.stringify(value)}: a live build talks to the API over https: ` +
        `${release ? "in a release build" : "(plain http: only to this machine: localhost, 127.0.0.1, [::1])"}.`,
    );
  }
  return value;
}

/** The local fake live server's address in a build for these ports (F20a: each checkout has its own). */
export const fakeLiveAddress = (ports = portsFor()) => `127.0.0.1:${ports.fakeLive}`;
/** The address with no digit after it: 127.0.0.1:4175 is not in 127.0.0.1:41751. */
const addressPattern = (address) => new RegExp(`${address.replace(/\./g, "\\.")}(?!\\d)`);

/**
 * NEXT_PUBLIC_FAKE_LIVE_PORT for the mini-app's build (F20a): always this checkout's fake live port (scripts/ports.mjs),
 * the one `pnpm fake-live` listens on and the checks look for. A different value (a shell variable, an .env file)
 * fails, so the build, the server and the checks never disagree.
 */
export function resolveFakeLivePort(value, ports = portsFor()) {
  const port = String(ports.fakeLive);
  if (value !== undefined && value !== "" && value !== port) {
    throw new Error(
      `NEXT_PUBLIC_FAKE_LIVE_PORT is ${JSON.stringify(value)}, but this checkout's fake live server listens on ${port} (scripts/ports.mjs). Unset it, or move every port with DROP_PORT_BASE.`,
    );
  }
  return port;
}

/**
 * The live client's dev tools (F05b): the contract validator, which development and mock builds load lazily, and the
 * fake live servers. A live build may contain none of them (AC 3). The local fake live server: a loopback `ws:` URL on
 * any port (the mock's tickets), by address, by name or in IPv6 (F12d SEC2: the live client treats all three as
 * loopback), and the checkout's address and the main checkout's 4175 (the demo panel's control address, F20a).
 */
export function liveDevMarkers(ports = portsFor()) {
  return [
    ...new Set([
      // The validator: the bundled schema's `$id`, and an ajv option (property names survive minification).
      "contracts/ws-events.schema.json",
      "strictRequired",
      // F05a's in-memory fake's URL, the local fake live server's address, the mock's tickets.
      "live.fake.test",
      "ws://127.0.0.1:",
      "ws://localhost",
      "ws://[::1]",
      fakeLiveAddress(ports),
      fakeLiveAddress(MAIN_PORTS),
      "mock-ticket",
    ]),
  ];
}
/** This checkout's dev-tool markers. */
export const LIVE_DEV_MARKERS = liveDevMarkers();
const VALIDATOR_MARKERS = LIVE_DEV_MARKERS.slice(0, 2);

/** `mock` or `live`: the value given, else `mock` for `next dev` and `live` for everything else. */
export function resolveApiMode(value, { dev }) {
  if (value === undefined || value === "") return dev ? "mock" : "live";
  if (MODES.includes(value)) return value;
  throw new Error(
    `NEXT_PUBLIC_API_MODE must be "mock" or "live" (or unset: mock for next dev, live for next build); got ${JSON.stringify(value)}.`,
  );
}

/** The worker of the msw that @drop/api installs, so its integrity checksum matches the library. */
export function workerSource() {
  const require = createRequire(pathToFileURL(join(ROOT, "packages/api/package.json")));
  return require.resolve(`msw/${WORKER}`);
}

function files(dir, root = dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory()
      ? files(full, root)
      : [relative(root, full).split(sep).join("/")];
  });
}

/** Worker files and files with MSW or mock markers in a build output (the worker itself isn't a marker file). */
export function findMockCode(outDir) {
  const workers = [];
  const markers = [];
  for (const file of files(outDir)) {
    if (file.split("/").at(-1) === WORKER) {
      workers.push(file);
      continue;
    }
    if (!/\.(js|mjs|html|txt|json)$/.test(file)) continue;
    const text = readFileSync(join(outDir, file), "utf8");
    if (MOCK_MARKERS.some((marker) => text.includes(marker))) markers.push(file);
  }
  return { workers, markers };
}

/**
 * Files with the live client's dev tools in a build output, those with the validator, and the pages whose first load
 * carries the validator (it must stay a lazy chunk, even in a mock build).
 */
export function findLiveDevCode(outDir, markers = LIVE_DEV_MARKERS) {
  const found = [];
  const validator = [];
  const pages = [];
  for (const file of files(outDir)) {
    if (file.split("/").at(-1) === WORKER || !/\.(js|mjs|html|txt|json)$/.test(file)) continue;
    if (file.endsWith(".html")) pages.push(file);
    const text = readFileSync(join(outDir, file), "utf8");
    if (markers.some((marker) => text.includes(marker))) found.push(file);
    if (VALIDATOR_MARKERS.some((marker) => text.includes(marker))) validator.push(file);
  }
  const firstLoad = pages.flatMap((page) =>
    assetsOf(readFileSync(join(outDir, page), "utf8"), outDir)
      .map((asset) => relative(outDir, asset).split(sep).join("/"))
      .filter((asset) => validator.includes(asset))
      .map((asset) => ({ page, asset })),
  );
  return { files: found, validator, firstLoad };
}

/** The script and data files of a build output, with their text. */
function texts(out) {
  return files(out)
    .filter((file) => /\.(js|mjs|html|txt|json)$/.test(file) && file.split("/").at(-1) !== WORKER)
    .map((file) => ({ file, text: readFileSync(join(out, file), "utf8") }));
}

/**
 * Problems with a built app for the expected mode, for a checkout's ports; empty when it is right. `release` (the
 * predeploy step, F12e review SEC2): a live build that ships must not hold the local API base an unset
 * NEXT_PUBLIC_API_BASE_URL inlines, so it was built by `pnpm build:release`.
 */
export function checkApiMode(appDir, expected, ports = portsFor(), { release = false } = {}) {
  const out = join(appDir, "out");
  if (!existsSync(out)) return ["out/ is missing: build the app first."];
  const { workers, markers } = findMockCode(out);
  const live = findLiveDevCode(out, liveDevMarkers(ports));
  if (expected === "live") {
    // Any API base on this machine, not only the unset default's (F56; F12e SEC1-N1): a release talks to its https: API.
    const local = release
      ? texts(out).flatMap(({ file, text }) => {
          const found = LOOPBACK_API_BASE.exec(text);
          return found ? [{ file, base: found[0] }] : [];
        })
      : [];
    return [
      ...local.map(
        ({ file, base }) =>
          `out/${file}: the API base is ${base}, on this machine (NEXT_PUBLIC_API_BASE_URL unset or local): a release is built by \`pnpm build:release\` with its https: base.`,
      ),
      ...workers.map((file) => `out/${file}: the MSW worker must not ship in a live build.`),
      ...markers.map((file) => `out/${file}: MSW or mock code must not ship in a live build.`),
      ...live.files.map(
        (file) =>
          `out/${file}: the live client's dev tools (the contract validator, a fake live server's URL, mock tickets) must not ship in a live build.`,
      ),
    ];
  }
  const problems = live.firstLoad.map(
    ({ page, asset }) =>
      `out/${page} loads ${asset} on first load: the contract validator must stay a lazy chunk (import() in src/lib/live.tsx).`,
  );
  if (live.validator.length === 0) {
    problems.push(
      "no validator found: the mock build should load @drop/live/validate lazily (src/lib/live.tsx), or the markers no longer match ajv and the schema.",
    );
  }
  if (!workers.includes(WORKER))
    problems.push(`out/${WORKER} is missing: the mock worker can't start.`);
  if (markers.length === 0) {
    problems.push(
      "no MSW code found: the mock build didn't include the mocks, or the markers no longer match MSW.",
    );
  }
  const demo = files(out).some(
    (file) =>
      /\.(js|mjs)$/.test(file) && readFileSync(join(out, file), "utf8").includes(DEMO_MARKER),
  );
  if (!demo) {
    problems.push(
      `no demo panel found (${DEMO_MARKER}): the mock build should load src/lib/live-demo lazily (loadLiveDemo in src/lib/api.ts), or its marker no longer survives the build.`,
    );
  }
  // F20a: the mock's live tickets point at this checkout's fake live server, as one literal (the live check needs it).
  const own = fakeLiveAddress(ports);
  const main = fakeLiveAddress(MAIN_PORTS);
  const all = texts(out);
  if (!all.some(({ text }) => addressPattern(own).test(text))) {
    problems.push(
      `no ${own} found: the mock build's live tickets should point at this checkout's fake live server (NEXT_PUBLIC_FAKE_LIVE_PORT, packages/api/src/mocks/live-url.ts), as one string the minifier keeps.`,
    );
  }
  if (own !== main) {
    for (const { file } of all.filter(({ text }) => addressPattern(main).test(text))) {
      problems.push(
        `out/${file} points at ${main}, the main checkout's fake live server: this checkout's is ${own} (NEXT_PUBLIC_FAKE_LIVE_PORT).`,
      );
    }
  }
  return problems;
}

/** Before `next dev`: the worker in public/ in mock mode, none in live mode. */
export function syncDevWorker(appDir, mode) {
  const target = join(appDir, "public", WORKER);
  if (mode === "mock") {
    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(workerSource(), target);
  } else {
    rmSync(target, { force: true });
  }
}

/**
 * After `next build`, failing closed: a build with mock code passes only when the shell itself asked for mock
 * (`shellMode`; this runs in its own process, so an apps/miniapp/.env* file Next loaded can't fake it), and then
 * gets the worker. Otherwise every worker (e.g. one a dev session left in public/) is removed. Returns the mode.
 */
export function finishBuild(appDir, { shellMode }) {
  const out = join(appDir, "out");
  const { workers, markers } = findMockCode(out);
  if (markers.length > 0) {
    if (shellMode !== "mock") {
      throw new Error(
        `This build has mock code (${markers.join(", ")}) but the shell didn't ask for NEXT_PUBLIC_API_MODE=mock. ` +
          "A build that may ship must not contain the mocks: look for a mock import that isn't behind the mode, " +
          "or an apps/miniapp/.env* file setting it. For a mock build use `pnpm build:mock`.",
      );
    }
    copyFileSync(workerSource(), join(out, WORKER));
    return "mock";
  }
  const live = findLiveDevCode(out).files;
  if (live.length > 0 && shellMode !== "mock") {
    throw new Error(
      `This build has the live client's dev tools (${live.join(", ")}) but the shell didn't ask for NEXT_PUBLIC_API_MODE=mock. ` +
        "The validator loads only behind src/lib/live.tsx's dev-tools constant, and the fake live server's URL only in the mocks.",
    );
  }
  for (const file of workers) rmSync(join(out, file), { force: true });
  return "live";
}

function report(label, problems, okMessage) {
  if (problems.length === 0) {
    console.log(`api mode (${label}) OK: ${okMessage}`);
    return 0;
  }
  console.error(`api mode (${label}) FAILED:`);
  for (const problem of problems) console.error(`  ${problem}`);
  return 1;
}

const OK = {
  live: "no MSW code, no worker file and no live dev tools in out/.",
  mock: "out/ has the MSW worker, the mocks and the demo panel, and points at this checkout's fake live server; the contract validator is a lazy chunk.",
};

/** Clean build of the mini-app in a mode (live builds every app), then the static-export and api-mode checks. */
async function build(mode) {
  const appDir = join(ROOT, "apps/miniapp");
  // F12e: here, in the shell's own process and before turbo, so a cache hit can't skip it (turbo passes a task only the
  // variables it declares, and DROP_RELEASE isn't one).
  if (mode === "live") {
    const base = resolveApiBase(process.env.NEXT_PUBLIC_API_BASE_URL, {
      release: process.env.DROP_RELEASE === "1",
    });
    console.log(`api base: ${base}${process.env.DROP_RELEASE === "1" ? " (release build)" : ""}`);
  }
  rmSync(join(appDir, "out"), { recursive: true, force: true }); // a Turbo cache hit restores over what's there
  const args = ["run", "build", ...(mode === "mock" ? ["--filter=miniapp"] : [])];
  // The fake live port is in the env so it is in the build's cache key: turbo shares its cache between worktrees, and
  // a mock build restored from another checkout would point at that checkout's fake live server (F20a).
  const run = spawnSync(join(ROOT, "node_modules/.bin/turbo"), args, {
    cwd: ROOT,
    stdio: "inherit",
    env: {
      ...process.env,
      NEXT_PUBLIC_API_MODE: mode,
      NEXT_PUBLIC_FAKE_LIVE_PORT: String(portsFor().fakeLive),
    },
  });
  if (run.status !== 0) return run.status ?? 1;
  // Imported here, not at the top: the static-export guard imports next.config, which imports this file.
  const { checkOut } = await import("./check-static-export.mjs");
  const html = checkOut(appDir);
  if (html.length > 0) {
    for (const v of html) console.error(`  ${v.file}: [${v.rule}] ${v.message}`);
    return 1;
  }
  console.log(`static export (out) OK: apps/miniapp, ${mode} build.`);
  return report(mode, checkApiMode(appDir, mode), OK[mode]);
}

async function main([command, ...args]) {
  if (command === "dev") {
    const appDir = resolve(args[0] ?? ".");
    const mode = resolveApiMode(process.env.NEXT_PUBLIC_API_MODE, { dev: true });
    syncDevWorker(appDir, mode);
    console.log(`api mode: ${mode} (next dev)${mode === "mock" ? `, ${WORKER} in public/` : ""}`);
    return 0;
  }
  if (command === "finish-build") {
    const mode = finishBuild(resolve(args[0] ?? "."), {
      shellMode: process.env.NEXT_PUBLIC_API_MODE,
    });
    console.log(
      `api mode: ${mode} build${mode === "mock" ? `, ${WORKER} in out/` : ", no worker in out/"}`,
    );
    return 0;
  }
  if (command === "check") {
    const expected = args[args.indexOf("--expect") + 1];
    if (!MODES.includes(expected)) throw new Error("check needs --expect live|mock");
    // --release (the predeploy step): also the API base a release needs (review SEC2).
    const release = args.includes("--release");
    return report(
      expected,
      checkApiMode(resolve(args[0] ?? "apps/miniapp"), expected, portsFor(), { release }),
      release ? `${OK[expected]} No API base on this machine.` : OK[expected],
    );
  }
  if (command === "build") {
    if (!MODES.includes(args[0])) throw new Error("build needs live or mock");
    return build(args[0]);
  }
  throw new Error(`Unknown command ${JSON.stringify(command)}: dev, finish-build, check or build.`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  // No top-level await: Next require()s next.config.ts, which imports this module.
  main(process.argv.slice(2)).then(
    (code) => (process.exitCode = code),
    (error) => {
      console.error(`api mode FAILED: ${error instanceof Error ? error.message : String(error)}`);
      process.exitCode = 1;
    },
  );
}
