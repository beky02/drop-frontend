import { defineConfig, devices } from "@playwright/test";
import { SMOKE_ORIGIN, SMOKE_PORT } from "./playwright.smoke.config";

// F12e's page budgets (`pnpm budgets:pages`): the live build, served by nginx 1.27 in Docker with deploy/nginx's
// rendered conf (scripts/nginx-syntax.mjs serve) on the smoke's port, which drop-backend's CORS allows (run with
// DROP_PORT_BASE=4173, as the smoke). The four origins are this machine's drop-backend. Out of `pnpm verify`.
const ORIGINS = {
  DROP_API_ORIGIN: "http://localhost:8000",
  DROP_WS_ORIGIN: "ws://localhost:8001",
  // The seed's product images (they don't resolve: a failed image, as without nginx).
  DROP_IMAGE_ORIGINS: "https://cdn.drop.example",
  DROP_FRAME_ANCESTORS: "'none'",
};

export default defineConfig({
  testDir: "e2e",
  testMatch: /pages\.lowend\.ts$/,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    ...devices["Pixel 5"],
    viewport: { width: 360, height: 800 },
    baseURL: SMOKE_ORIGIN,
    // No traces or videos: they would hold the session tokens.
    trace: "off",
  },
  webServer: {
    command: `node scripts/nginx-syntax.mjs serve ${SMOKE_PORT}`,
    url: `${SMOKE_ORIGIN}/`,
    reuseExistingServer: false,
    env: ORIGINS,
    // SIGTERM, so scripts/nginx-syntax.mjs stops its container (the default SIGKILL would leave it running).
    gracefulShutdown: { signal: "SIGTERM", timeout: 10_000 },
  },
});
