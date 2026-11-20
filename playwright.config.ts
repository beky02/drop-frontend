import { defineConfig, devices } from "@playwright/test";

const STATIC_URL = "http://127.0.0.1:4173";

// Pixel 5 user agent and touch, at the 360 × 800 viewport the mini-app is built for (CLAUDE.md rule 10).
const phone = { ...devices["Pixel 5"], viewport: { width: 360, height: 800 } };

// `pnpm dev` only starts for the dev project (E2E_DEV=1). A running dev server — maybe yours — is
// reused and left running.
const devServer = process.env.E2E_DEV
  ? [
      {
        command: "pnpm dev",
        url: "http://localhost:3000/",
        reuseExistingServer: true,
        timeout: 180_000,
        // Stop it like Ctrl-C so Turbo stops both `next dev` processes; a hard kill left them running.
        gracefulShutdown: { signal: "SIGINT" as const, timeout: 15_000 },
      },
    ]
  : [];

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  // One retry; a test that passed only on retry is reported as flaky and listed as a gap by /task.
  retries: 1,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : [["list"]],
  use: { trace: "retain-on-failure" },
  projects: [
    // The static project serves the mock build (`pnpm verify` builds live first, then mock for e2e).
    {
      name: "static",
      testMatch: /(smoke|a11y|mocks|session)\.spec\.ts/,
      use: { ...phone, baseURL: STATIC_URL },
    },
    { name: "screens", testMatch: /screens\.spec\.ts/, use: { ...phone, baseURL: STATIC_URL } },
    // The live build, served before `pnpm verify` builds mock: boots with no mocks at all.
    { name: "live", testMatch: /live\.spec\.ts/, use: { ...phone, baseURL: STATIC_URL } },
    { name: "dev", testMatch: /dev\.spec\.ts/, use: { ...phone } },
  ],
  webServer: [
    {
      command: `node scripts/serve-static.mjs apps/miniapp/out ${new URL(STATIC_URL).port}`,
      url: `${STATIC_URL}/`,
      reuseExistingServer: !process.env.CI,
    },
    ...devServer,
  ],
});
