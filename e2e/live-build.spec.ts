import { expect, test } from "@playwright/test";
import { MOCK_BASE_URL } from "../packages/api/src/constants";
import { defaultConfig } from "../packages/api/src/mocks/areas/config/fixtures";
import { ROUTES, isProtectedPath, titleFor, urlFor } from "./routes";

// The build that ships gets a browser run too: `pnpm verify` serves the live build to this project before it
// builds mock for the rest of the e2e. Every route boots with no console error, no service worker, no mock
// controls, no mock bridge, no session and no request to the mock API or to /auth and /me.
const welcome = ROUTES.find((route) => route.path === "/welcome")!;
const login = ROUTES.find((route) => route.path === "/login")!;

test.describe("live build", () => {
  for (const route of ROUTES) {
    test(`${route.path} boots without the mocks`, async ({ page }) => {
      const errors: string[] = [];
      const mockRequests: string[] = [];
      const apiRequests: string[] = [];
      page.on("console", (message) => {
        if (message.type() === "error") errors.push(message.text());
      });
      page.on("pageerror", (error) => errors.push(error.message));
      page.context().on("request", (request) => {
        if (request.url().startsWith(new URL(MOCK_BASE_URL).origin))
          mockRequests.push(request.url());
        // The live build's API (NEXT_PUBLIC_API_BASE_URL, default localhost:8000): no session, no /auth or /me.
        if (/\/v1\/(auth|me)\b/.test(request.url())) apiRequests.push(request.url());
      });

      // No drop-backend runs here. Home reads the public lists outside telebirr (F04a), so answer GET /drops as an
      // empty backend would; any other API request still fails to connect and fails the console check below.
      await page.route(/\/v1\/drops\?/, (api) =>
        api.request().method() === "GET"
          ? api.fulfill({
              json: { items: [], nextCursor: null },
              headers: { "Access-Control-Allow-Origin": "*" },
            })
          : api.fallback(),
      );
      // Home's Recent winners reads the public `GET /winners` since 0.13.10 served it (B23a; the live gate no longer
      // holds it back): answered as an empty backend would.
      await page.route(/\/v1\/winners(\?|$)/, (api) =>
        api.fulfill({
          json: { items: [], nextCursor: null },
          headers: { "Access-Control-Allow-Origin": "*" },
        }),
      );
      // ConfigGate reads the public `/config` at boot (F25): answered as a phase-1 backend would.
      await page.route(/\/v1\/config$/, (api) =>
        api.fulfill({ json: defaultConfig(), headers: { "Access-Control-Allow-Origin": "*" } }),
      );
      await page.goto(urlFor(route));
      // A live build starts signed out (phase 1, F33): a protected route sends the visitor to A1 with the way back;
      // A3 and A4 without their login state land on A2; A1 and every public route draw themselves.
      const protectedRoute = isProtectedPath(route.path);
      const lands = protectedRoute
        ? welcome
        : route.path === "/login/code" || route.path === "/signup"
          ? login
          : route;
      if (protectedRoute) await expect(page).toHaveURL(/\/welcome\/\?next=/);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(titleFor(lands, "en"));
      // (Phase 1's `/me/limits` → Me redirect, F34b, sits behind the gate: a signed-out visitor meets A1 first.)
      await page.waitForLoadState("networkidle");

      expect(await page.evaluate(() => "__dropMocks" in window)).toBe(false);
      // Outside telebirr (no bridge) a live build signs nobody in, and never falls back to the mock (F02b).
      expect(await page.evaluate(() => "__dropTelebirr" in window)).toBe(false);
      expect(await page.evaluate(() => window.sessionStorage.getItem("drop.session"))).toBeNull();
      expect(apiRequests).toEqual([]);
      const registrations = await page.evaluate(
        async () => (await navigator.serviceWorker.getRegistrations()).length,
      );
      expect(registrations).toBe(0);
      expect((await page.request.get("/mockServiceWorker.js")).status()).toBe(404);
      expect(mockRequests).toEqual([]);
      expect(errors).toEqual([]);
    });
  }
});
