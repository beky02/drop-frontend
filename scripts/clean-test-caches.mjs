#!/usr/bin/env node
// `pnpm clean:test-caches` (F69; the owner, 3 Dec 2026: "from our test run if there are caches. it always use disk
// space"). Two things grow without anyone pruning them: the turbo cache in the main checkout, which every worktree's
// builds write to, and a checkout's `test-results/`, which a killed Playwright run leaves full of hidden
// `.playwright-artifacts-*` folders. This prunes the cache to a cap (oldest first) and clears the test output.
//
//   pnpm clean:test-caches [--cap-gb 3] [--dry-run] [--no-wait] [--wait-min 30]
//     both, under final-verify.lock (waits while another holder has it), refusing while a build or test runs;
//   node scripts/clean-test-caches.mjs --artifacts      (verify's and smoke's first step)
//     this checkout's test-results/ and playwright-report/ only, no lock; skipped while a test runs here;
//   node scripts/clean-test-caches.mjs --after-verify   (a green verify's last step)
//     the cache only; never waits for the lock (the lane's own final verify holds it); skipped while any checkout
//     builds or tests. Neither of the last two ever fails the run it ends or starts.
//
// Safe by construction: only hash-named turbo entries and the two named folders are deleted, each checked to be inside
// its root first; a cache folder that resolves outside the repo isn't pruned; a symlink is removed, never followed; the
// repo is the one this script lives in, never the folder it was started from. When it can't tell what runs (no `ps`, no
// `git worktree list`), it acts as if a build runs.
import { spawnSync } from "node:child_process";
import {
  lstatSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, join, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

/** A turbo cache file: `<16-hex hash>.tar.zst`, `-meta.json` or `-manifest.json`. Nothing else is ever deleted there. */
const ENTRY_FILE = /^([0-9a-f]{16})(\.tar\.zst|-meta\.json|-manifest\.json)$/;
/** The checkout's test output: Playwright's `outputDir` (with its `.playwright-artifacts-*`) and its HTML report. */
const OUTPUT_DIRS = ["test-results", "playwright-report"];
const GB = 1024 ** 3;
const DEFAULT_CAP_GB = 3;
const DEFAULT_WAIT_MIN = 30;
const POLL_MS = 5_000;
/** `ps`, `lsof` and `git` get this long: the last step of a green verify must never hang (a stale mount, say). */
const TIMEOUT_MS = 10_000;
const USAGE =
  "usage: pnpm clean:test-caches [--cap-gb <n>] [--dry-run] [--no-wait] [--wait-min <n>]\n" +
  "       node scripts/clean-test-caches.mjs --artifacts | --after-verify [--dry-run] [--cap-gb <n>]";

/** Bytes as people read them: "1.2 GB", "340 MB", "512 kB", "45 B" (binary units, as `du -h`). */
export function formatBytes(bytes) {
  if (bytes >= GB) return `${(bytes / GB).toFixed(1)} GB`;
  if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} kB`;
  return `${bytes} B`;
}

/** The size of a file or folder, never following a symlink (a link counts as itself). */
export function sizeOf(path) {
  let stat;
  try {
    stat = lstatSync(path);
  } catch {
    return 0;
  }
  if (!stat.isDirectory()) return stat.size;
  return readdirSync(path).reduce((sum, name) => sum + sizeOf(join(path, name)), 0);
}

const exists = (path) => {
  try {
    lstatSync(path);
    return true;
  } catch {
    return false;
  }
};

/**
 * The cache's entries: each hash with its files, their bytes and the newest file's time. Other files aren't entries.
 * A file that disappears while it is read (turbo, or another prune) is skipped.
 */
export function cacheEntries(dir, { lstat = lstatSync } = {}) {
  const byHash = new Map();
  for (const name of readdirSync(dir)) {
    const match = ENTRY_FILE.exec(name);
    if (!match) continue;
    const file = join(dir, name);
    let stat;
    try {
      stat = lstat(file);
    } catch (error) {
      if (error.code === "ENOENT") continue;
      throw error;
    }
    const entry = byHash.get(match[1]) ?? { hash: match[1], files: [], bytes: 0, mtimeMs: 0 };
    entry.files.push(file);
    entry.bytes += stat.size;
    entry.mtimeMs = Math.max(entry.mtimeMs, stat.mtimeMs);
    byHash.set(match[1], entry);
  }
  return [...byHash.values()];
}

/** The entries to delete, oldest first, until the rest fit `capBytes` (turbo writes an entry once, so newest = latest). */
export function planPrune(entries, capBytes) {
  const oldestFirst = [...entries].sort((a, b) => a.mtimeMs - b.mtimeMs);
  let total = entries.reduce((sum, entry) => sum + entry.bytes, 0);
  const drop = [];
  for (const entry of oldestFirst) {
    if (total <= capBytes) break;
    drop.push(entry);
    total -= entry.bytes;
  }
  return drop;
}

/**
 * Whether `path` is inside `root` (never the root itself), by the real path of its parent: a parent that is a symlink
 * to elsewhere is elsewhere. The last part is taken as written, so a link inside the root is inside (and `rm` removes
 * the link, not its target).
 */
export function isInside(path, root) {
  try {
    const realRoot = realpathSync(root);
    const absolute = resolve(path);
    const real = join(realpathSync(dirname(absolute)), basename(absolute));
    return real !== realRoot && real.startsWith(realRoot + sep);
  } catch {
    return false;
  }
}

/** Whether the folder `dir` itself really lives inside `root` (its own symlinks followed): where its contents are. */
export function livesInside(dir, root) {
  try {
    const realRoot = realpathSync(root);
    const real = realpathSync(dir);
    return real !== realRoot && real.startsWith(realRoot + sep);
  } catch {
    return false;
  }
}

/** Removes `path` (a symlink as itself), only when it is inside `root`; returns the bytes it freed. */
export function removeInside(path, root) {
  if (!isInside(path, root)) throw new Error(`refused: ${path} is outside ${root}`);
  const bytes = sizeOf(path);
  rmSync(path, { recursive: true, force: true });
  return bytes;
}

/** turbo's words that never write the cache: `pnpm dev` (`turbo run dev fake-live`) and its daemon. */
const TURBO_IDLE = new Set(["run", "dev", "fake-live", "daemon"]);
const programIs = (token, ...ends) =>
  ends.some((end) => token === end || token.endsWith(`/${end}`));

/**
 * What kind of build or test a command line holds ("turbo", "next", "playwright"), or null (a dev server, anything
 * else). Read per shell step (`;`, `&&`, `|`), so another lane's `pnpm verify` shell counts while it runs: the safe
 * side. turbo counts unless all it does is `dev`/`fake-live` or its daemon (`turbo build`, `turbo -F x run build` count).
 */
export function kindOf(command) {
  for (const step of command.split(/;|&&|\|\|?/)) {
    const tokens = step.trim().split(/\s+/).filter(Boolean);
    const words = (from) => tokens.slice(from + 1).filter((token) => !token.startsWith("-"));
    const turbo = tokens.findIndex((token) => programIs(token, "turbo"));
    if (turbo !== -1) {
      const said = words(turbo);
      if (said.some((word) => !TURBO_IDLE.has(word))) return "turbo";
      continue;
    }
    const next = tokens.findIndex((token) => programIs(token, "next/dist/bin/next", "next"));
    if (next !== -1 && words(next)[0] === "build") return "next";
    if (tokens.some((token) => /playwright\S*\/lib\/worker\/workerProcessEntry\.js$/.test(token)))
      return "playwright";
    const playwright = tokens.findIndex(
      (token) => programIs(token, "playwright", "cli.js") && /playwright/.test(token),
    );
    if (playwright !== -1 && words(playwright)[0] === "test") return "playwright";
  }
  return null;
}

/** The checkout whose path is the longest one containing `cwd`, or null (another repo, or unknown). */
export function checkoutOf(cwd, worktrees) {
  if (!cwd) return null;
  const inside = worktrees.filter((tree) => cwd === tree || cwd.startsWith(tree + sep));
  return inside.sort((a, b) => b.length - a.length)[0] ?? null;
}

/**
 * The processes without this script and the chain that started it (pnpm's `sh -c "…playwright test…"` for verify and
 * smoke is its parent: it must not count as a test running here). Walked from `selfPid`, else from `parentPid`.
 */
export function withoutAncestors(processes, selfPid, parentPid) {
  const parentOf = new Map(processes.map((proc) => [proc.pid, proc.ppid]));
  const skip = new Set([selfPid]);
  let at = parentOf.has(selfPid) ? parentOf.get(selfPid) : parentPid;
  for (let hops = 0; at > 1 && !skip.has(at) && hops < 64; hops += 1) {
    skip.add(at);
    at = parentOf.get(at);
  }
  return processes.filter((proc) => !skip.has(proc.pid));
}

/**
 * The builds or tests running in `checkout` (or in any of the repo's checkouts when it is null), limited to `kinds`
 * when given. A process whose folder can't be read is counted: the safe side.
 */
export function busy(processes, worktrees, { checkout, kinds = null }) {
  return processes.filter((proc) => {
    const kind = kindOf(proc.command);
    if (!kind || (kinds && !kinds.includes(kind))) return false;
    if (proc.cwd === null || proc.cwd === undefined) return true;
    const owner = checkoutOf(proc.cwd, worktrees);
    return checkout === null ? owner !== null : owner === checkout;
  });
}

/** `ps -axo pid=,ppid=,command=` → rows. */
export function parsePs(text) {
  return text
    .split("\n")
    .map((line) => /^\s*(\d+)\s+(\d+)\s+(.*)$/.exec(line))
    .filter(Boolean)
    .map((match) => ({ pid: Number(match[1]), ppid: Number(match[2]), command: match[3] }));
}

/** `lsof -a -d cwd -Fpn -p …` → pid → working folder. */
export function parseLsof(text) {
  const cwds = new Map();
  let pid = null;
  for (const line of text.split("\n")) {
    if (line.startsWith("p")) pid = Number(line.slice(1));
    else if (line.startsWith("n") && pid !== null) cwds.set(pid, line.slice(1));
  }
  return cwds;
}

/**
 * Takes `final-verify.lock` (docs/v2/plan.md §2: `mkdir`, an `owner` file), waiting up to `waitMs` while another holder
 * has it. Returns a release function, or null when it gave up (the holder's `owner` line is logged). The release removes
 * the lock only while its `owner` line is still this run's; a lock it made but couldn't sign is removed at once.
 */
export async function takeLock(lockDir, { waitMs, sleep, log, owner, writeFile = writeFileSync }) {
  let waited = 0;
  for (;;) {
    try {
      mkdirSync(lockDir);
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
      const holder = readOwner(lockDir);
      if (waited >= waitMs) {
        log(`refused: final-verify.lock is held${holder ? ` (${holder})` : ""}; nothing deleted`);
        return null;
      }
      if (waited === 0) log(`waiting for final-verify.lock${holder ? ` (${holder})` : ""}…`);
      await sleep(POLL_MS);
      waited += POLL_MS;
      continue;
    }
    try {
      writeFile(join(lockDir, "owner"), `${owner}\n`);
    } catch (error) {
      rmSync(lockDir, { recursive: true, force: true });
      throw error;
    }
    let released = false;
    return () => {
      if (released) return;
      released = true;
      if (readOwner(lockDir) === owner) rmSync(lockDir, { recursive: true, force: true });
      else log("final-verify.lock changed hands while it ran: left as it is");
    };
  }
}

const readOwner = (lockDir) => {
  try {
    return readFileSync(join(lockDir, "owner"), "utf8").trim();
  } catch {
    return "";
  }
};

/** "playwright in lane-b (pid 72071)": what runs, and in which checkout. */
const named = (procs, worktrees) =>
  procs
    .map((proc) => {
      const where = checkoutOf(proc.cwd, worktrees);
      return `${kindOf(proc.command)}${where ? ` in ${basename(where)}` : ""} (pid ${proc.pid})`;
    })
    .join(", ");

/** What runs now: the processes (without this run's own chain) and the checkouts, or why it can't tell. */
function scan(d) {
  const procs = d.processes();
  if (!procs)
    return { why: "the running processes couldn't be listed (counted as a build running)" };
  const worktrees = d.worktrees();
  if (!worktrees?.length)
    return { why: "the repo's checkouts couldn't be listed (counted as a build running)" };
  return { procs: withoutAncestors(procs, d.selfPid, d.parentPid), worktrees };
}

/** Prunes the cache to `capBytes`; returns false when it refused (the reason logged). */
function pruneCache(d, { capBytes, dryRun, after }) {
  const now = scan(d);
  const running = now.why ? null : busy(now.procs, now.worktrees, { checkout: null });
  const why =
    now.why ??
    (running.length
      ? `running in a checkout of this repo: ${named(running, now.worktrees)}`
      : null);
  if (why) {
    // A dry run deletes nothing: it still lists, and says a real run would refuse now.
    if (dryRun && !after) d.log(`turbo cache: a real run would refuse now, ${why}`);
    else {
      d.log(after ? `turbo cache: skipped, ${why}` : `refused: turbo cache not pruned, ${why}`);
      return after;
    }
  }
  if (!exists(d.cacheDir)) {
    d.log("turbo cache: none");
    return true;
  }
  if (!livesInside(d.cacheDir, d.mainRoot)) {
    d.log(`refused: the turbo cache (${d.cacheDir}) resolves outside the repo; not pruned`);
    return after;
  }
  const entries = cacheEntries(d.cacheDir);
  const total = entries.reduce((sum, entry) => sum + entry.bytes, 0);
  const drop = planPrune(entries, capBytes);
  if (!drop.length) {
    d.log(
      `turbo cache: ${formatBytes(total)} in ${entries.length} entries, under the ${formatBytes(capBytes)} cap`,
    );
    return true;
  }
  const bytes = drop.reduce((sum, entry) => sum + entry.bytes, 0);
  if (dryRun) {
    d.log(
      `turbo cache: would free ${formatBytes(bytes)} (${drop.length} entries, oldest first), keeping ${formatBytes(total - bytes)}`,
    );
    for (const entry of drop)
      d.log(
        `  ${entry.hash}  ${formatBytes(entry.bytes)}  ${new Date(entry.mtimeMs).toISOString()}`,
      );
    return true;
  }
  let freed = 0;
  for (const entry of drop) for (const file of entry.files) freed += removeInside(file, d.cacheDir);
  d.log(
    `turbo cache: freed ${formatBytes(freed)} (${drop.length} entries, the oldest), ${formatBytes(total - freed)} kept`,
  );
  return true;
}

/** Clears this checkout's test output; returns false when it refused (the reason logged). */
function clearOutput(d, { dryRun, start }) {
  const now = scan(d);
  const testing = now.why
    ? null
    : busy(now.procs, now.worktrees, { checkout: d.checkout, kinds: ["playwright"] });
  const why =
    now.why ??
    (testing.length ? `a test runs in this checkout: ${named(testing, now.worktrees)}` : null);
  if (why) {
    if (dryRun && !start) d.log(`test output: a real run would refuse now, ${why}`);
    else {
      d.log(start ? `test output: skipped, ${why}` : `refused: test output not cleared, ${why}`);
      return start;
    }
  }
  for (const name of OUTPUT_DIRS) {
    const path = join(d.checkout, name);
    if (!exists(path)) continue;
    if (dryRun) d.log(`${name}/: would free ${formatBytes(sizeOf(path))}`);
    else d.log(`${name}/: freed ${formatBytes(removeInside(path, d.checkout))}`);
  }
  return true;
}

class UsageError extends Error {}

function parse(argv) {
  const known = new Set([
    "--artifacts",
    "--after-verify",
    "--dry-run",
    "--no-wait",
    "--cap-gb",
    "--wait-min",
  ]);
  const valued = new Set(["--cap-gb", "--wait-min"]);
  for (let at = 0; at < argv.length; at += 1) {
    if (!known.has(argv[at])) throw new UsageError(`unknown argument: ${argv[at]}`);
    if (valued.has(argv[at])) at += 1;
  }
  const flag = (name) => argv.includes(name);
  const value = (name, fallback) => {
    const at = argv.indexOf(name);
    if (at === -1) return fallback;
    const number = Number(argv[at + 1]);
    if (argv[at + 1] === undefined || !Number.isFinite(number) || number < 0)
      throw new UsageError(`${name} needs a number, got ${argv[at + 1] ?? "nothing"}`);
    return number;
  };
  if (flag("--artifacts") && flag("--after-verify"))
    throw new UsageError("--artifacts and --after-verify are separate steps");
  return {
    artifacts: flag("--artifacts"),
    after: flag("--after-verify"),
    dryRun: flag("--dry-run"),
    noWait: flag("--no-wait"),
    capBytes: value("--cap-gb", DEFAULT_CAP_GB) * GB,
    waitMs: value("--wait-min", DEFAULT_WAIT_MIN) * 60_000,
  };
}

const outputBytes = (d) =>
  OUTPUT_DIRS.reduce((sum, name) => sum + sizeOf(join(d.checkout, name)), 0);

/** Runs one mode; returns the exit code. `--artifacts` and `--after-verify` return 0 unless their own arguments are wrong. */
export async function main(argv, d) {
  let options;
  try {
    options = parse(argv);
  } catch (error) {
    if (!(error instanceof UsageError)) throw error;
    d.log(`${error.message}\n${USAGE}`);
    return 1;
  }
  const quiet = options.artifacts || options.after;
  try {
    if (options.artifacts) {
      clearOutput(d, { dryRun: options.dryRun, start: true });
      return 0;
    }
    if (options.after) {
      pruneCache(d, { capBytes: options.capBytes, dryRun: options.dryRun, after: true });
      return 0;
    }
    if (options.dryRun) {
      // Both halves run, whatever the first one says.
      const cachePruned = pruneCache(d, { ...options, after: false });
      const outputCleared = clearOutput(d, { dryRun: true, start: false });
      return cachePruned && outputCleared ? 0 : 1;
    }
    const release = await takeLock(d.lockDir, {
      waitMs: options.noWait ? 0 : options.waitMs,
      sleep: d.sleep,
      log: d.log,
      owner: `clean:test-caches ${d.branch} ${new Date().toISOString()}`,
    });
    if (!release) return 1;
    // Ctrl-C or a kill while it holds the lock: released first, or every lane's final verify would wait on it.
    const onSignal = (signal) => {
      release();
      process.exit(signal === "SIGINT" ? 130 : 143);
    };
    process.once("SIGINT", onSignal);
    process.once("SIGTERM", onSignal);
    try {
      const before = sizeOf(d.cacheDir) + outputBytes(d);
      // Both halves run, whatever the first one says.
      const cachePruned = pruneCache(d, { ...options, after: false });
      const outputCleared = clearOutput(d, { dryRun: false, start: false });
      d.log(
        `freed ${formatBytes(Math.max(0, before - sizeOf(d.cacheDir) - outputBytes(d)))} in all`,
      );
      return cachePruned && outputCleared ? 0 : 1;
    } finally {
      process.off("SIGINT", onSignal);
      process.off("SIGTERM", onSignal);
      release();
    }
  } catch (error) {
    d.log(`${quiet ? "warning" : "error"}: ${error.message}`);
    return quiet ? 0 : 1;
  }
}

/** `git` in `cwd`: its trimmed output, or "" when it fails or times out. */
function gitIn(cwd) {
  return (args) => {
    const run = spawnSync("git", args, { cwd, encoding: "utf8", timeout: TIMEOUT_MS });
    return run.status === 0 && !run.error ? (run.stdout ?? "").trim() : "";
  };
}

/**
 * This repo's paths, from the folder this script lives in (never the folder it was started from): its checkout, the
 * main checkout (where the shared cache is) and git's common dir (where the lock is). Throws when git can't say.
 */
export function repoPaths(scriptRoot, git) {
  const top = git(["rev-parse", "--show-toplevel"]);
  const common = git(["rev-parse", "--path-format=absolute", "--git-common-dir"]);
  if (!top || !common)
    throw new Error(`git couldn't read the repo at ${scriptRoot}; nothing deleted`);
  const checkout = realpathSync(top);
  if (checkout !== scriptRoot)
    throw new Error(`git says ${checkout}, the script is in ${scriptRoot}; nothing deleted`);
  const commonDir = realpathSync(common);
  const mainRoot = basename(commonDir) === ".git" ? dirname(commonDir) : checkout;
  return { checkout, mainRoot, commonDir };
}

