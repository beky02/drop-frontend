// F69: `pnpm clean:test-caches` prunes the shared turbo cache to a cap (oldest first) and clears a checkout's test
// output, safely: under final-verify.lock, never while a build or test runs, never outside its roots.
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  symlinkSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  busy,
  cacheEntries,
  isInside,
  kindOf,
  main,
  planPrune,
  removeInside,
} from "./clean-test-caches.mjs";

const dirs = [];
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

/** A throwaway repo: a main checkout with its `.git`, a worktree under it, and a folder outside both. */
function world() {
  const base = realpathSync(mkdtempSync(join(tmpdir(), "clean-test-caches-")));
  dirs.push(base);
  const mainRoot = join(base, "repo");
  const worktree = join(mainRoot, ".claude/worktrees/lane-b");
  const outside = join(base, "outside");
  for (const dir of [join(mainRoot, ".git"), join(mainRoot, ".turbo/cache"), worktree, outside])
    mkdirSync(dir, { recursive: true });
  return { base, mainRoot, worktree, outside, cache: join(mainRoot, ".turbo/cache") };
}

const DAY = 86_400_000;
const MB = 1024 ** 2;
const T0 = Date.parse("2026-12-03T08:00:00Z");

/** One turbo cache entry: its tar, meta and manifest, `bytes` in the tar, written `daysAgo` before T0. */
function entry(cache, hash, bytes, daysAgo) {
  const files = [`${hash}.tar.zst`, `${hash}-meta.json`, `${hash}-manifest.json`];
  for (const name of files) {
    const file = join(cache, name);
    writeFileSync(file, name.endsWith(".zst") ? Buffer.alloc(bytes) : "{}");
    const at = new Date(T0 - daysAgo * DAY);
    utimesSync(file, at, at);
  }
  return files;
}

/** `main`'s system parts, fed by the test: no processes, the lock free, nothing waits. */
function deps(w, overrides = {}) {
  const lines = [];
  return {
    lines,
    deps: {
      checkout: w.worktree,
      mainRoot: w.mainRoot,
      cacheDir: w.cache,
      lockDir: join(w.mainRoot, ".git/final-verify.lock"),
      worktrees: () => [w.mainRoot, w.worktree],
      processes: () => [],
      sleep: async () => {},
      log: (line) => lines.push(line),
      branch: "task/F69-test",
      ...overrides,
    },
  };
}

const left = (dir) => readdirSync(dir).sort();

