#!/usr/bin/env node
// The ports of this checkout (F20a): two lanes (git worktrees) build and test at once, so each gets its own static
// server, fake live server and dev servers, and Playwright's `reuseExistingServer` only ever finds its own. The folder
// named `drop-frontend` (the main checkout, CI's) keeps 4173 / 4175 / 3000 / 3001; any other gets a block of four from
// a hash of its absolute path. DROP_PORT_BASE=<n> gives n…n+3 instead (it wins over both). playwright.config.ts,
// `pnpm dev` (both apps and the fake live server), `pnpm fake-live`, serve-static.mjs and the mock build use it.
//
//   node scripts/ports.mjs              this checkout's ports as JSON
//   node scripts/ports.mjs <name>       one of them: static, fakeLive, miniappDev or adminDev
import { createHash } from "node:crypto";
import { basename, dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/** The main checkout's ports: the ones every doc and habit names. */
export const MAIN_PORTS = Object.freeze({
  static: 4173,
  fakeLive: 4175,
  miniappDev: 3000,
  adminDev: 3001,
});
const OFFSETS = { static: 0, fakeLive: 1, miniappDev: 2, adminDev: 3 };
/** Hashed blocks: 20000–29999 in steps of 10, under every OS's ephemeral range (Linux 32768+, macOS 49152+). */
const FIRST_BLOCK = 20000;
const BLOCKS = 1000;
const BLOCK_SIZE = 10;

const block = (base) =>
  Object.freeze(Object.fromEntries(Object.entries(OFFSETS).map(([name, at]) => [name, base + at])));

/**
 * `{ static, fakeLive, miniappDev, adminDev }` for the checkout at `root` (default: this one). Pure apart from the
 * hash: the same path always gives the same ports.
 */
export function portsFor(root = ROOT, env = process.env) {
  const override = env.DROP_PORT_BASE;
  if (override !== undefined && override !== "") {
    const base = Number(override);
    if (!Number.isInteger(base) || base < 1024 || base > 65535 - 3) {
      throw new Error(
        `DROP_PORT_BASE must be a whole number from 1024 to 65532 (it takes 4 ports); got ${JSON.stringify(override)}.`,
      );
    }
    return block(base);
  }
  const path = resolve(root);
  if (basename(path) === "drop-frontend") return MAIN_PORTS;
  const hash = createHash("sha256").update(path).digest().readUInt32BE(0);
  return block(FIRST_BLOCK + (hash % BLOCKS) * BLOCK_SIZE);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const ports = portsFor();
  const name = process.argv[2];
  // Plain text, never console.log(number): with FORCE_COLOR (Playwright, turbo) that prints a coloured number, and
  // `next dev -p $(…)` refuses it.
  if (name === undefined) process.stdout.write(`${JSON.stringify(ports)}\n`);
  else if (Object.hasOwn(ports, name)) process.stdout.write(`${ports[name]}\n`);
  else {
    console.error(`ports: unknown name ${JSON.stringify(name)}: ${Object.keys(ports).join(", ")}.`);
    process.exitCode = 1;
  }
}