/** The repo's checkouts (`git worktree list`), real paths; null when git can't list them. */
function listWorktrees(git) {
  const out = git(["worktree", "list", "--porcelain"]);
  if (!out) return null;
  return out
    .split("\n")
    .filter((line) => line.startsWith("worktree "))
    .map((line) => {
      const path = line.slice("worktree ".length);
      try {
        return realpathSync(path);
      } catch {
        return path;
      }
    });
}

/** Every process (`ps`), with the working folder (`lsof`) of the builds and tests; null when `ps` fails. */
function listProcesses() {
  const ps = spawnSync("ps", ["-axo", "pid=,ppid=,command="], {
    encoding: "utf8",
    timeout: TIMEOUT_MS,
    maxBuffer: 64 * 1024 ** 2,
  });
  if (ps.status !== 0 || ps.error) return null;
  const rows = parsePs(ps.stdout ?? "");
  const pids = rows.filter((row) => kindOf(row.command)).map((row) => row.pid);
  // lsof answers 1 when a pid has gone in between; what it printed still counts. A folder it can't read stays null.
  const cwds = pids.length
    ? parseLsof(
        spawnSync("lsof", ["-a", "-d", "cwd", "-Fpn", "-p", pids.join(",")], {
          encoding: "utf8",
          timeout: TIMEOUT_MS,
        }).stdout ?? "",
      )
    : new Map();
  return rows.map((row) => ({ ...row, cwd: cwds.get(row.pid) ?? null }));
}

function defaultDeps() {
  const scriptRoot = realpathSync(join(dirname(fileURLToPath(import.meta.url)), ".."));
  const git = gitIn(scriptRoot);
  const { checkout, mainRoot, commonDir } = repoPaths(scriptRoot, git);
  return {
    checkout,
    mainRoot,
    cacheDir: process.env.TURBO_CACHE_DIR
      ? resolve(process.env.TURBO_CACHE_DIR)
      : join(mainRoot, ".turbo/cache"),
    lockDir: join(commonDir, "final-verify.lock"),
    worktrees: () => listWorktrees(git),
    processes: listProcesses,
    selfPid: process.pid,
    parentPid: process.ppid,
    sleep: (ms) => new Promise((done) => setTimeout(done, ms)),
    log: (line) => console.log(`clean:test-caches  ${line}`),
    branch: git(["branch", "--show-current"]) || "(detached)",
  };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const argv = process.argv.slice(2);
  const quiet = argv.includes("--artifacts") || argv.includes("--after-verify");
  try {
    process.exitCode = await main(argv, defaultDeps());
  } catch (error) {
    console.log(`clean:test-caches  ${quiet ? "warning" : "error"}: ${error.message}`);
    process.exitCode = quiet ? 0 : 1;
  }
}
