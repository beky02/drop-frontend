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

export default defineConfig({
  // drop-backend's dev CA for the smoke's workers only (F44, plan D2): named here and nowhere else, so a config that
  // imports this one's constants (the page budgets) trusts nothing.
  globalSetup: "./e2e/smoke-dev-ca.setup.ts",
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
