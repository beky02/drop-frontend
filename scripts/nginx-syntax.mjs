#!/usr/bin/env node
// `nginx -t` on deploy/nginx/render.mjs's output (F12e, F39 S6), in nginx 1.27 under Docker, and the same conf served
// on this machine for the low-end budgets (F12e, `pnpm budgets`):
//
//   node scripts/nginx-syntax.mjs test [--out apps/miniapp/out] [--conf <a rendered conf>] [--require]
//   node scripts/nginx-syntax.mjs serve <port> [--out apps/miniapp/out]
//
// render.mjs is called through its CLI only (F42 owns deploy/nginx/**). It renders with the deployment's four DROP_…
// origins when all are set, else with the test origins below (and says so). The image is never pulled (`--pull
// never`): without Docker or without the image, `test` prints a SKIPPED line and exits 0, or 1 with --require (the
// predeploy step), and `serve` fails.
import { spawn, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const RENDER = join(ROOT, "deploy/nginx/render.mjs");
export const IMAGE = "nginx:1.27-alpine";
/** The template's `root`: where out/ is mounted. */
export const SERVED_ROOT = "/srv/drop/miniapp/out";
const CONF_IN_CONTAINER = "/etc/nginx/conf.d/default.conf";
const NAMES = ["DROP_API_ORIGIN", "DROP_WS_ORIGIN", "DROP_IMAGE_ORIGINS", "DROP_FRAME_ANCESTORS"];
/** For a syntax check with no deployment's values: valid origins that point nowhere. */
export const TEST_ORIGINS = {
  DROP_API_ORIGIN: "https://api.drop.test",
  DROP_WS_ORIGIN: "wss://live.drop.test",
  DROP_IMAGE_ORIGINS: "https://img.drop.test",
  DROP_FRAME_ANCESTORS: "'none'",
};

/** The deployment's four origins when all are set, else the test origins. */
export function originsFor(env) {
  const set = NAMES.every((name) => typeof env[name] === "string" && env[name].trim() !== "");
  if (!set) return { origins: TEST_ORIGINS, test: true };
  return { origins: Object.fromEntries(NAMES.map((name) => [name, env[name]])), test: false };
}

/** Whether Docker runs here and has the image (never pulled). `run` is spawnSync's shape, for the tests. */
export function dockerReady(run = (args) => spawnSync("docker", args, { encoding: "utf8" })) {
  const inspect = run(["image", "inspect", "--format", "{{.Id}}", IMAGE]);
  if (inspect.error || inspect.status === null)
    return { ok: false, reason: "docker isn't installed or isn't running here" };
  if (inspect.status !== 0) {
    // A stopped daemon isn't a missing image (review Q7).
    if (/No such image/i.test(inspect.stderr ?? ""))
      return { ok: false, reason: `no ${IMAGE} image here (\`docker pull ${IMAGE}\` first)` };
    return {
      ok: false,
      reason: `docker isn't running here (${(inspect.stderr ?? "").trim().split("\n")[0]})`,
    };
  }
  return { ok: true };
}

const mounts = ({ conf, out }) => [
  "-v",
  `${conf}:${CONF_IN_CONTAINER}:ro`,
  "-v",
  `${out}:${SERVED_ROOT}:ro`,
];

/** `nginx -t` in a throwaway container: nothing pulled, no network, both mounts read-only. */
export const testArgs = ({ conf, out }) => [
  "run",
  "--rm",
  "--pull",
  "never",
  "--network",
  "none",
  ...mounts({ conf, out }),
  IMAGE,
  "nginx",
  "-t",
];

/** nginx serving out/ with the conf, published on this machine only. */
export const serveArgs = ({ conf, out, port, name }) => [
  "run",
  "--rm",
  "--pull",
  "never",
  "--name",
  name,
  "-p",
  `127.0.0.1:${port}:80`,
  ...mounts({ conf, out }),
  IMAGE,
];

/** render.mjs's CLI into `dir`; returns the conf's path. Throws with render.mjs's own message. */
export function renderConf({ out, env, dir }) {
  const conf = join(dir, "miniapp.conf");
  const run = spawnSync(process.execPath, [RENDER, out, conf], { env, encoding: "utf8" });
  if (run.status !== 0) throw new Error((run.stderr || run.stdout || "render.mjs failed").trim());
  return conf;
}

/** `nginx -t` on a rendered conf: whether it passed, and nginx's own words. */
export function nginxTest({ conf, out }) {
  const run = spawnSync("docker", testArgs({ conf, out }), { encoding: "utf8" });
  return { ok: run.status === 0, output: `${run.stdout ?? ""}${run.stderr ?? ""}`.trim() };
}

const option = (args, name, fallback) =>
  args.includes(name) ? args[args.indexOf(name) + 1] : fallback;

function rendered(args, label) {
  const out = resolve(option(args, "--out", join(ROOT, "apps/miniapp/out")));
  const given = option(args, "--conf", undefined);
  if (given) return { out, conf: resolve(given), dir: null };
  const { origins, test } = originsFor(process.env);
  if (test && args.includes("--require")) {
    // The predeploy step checks the conf that will ship, never one rendered with made-up origins (review Q5).
    throw new Error(
      `${label}: the four DROP_… origins must be the deployment's (--require); they aren't all set.`,
    );
  }
  if (test)
    console.log(`${label}: the four DROP_… origins aren't all set: rendering with test origins.`);
  const dir = mkdtempSync(join(tmpdir(), "drop-nginx-"));
  try {
    return { out, conf: renderConf({ out, env: { ...process.env, ...origins }, dir }), dir };
  } catch (error) {
    rmSync(dir, { recursive: true, force: true }); // no temp dir left behind (review Q6)
    throw error;
  }
}

function main([command, ...args]) {
  if (command === "test") {
    // The render and its origins check first: they need no Docker, so they're proven on every machine (F12f, quality
    // N1: a skip before them left Q5 and Q6 unproven and `pnpm check` red without Docker).
    const { out, conf, dir } = rendered(args, "nginx -t");
    try {
      const ready = dockerReady();
      if (!ready.ok) {
        console.log(`nginx -t SKIPPED: ${ready.reason}.`);
        return args.includes("--require") ? 1 : 0;
      }
      const result = nginxTest({ conf, out });
      console.log(result.output);
      console.log(`nginx -t ${result.ok ? "OK" : "FAILED"} (${IMAGE}, ${conf})`);
      return result.ok ? 0 : 1;
    } finally {
      if (dir) rmSync(dir, { recursive: true, force: true });
    }
  }
  if (command === "serve") {
    const port = Number(args[0]);
    if (!Number.isInteger(port) || port <= 0) throw new Error("serve needs a port");
    const ready = dockerReady();
    if (!ready.ok) throw new Error(`can't serve through nginx: ${ready.reason}`);
    const { out, conf, dir } = rendered(args.slice(1), "nginx serve");
    const name = `drop-nginx-${port}-${process.pid}`;
    const child = spawn("docker", serveArgs({ conf, out, port, name }), { stdio: "inherit" });
    const stop = () => {
      spawnSync("docker", ["stop", "--time", "2", name], { stdio: "ignore" });
      if (dir) rmSync(dir, { recursive: true, force: true });
    };
    for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => (stop(), process.exit(0)));
    child.on("exit", (code) => {
      if (dir) rmSync(dir, { recursive: true, force: true });
      process.exit(code ?? 1);
    });
    console.log(`nginx serving ${out} on http://127.0.0.1:${port}/ (${IMAGE}, container ${name})`);
    return undefined;
  }
  throw new Error(`Unknown command ${JSON.stringify(command)}: test or serve.`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  try {
    const code = main(process.argv.slice(2));
    if (code !== undefined) process.exitCode = code;
  } catch (error) {
    console.error(`nginx-syntax FAILED: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  }
}
