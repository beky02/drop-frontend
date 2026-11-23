import { defineConfig, devices } from "@playwright/test";
import { STORYBOOK_DIR, STORYBOOK_URL } from "./e2e/stories";
import { LOCAL_LIVE_PORT } from "./packages/api/src/mocks/live-url";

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

// The built Storybook (`pnpm storybook:build`) for the story projects only (E2E_STORIES=1, F03).
const storybook = process.env.E2E_STORIES
  ? [
      {
        command: `node scripts/serve-static.mjs ${STORYBOOK_DIR} ${new URL(STORYBOOK_URL).port}`,
        url: `${STORYBOOK_URL}/iframe.html`,
        reuseExistingServer: !process.env.CI,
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
      testMatch:
        /(smoke|a11y|mocks|session|welcome|live-socket|live-room|live-demo|wait-room)\.spec\.ts/,
      use: { ...phone, baseURL: STATIC_URL },
    },
    { name: "screens", testMatch: /\/screens\.spec\.ts$/, use: { ...phone, baseURL: STATIC_URL } },
    // The live build, served before `pnpm verify` builds mock: boots with no mocks at all.
    { name: "live", testMatch: /live\.spec\.ts/, use: { ...phone, baseURL: STATIC_URL } },
    { name: "dev", testMatch: /dev\.spec\.ts/, use: { ...phone } },
    // The design system on the built Storybook (F03): axe, 48 px targets and Amharic text on every story; and
    // their screenshots for `pnpm screens`.
    {
      name: "stories",
      testMatch: /\/stories\.spec\.ts$/,
      use: { ...phone, baseURL: STORYBOOK_URL },
    },
    {
      name: "story-screens",
      testMatch: /\/story-screens\.spec\.ts$/,
      use: { ...phone, baseURL: STORYBOOK_URL },
    },
  ],
  webServer: [
    {
      command: `node scripts/serve-static.mjs apps/miniapp/out ${new URL(STATIC_URL).port}`,
      url: `${STATIC_URL}/`,
      reuseExistingServer: !process.env.CI,
    },
    // The fake live server the mock build's tickets point at (F05b); `pnpm dev` runs one too, which is reused.
    {
      command: "pnpm fake-live",
      url: `http://127.0.0.1:${LOCAL_LIVE_PORT}/health`,
      reuseExistingServer: !process.env.CI,
    },
    ...devServer,
    ...storybook,
  ],
});
