import { execFileSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { MAIN_PORTS, portsFor } from "./ports.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const NAMES = ["static", "fakeLive", "miniappDev", "adminDev"];
const values = (ports) => NAMES.map((name) => ports[name]);

describe("portsFor (F20a AC1)", () => {
  it("the main checkout keeps 4173, 4175, 3000 and 3001", () => {
    expect(MAIN_PORTS).toEqual({ static: 4173, fakeLive: 4175, miniappDev: 3000, adminDev: 3001 });
    expect(portsFor("/Users/someone/Downloads/drop-frontend", {})).toEqual(MAIN_PORTS);
    expect(portsFor("/home/runner/work/drop-frontend/drop-frontend", {})).toEqual(MAIN_PORTS);
  });

  it("../drop-frontend-a and -b get different blocks, apart from the main checkout's ports", () => {
    // Fixed paths: whether two other paths collide is chance (1 in 1000 blocks), so a test of this checkout's own
    // siblings could fail on some machine for no code reason. DROP_PORT_BASE is the way out of a real collision.
    for (const main of [
      "/Users/someone/Downloads/drop-frontend",
      "/home/runner/work/drop-frontend",
    ]) {
      const a = portsFor(resolve(main, "../drop-frontend-a"), {});
      const b = portsFor(resolve(main, "../drop-frontend-b"), {});
      const taken = new Set([...values(MAIN_PORTS), ...values(a)]);
      for (const port of values(b)) expect(taken.has(port)).toBe(false);
      for (const port of values(MAIN_PORTS)) expect(values(a)).not.toContain(port);
    }
  });

  it("a block is four ports in a row, below the OS's ephemeral range, and the same every time", () => {
    const path =
      "/Users/someone/Downloads/drop-frontend/.claude/worktrees/f20b-token-aliases-6dc501";
    const ports = portsFor(path, {});
    expect(values(ports)).toEqual([0, 1, 2, 3].map((offset) => ports.static + offset));
    expect(ports.static % 10).toBe(0);
    expect(ports.static).toBeGreaterThanOrEqual(20000);
    expect(ports.adminDev).toBeLessThan(30000);
    expect(portsFor(path, {})).toEqual(ports);
  });

  it("DROP_PORT_BASE wins, also over the main checkout's ports", () => {
    expect(portsFor("/x/drop-frontend", { DROP_PORT_BASE: "5100" })).toEqual({
      static: 5100,
      fakeLive: 5101,
      miniappDev: 5102,
      adminDev: 5103,
    });
    expect(portsFor("/x/drop-frontend-a", { DROP_PORT_BASE: "5100" }).static).toBe(5100);
    expect(portsFor("/x/drop-frontend", { DROP_PORT_BASE: "" })).toEqual(MAIN_PORTS);
  });

  it("refuses a DROP_PORT_BASE that isn't a port block", () => {
    for (const bad of ["80", "65533", "5100.5", "abc", "-1"]) {
      expect(() => portsFor("/x/drop-frontend", { DROP_PORT_BASE: bad })).toThrow(/DROP_PORT_BASE/);
    }
  });

  it("prints this checkout's ports, or one of them (the package scripts read it)", () => {
    const run = (...args) =>
      execFileSync(process.execPath, [join(ROOT, "scripts/ports.mjs"), ...args], {
        encoding: "utf8",
        env: { ...process.env, DROP_PORT_BASE: "" },
      }).trim();
    expect(JSON.parse(run())).toEqual(portsFor(ROOT, {}));
    expect(run("miniappDev")).toBe(String(portsFor(ROOT, {}).miniappDev));
    // Plain digits also with FORCE_COLOR, which Playwright and turbo set: `next dev -p` refused a coloured number.
    const coloured = execFileSync(process.execPath, [join(ROOT, "scripts/ports.mjs"), "adminDev"], {
      encoding: "utf8",
      env: { ...process.env, DROP_PORT_BASE: "", FORCE_COLOR: "1" },
    });
    expect(coloured).toBe(`${portsFor(ROOT, {}).adminDev}\n`);
    expect(() =>
      execFileSync(process.execPath, [join(ROOT, "scripts/ports.mjs"), "nope"], { stdio: "pipe" }),
    ).toThrow();
  });
});
