import { defineConfig, devices } from "@playwright/test";
import { fakeLiveCode } from "./e2e/fake-live-code";
import { portsFor } from "./scripts/ports.mjs";

// This checkout's ports (scripts/ports.mjs, F20a): the main checkout keeps 4173 / 4175 / 3000, a worktree gets its own
// block, so `reuseExistingServer` only ever finds this checkout's servers and two lanes can test at once.
const PORTS = portsFor();
const STATIC_URL = `http://127.0.0.1:${PORTS.static}`;

// Pixel 5 user agent and touch, at the 360 × 800 viewport the mini-app is built for (CLAUDE.md rule 10).
const phone = { ...devices["Pixel 5"], viewport: { width: 360, height: 800 } };

// `pnpm dev` only starts for the dev project (E2E_DEV=1). A running dev server — maybe yours — is
// reused and left running.
const devServer = process.env.E2E_DEV
  ? [
      {
        command: "pnpm dev",
        url: `http://localhost:${PORTS.miniappDev}/`,
        reuseExistingServer: true,
        timeout: 180_000,
        // Stop it like Ctrl-C so Turbo stops both `next dev` processes; a hard kill left them running.
        gracefulShutdown: { signal: "SIGINT" as const, timeout: 15_000 },
      },
    ]
  : [];

// Specs the static project doesn't run: each has its own project and build.
const LIVE_BUILD = /\/live-build\.spec\.ts$/;
const DEV = /\/dev\.spec\.ts$/;

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  // One retry; a test that passed only on retry is reported as flaky and listed as a gap by /task.
  retries: 1,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : [["list"]],
  use: { trace: "retain-on-failure" },
  projects: [
    // The static project serves the mock build (`pnpm verify` builds live first, then mock for e2e). Every
    // `e2e/*.spec.ts` runs here but the two below, so a task adds `e2e/<area>.spec.ts` without touching this file.
    // `pnpm screens [--grep …]` is this project after a mock build (screens.spec.ts writes e2e/screenshots/).
    {
      name: "static",
      testMatch: /\.spec\.ts$/,
      testIgnore: [LIVE_BUILD, DEV],
      use: { ...phone, baseURL: STATIC_URL },
    },
    // The live build, served before `pnpm verify` builds mock: boots with no mocks at all.
    { name: "live", testMatch: LIVE_BUILD, use: { ...phone, baseURL: STATIC_URL } },
    { name: "dev", testMatch: DEV, use: { ...phone } },
    // F12e: the room's low-end budgets on the mock build (`pnpm budgets:room`); never part of `pnpm verify`. No retry
    // (a number, not a pass), no trace.
    {
      name: "lowend",
      testMatch: /room\.lowend\.ts$/,
      retries: 0,
      use: { ...phone, baseURL: STATIC_URL, trace: "off" },
    },
  ],
  webServer: [
    {
      command: `node scripts/serve-static.mjs apps/miniapp/out ${PORTS.static}`,
      url: `${STATIC_URL}/`,
      reuseExistingServer: !process.env.CI,
    },
    // The fake live server the mock build's tickets point at (F05b); `pnpm dev` runs one too, which is reused. Both
    // listen on this checkout's port. Reused only if it runs this checkout's code (`/health/<code>`: a `pnpm dev` started
    // before a contract sync answers 409, or 404 if older than the check, and isn't reused; F31b, main's live-socket
    // regression).
    {
      command: "pnpm fake-live",
      url: `http://127.0.0.1:${PORTS.fakeLive}/health/${fakeLiveCode()}`,
      // A stale holder ends Playwright's own at once: the run fails fast, saying "restart pnpm dev".
      env: { FAKE_LIVE_STRICT: "1" },
      reuseExistingServer: !process.env.CI,
    },
    ...devServer,
  ],
});
