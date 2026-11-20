import { expect, test } from "@playwright/test";
import { MOCK_BASE_URL } from "../packages/api/src/constants";
import { ROUTES, titleFor, urlFor } from "./routes";

// The build that ships gets a browser run too: `pnpm verify` serves the live build to this project before it
// builds mock for the rest of the e2e. Every route boots with no console error, no service worker, no mock
// controls and no request to the mock API.
test.describe("live build", () => {
  for (const route of ROUTES) {
    test(`${route.path} boots without the mocks`, async ({ page }) => {
      const errors: string[] = [];
      const mockRequests: string[] = [];
      page.on("console", (message) => {
        if (message.type() === "error") errors.push(message.text());
      });
      page.on("pageerror", (error) => errors.push(error.message));
      page.context().on("request", (request) => {
        if (request.url().startsWith(new URL(MOCK_BASE_URL).origin))
          mockRequests.push(request.url());
      });

      await page.goto(urlFor(route));
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(titleFor(route, "am"));
      await page.waitForLoadState("networkidle");

      expect(await page.evaluate(() => "__dropMocks" in window)).toBe(false);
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