describe("the turbo cache prune (AC 1)", () => {
  it("reads entries by hash, their bytes and their newest file's time; other files aren't entries", () => {
    const w = world();
    entry(w.cache, "aaaaaaaaaaaaaaaa", 1000, 3);
    writeFileSync(join(w.cache, "README"), "not an entry");
    const [one, ...rest] = cacheEntries(w.cache);
    expect(rest).toEqual([]);
    expect(one.hash).toBe("aaaaaaaaaaaaaaaa");
    expect(one.files).toHaveLength(3);
    expect(one.bytes).toBe(1004);
    expect(one.mtimeMs).toBe(T0 - 3 * DAY);
  });

  it("prunes oldest first and stops once the rest fit the cap", () => {
    const at = (hash, mtimeMs) => ({ hash, files: [], bytes: 1000, mtimeMs });
    const entries = [at("b", 2), at("c", 3), at("a", 1)];
    expect(planPrune(entries, 5000).map((e) => e.hash)).toEqual([]);
    expect(planPrune(entries, 2000).map((e) => e.hash)).toEqual(["a"]);
    expect(planPrune(entries, 1500).map((e) => e.hash)).toEqual(["a", "b"]);
    expect(planPrune(entries, 0).map((e) => e.hash)).toEqual(["a", "b", "c"]);
  });

  it("a run deletes the oldest entries' files down to the cap, keeps the newest and anything that isn't an entry", async () => {
    const w = world();
    entry(w.cache, "aaaaaaaaaaaaaaaa", MB, 3);
    const newer = [
      ...entry(w.cache, "bbbbbbbbbbbbbbbb", MB, 2),
      ...entry(w.cache, "cccccccccccccccc", MB, 1),
    ];
    writeFileSync(join(w.cache, "README"), "not an entry");
    const { deps: d, lines } = deps(w);
    expect(await main(["--cap-gb", "0.002"], d)).toBe(0);
    expect(left(w.cache)).toEqual([...newer, "README"].sort());
    expect(lines.join("\n")).toMatch(/turbo cache: freed 1\.0 MB \(1 entr/);
    expect(existsSync(d.lockDir)).toBe(false); // released
  });

  it("--dry-run lists what it would free and deletes nothing", async () => {
    const w = world();
    const files = entry(w.cache, "aaaaaaaaaaaaaaaa", 2 * MB, 3);
    mkdirSync(join(w.worktree, "test-results/.playwright-artifacts-0"), { recursive: true });
    writeFileSync(
      join(w.worktree, "test-results/.playwright-artifacts-0/trace.zip"),
      Buffer.alloc(512 * 1024),
    );
    const { deps: d, lines } = deps(w);
    expect(await main(["--dry-run", "--cap-gb", "0"], d)).toBe(0);
    expect(left(w.cache)).toEqual(files.sort());
    expect(existsSync(join(w.worktree, "test-results/.playwright-artifacts-0/trace.zip"))).toBe(
      true,
    );
    const out = lines.join("\n");
    expect(out).toMatch(/would free 2\.0 MB/);
    expect(out).toMatch(/aaaaaaaaaaaaaaaa/);
    expect(out).toMatch(/test-results\/: would free 512 kB/);
  });
});

describe("a dry run while another checkout builds", () => {
  it("still lists what it would free, says a real run would refuse now, and deletes nothing", async () => {
    const w = world();
    const files = entry(w.cache, "aaaaaaaaaaaaaaaa", MB, 3);
    const { deps: d, lines } = deps(w, {
      processes: () => [{ pid: 5, command: "turbo run build", cwd: w.mainRoot }],
    });
    expect(await main(["--dry-run", "--cap-gb", "0"], d)).toBe(0);
    expect(left(w.cache)).toEqual(files.sort());
    const out = lines.join("\n");
    expect(out).toMatch(/a real run would refuse now, .*turbo in repo \(pid 5\)/);
    expect(out).toMatch(/would free 1\.0 MB/);
  });
});

describe("it refuses while the lock is held (AC 1)", () => {
  it("--no-wait: refuses at once and deletes nothing", async () => {
    const w = world();
    const files = entry(w.cache, "aaaaaaaaaaaaaaaa", 1000, 3);
    const { deps: d, lines } = deps(w);
    mkdirSync(d.lockDir);
    writeFileSync(join(d.lockDir, "owner"), "task/F12h final verify");
    expect(await main(["--no-wait", "--cap-gb", "0"], d)).not.toBe(0);
    expect(left(w.cache)).toEqual(files.sort());
    expect(lines.join("\n")).toMatch(/final-verify\.lock.*task\/F12h final verify/);
    expect(existsSync(d.lockDir)).toBe(true); // someone else's: never removed
  });

  it("waits while another holder has it, then takes it (its own owner line) and releases it", async () => {
    const w = world();
    entry(w.cache, "aaaaaaaaaaaaaaaa", 1000, 3);
    let owner = null;
    const { deps: d, lines } = deps(w, {
      sleep: async () => {
        rmSync(d.lockDir, { recursive: true, force: true }); // the other holder finishes
      },
      log: (line) => {
        lines.push(line);
        if (line.startsWith("turbo cache")) owner = readFileSync(join(d.lockDir, "owner"), "utf8");
      },
    });
    mkdirSync(d.lockDir);
    writeFileSync(join(d.lockDir, "owner"), "task/F12h final verify");
    expect(await main(["--cap-gb", "0"], d)).toBe(0);
    expect(left(w.cache)).toEqual([]);
    expect(owner).toMatch(/^clean:test-caches task\/F69-test \d{4}-\d\d-\d\dT/);
    expect(lines.join("\n")).toMatch(/waiting for final-verify\.lock.*task\/F12h final verify/);
    expect(existsSync(d.lockDir)).toBe(false);
  });

  it("gives up after --wait-min and deletes nothing", async () => {
    const w = world();
    const files = entry(w.cache, "aaaaaaaaaaaaaaaa", 1000, 3);
    let slept = 0;
    const { deps: d } = deps(w, {
      sleep: async (ms) => {
        slept += ms;
      },
    });
    mkdirSync(d.lockDir);
    expect(await main(["--wait-min", "1", "--cap-gb", "0"], d)).not.toBe(0);
    expect(slept).toBeGreaterThanOrEqual(60_000);
    expect(left(w.cache)).toEqual(files.sort());
  });

  it("after a green verify: never waits for the lock its own run holds, prunes, leaves the lock alone", async () => {
    const w = world();
    entry(w.cache, "aaaaaaaaaaaaaaaa", 1000, 3);
    const { deps: d } = deps(w, {
      sleep: async () => {
        throw new Error("waited");
      },
    });
    mkdirSync(d.lockDir);
    expect(await main(["--after-verify", "--cap-gb", "0"], d)).toBe(0);
    expect(left(w.cache)).toEqual([]);
    expect(existsSync(d.lockDir)).toBe(true);
  });
});

describe("it refuses while a build or test runs (AC 1)", () => {
  it("knows a build or a test from its command line, and not a dev server", () => {
    expect(
      kindOf("node /x/node_modules/.pnpm/turbo@2.11.12/node_modules/turbo/bin/turbo run build"),
    ).toBe("turbo");
    expect(kindOf("/x/@turbo/darwin-arm64/bin/turbo run typecheck lint test")).toBe("turbo");
    expect(kindOf("/x/@turbo/darwin-arm64/bin/turbo run dev fake-live")).toBeNull();
    expect(kindOf("sh -c trap '…' INT; turbo run dev fake-live")).toBeNull();
    expect(kindOf("node /x/node_modules/next/dist/bin/next build")).toBe("next");
    expect(kindOf("node /x/node_modules/next/dist/bin/next dev -p 3001")).toBeNull();
    expect(kindOf("node /x/node_modules/playwright/cli.js test --project=static")).toBe(
      "playwright",
    );
    expect(
      kindOf("node /x/playwright@1.65.1/node_modules/playwright/lib/worker/workerProcessEntry.js"),
    ).toBe("playwright");
    expect(
      kindOf("/Users/me/Library/Caches/ms-playwright/chromium/chrome-headless-shell --headless"),
    ).toBeNull();
    expect(kindOf("vim notes.md")).toBeNull();
  });

  it("a process belongs to the checkout with the longest path containing it; another repo's isn't counted", () => {
    const w = world();
    const worktrees = [w.mainRoot, w.worktree];
    const turboIn = (cwd) => ({ pid: 1, command: "turbo run build", cwd });
    expect(busy([turboIn(w.worktree)], worktrees, { checkout: w.mainRoot })).toEqual([]);
    expect(
      busy([turboIn(join(w.worktree, "apps/miniapp"))], worktrees, { checkout: w.worktree }),
    ).toHaveLength(1);
    expect(busy([turboIn(w.outside)], worktrees, { checkout: null })).toEqual([]);
    expect(busy([turboIn(w.worktree)], worktrees, { checkout: null })).toHaveLength(1);
    // A process whose folder can't be read is counted: the safe side.
    expect(busy([turboIn(null)], worktrees, { checkout: null })).toHaveLength(1);
  });

  it("the cache isn't pruned while another checkout builds (it's shared); nothing is deleted", async () => {
    const w = world();
    const files = entry(w.cache, "aaaaaaaaaaaaaaaa", 1000, 3);
    const { deps: d, lines } = deps(w, {
      processes: () => [
        {
          pid: 7,
          command: "node /x/next/dist/bin/next build",
          cwd: join(w.mainRoot, "apps/miniapp"),
        },
      ],
    });
    expect(await main(["--cap-gb", "0"], d)).not.toBe(0);
    expect(left(w.cache)).toEqual(files.sort());
    expect(lines.join("\n")).toMatch(
      /refused: turbo cache, .*next in repo \(pid 7\); nothing deleted/,
    );
    expect(existsSync(d.lockDir)).toBe(false);
  });

  it("after a green verify, another checkout's build skips the prune without failing the verify", async () => {
    const w = world();
    const files = entry(w.cache, "aaaaaaaaaaaaaaaa", 1000, 3);
    const { deps: d, lines } = deps(w, {
      processes: () => [{ pid: 8, command: "turbo run build", cwd: w.mainRoot }],
    });
    expect(await main(["--after-verify", "--cap-gb", "0"], d)).toBe(0);
    expect(left(w.cache)).toEqual(files.sort());
    expect(lines.join("\n")).toMatch(/skipped/);
  });

  it("test output: only a test in this checkout stops it; one in another checkout doesn't", async () => {
    const w = world();
    const results = join(w.worktree, "test-results");
    mkdirSync(join(results, ".playwright-artifacts-3"), { recursive: true });
    const test = (cwd) => [{ pid: 9, command: "node /x/playwright/cli.js test", cwd }];
    const here = deps(w, { processes: () => test(w.worktree) });
    expect(await main(["--artifacts"], here.deps)).toBe(0); // never fails a verify or smoke
    expect(existsSync(results)).toBe(true);
    expect(here.lines.join("\n")).toMatch(/skipped/);
    const there = deps(w, { processes: () => test(w.mainRoot) });
    expect(await main(["--artifacts"], there.deps)).toBe(0);
    expect(existsSync(results)).toBe(false);
  });
});

describe("it never touches a path outside the repo (AC 1)", () => {
  it("isInside: inside its root only, by the real path of the parent; the root itself isn't inside", () => {
    const w = world();
    expect(isInside(join(w.worktree, "test-results"), w.worktree)).toBe(true);
    expect(isInside(w.worktree, w.worktree)).toBe(false);
    expect(isInside(join(w.worktree, "../../../../outside/x"), w.worktree)).toBe(false);
    expect(isInside(join(w.outside, "x"), w.worktree)).toBe(false);
    symlinkSync(w.outside, join(w.worktree, "linked"));
    expect(isInside(join(w.worktree, "linked/x"), w.worktree)).toBe(false); // its parent is really outside
    expect(isInside(join(w.worktree, "linked"), w.worktree)).toBe(true); // the link itself is inside
  });

  it("removeInside refuses a path outside its root and leaves it", () => {
    const w = world();
    writeFileSync(join(w.outside, "keep"), "mine");
    expect(() => removeInside(join(w.outside, "keep"), w.worktree)).toThrow(/outside/);
    expect(() => removeInside(join(w.worktree, "../../../../outside/keep"), w.worktree)).toThrow(
      /outside/,
    );
    expect(existsSync(join(w.outside, "keep"))).toBe(true);
  });

  it("a test-results/ that is a link to elsewhere: the link goes, what it points to stays", async () => {
    const w = world();
    writeFileSync(join(w.outside, "keep"), "mine");
    symlinkSync(w.outside, join(w.worktree, "test-results"));
    const { deps: d } = deps(w);
    expect(await main(["--artifacts"], d)).toBe(0);
    expect(existsSync(join(w.worktree, "test-results"))).toBe(false);
    expect(existsSync(join(w.outside, "keep"))).toBe(true);
  });

  it("a cache folder that resolves outside the repo isn't pruned; a link in the cache goes, not its target", async () => {
    const w = world();
    rmSync(w.cache, { recursive: true });
    entry(w.outside, "aaaaaaaaaaaaaaaa", 1000, 3);
    symlinkSync(w.outside, w.cache);
    const { deps: d, lines } = deps(w);
    expect(await main(["--cap-gb", "0"], d)).not.toBe(0);
    expect(left(w.outside)).toHaveLength(3);
    expect(lines.join("\n")).toMatch(/outside the repo/);

    const v = world();
    writeFileSync(join(v.outside, "target.tar.zst"), Buffer.alloc(10));
    symlinkSync(join(v.outside, "target.tar.zst"), join(v.cache, "dddddddddddddddd.tar.zst"));
    const { deps: e } = deps(v);
    expect(await main(["--cap-gb", "0"], e)).toBe(0);
    expect(left(v.cache)).toEqual([]);
    expect(existsSync(join(v.outside, "target.tar.zst"))).toBe(true);
  });
});
