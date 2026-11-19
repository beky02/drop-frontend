import { expect, test } from "@playwright/test";
import { ROUTES, titleFor, urlFor } from "./routes";

test.describe("static export", () => {
  for (const route of ROUTES) {
    test(`${route.path} is a static HTML page that renders in Amharic`, async ({ page }) => {
      const response = await page.goto(urlFor(route));
      expect(response?.status()).toBe(200);
      await expect(page.locator("html")).toHaveAttribute("lang", "am");
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(titleFor(route, "am"));
      if (route.needsId) await expect(page.getByTestId("route-id")).toHaveText("demo-drop");
    });
  }

  test("an unknown path answers 404", async ({ page }) => {
    const response = await page.goto("/no-such-screen/");
    expect(response?.status()).toBe(404);
  });

  test("a cached English locale renders English and sets <html lang>", async ({ page }) => {
    await page.addInitScript(() => window.localStorage.setItem("drop.locale", "en"));
    await page.goto("/wallet/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Wallet");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
  });
});
