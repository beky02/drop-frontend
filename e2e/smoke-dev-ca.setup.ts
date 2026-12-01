// F44 (plan D2; review Q1/SEC1, SEC4, Q5): drop-backend's dev CA (B27c, `DEV_TLS=1 make dev`), trusted by the real-backend
// smoke's workers only. This is the smoke config's `globalSetup` and nothing else names it, so a config that imports the
// smoke config's constants (the page budgets) trusts nothing. It trusts only a CA whose critical name constraints permit
// this machine alone (localhost and loopback), as drop-backend's does.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

/**
 * drop-backend next to the main checkout, so a linked worktree finds the same one (scripts/sync-contracts.mjs's
 * `defaultSource`): git's common dir is the main checkout's `.git`; outside git, next to this checkout.
 */
function dropBackendDir(): string {
  const git = spawnSync("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], {
    cwd: ROOT,
    encoding: "utf8",
  });
  const common = git.status === 0 ? git.stdout.trim() : "";
  const main = basename(common) === ".git" ? dirname(common) : ROOT;
  return join(dirname(main), "drop-backend");
}

/** The dev CA's file: `SMOKE_DEV_CA`, else drop-backend's `tools/keys/dev_tls_ca.pem`. */
export function devCaPath(): string {
  return process.env.SMOKE_DEV_CA ?? join(dropBackendDir(), "tools/keys/dev_tls_ca.pem");
}

/** The name constraints a dev CA must have, as openssl prints them: localhost and loopback only. */
const LOOPBACK = new Set([
  "DNS:localhost",
  "IP:127.0.0.1/255.255.255.255",
  "IP:0:0:0:0:0:0:0:1/FFFF:FFFF:FFFF:FFFF:FFFF:FFFF:FFFF:FFFF",
]);

/** Why the CA at `ca` mustn't be trusted, or null: it exists and its critical name constraints permit loopback alone. */
export function untrustable(ca: string): string | null {
  if (!existsSync(ca)) {
    return `no dev CA at ${ca} (set SMOKE_DEV_CA to drop-backend's tools/keys/dev_tls_ca.pem)`;
  }
  // openssl reads the file's first certificate only, while NODE_EXTRA_CA_CERTS trusts every one in it (F12g SEC2).
  const certificates = readFileSync(ca, "utf8").match(/-----BEGIN CERTIFICATE-----/g)?.length ?? 0;
  if (certificates > 1) {
    return `the file at ${ca} holds ${certificates} certificates; the dev CA must be one certificate alone`;
  }
  const read = spawnSync("openssl", ["x509", "-in", ca, "-noout", "-ext", "nameConstraints"], {
    encoding: "utf8",
  });
  if (read.status !== 0) {
    return `openssl couldn't read the CA at ${ca}: ${(read.stderr || "").trim().split("\n")[0]}`;
  }
  const names = read.stdout
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => /^(?:DNS|IP|email|URI|DirName|othername):/i.test(line));
  const local =
    /Name Constraints: critical/.test(read.stdout) &&
    !/Excluded/.test(read.stdout) &&
    names.length > 0 &&
    names.every((name) => LOOPBACK.has(name));
  return local
    ? null
    : `the CA at ${ca} isn't limited to this machine (its critical name constraints must permit localhost and loopback only)`;
}

/**
 * The smoke's `globalSetup`: Node reads NODE_EXTRA_CA_CERTS only when a process starts, so it is set here, before the
 * runner starts the workers, never over a value someone set, and only for a CA limited to this machine (else the room's
 * steps skip, saying why).
 */
export default function trustDevCa() {
  const ca = devCaPath();
  if (process.env.NODE_EXTRA_CA_CERTS === undefined && untrustable(ca) === null) {
    process.env.NODE_EXTRA_CA_CERTS = ca;
  }
}
