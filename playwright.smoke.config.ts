import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { defineConfig, devices } from "@playwright/test";
import { portsFor } from "./scripts/ports.mjs";

// The real-backend smoke (F25, `pnpm smoke`): the mini-app's live build against drop-backend running locally
// (`make dev` in ../drop-backend). Out of `pnpm verify` (it needs the backend); the spec isn't a `.spec.ts`, so the
// default config's projects never pick it up. README § "Real-backend smoke" says how to run it.
//
// The live build is served on this checkout's static port + 8 (free in its block of ten, scripts/ports.mjs), so it
// never meets the mock build's server. drop-backend must allow that origin (CORS_ORIGINS): the spec says which.
export const SMOKE_PORT = portsFor().static + 8;
export const SMOKE_ORIGIN = `http://127.0.0.1:${SMOKE_PORT}`;

/** drop-backend next to the main checkout, so a linked worktree finds the same one (as scripts/sync-contracts.mjs). */
function dropBackendDir(): string {
  const git = spawnSync("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], {
    encoding: "utf8",
  });
  const main = git.status === 0 ? dirname(git.stdout.trim()) : resolve(".");
  return join(dirname(main), "drop-backend");
}

/**
 * drop-backend's dev CA (B27c: `DEV_TLS=1 make dev` signs its live gateway's certificate with it). F44 trusts it here
 * only (plan D2; e2e/dev-ca-scope.test.ts): for the smoke's own requests, and the spec gives the room one browser
 * context that takes the gateway's certificate. `SMOKE_DEV_CA` points elsewhere.
 */
export const SMOKE_DEV_CA =
  process.env.SMOKE_DEV_CA ?? join(dropBackendDir(), "tools/keys/dev_tls_ca.pem");
// Node reads NODE_EXTRA_CA_CERTS only when a process starts: set here, before the runner starts the workers that run the
// smoke, never over a value someone set, and only when the file is there (else the room's steps skip, saying why).
if (process.env.NODE_EXTRA_CA_CERTS === undefined && existsSync(SMOKE_DEV_CA)) {
  process.env.NODE_EXTRA_CA_CERTS = SMOKE_DEV_CA;
}

export default defineConfig({
  testDir: "e2e",
  testMatch: /\.smoke\.ts$/,
  // One backend, one account per run: the steps run in order.
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  timeout: 60_000,
  use: {
    ...devices["Pixel 5"],
    viewport: { width: 360, height: 800 },
    baseURL: SMOKE_ORIGIN,
    // No traces: a failed run's trace would hold the session tokens, the OTP code and the test number.
    trace: "off",
  },
  webServer: {
    command: `node scripts/serve-static.mjs apps/miniapp/out ${SMOKE_PORT}`,
    url: `${SMOKE_ORIGIN}/`,
    reuseExistingServer: false,
  },
});
