import { expect, test } from "@playwright/test";
import { MESSAGES, ROUTES, presetLocale, titleFor, urlFor, userFor } from "./routes";

test.describe("static export", () => {
  for (const route of ROUTES) {
    test(`${route.path} is a static HTML page that renders in Amharic`, async ({ page }) => {
      await page.addInitScript(
        (user) => window.sessionStorage.setItem("drop.mocks.user", JSON.stringify(user)),
        userFor(route),
      );
      const response = await page.goto(urlFor(route));
      expect(response?.status()).toBe(200);
      await expect(page.locator("html")).toHaveAttribute("lang", "am");
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(titleFor(route, "am"));
      // A placeholder shows the id it read; a built screen reads it itself (Detail: "demo-drop" isn't a drop).
      if (route.needsId && !("headingKey" in route)) {
        await expect(page.getByTestId("route-id")).toHaveText("demo-drop");
      }
    });

    // On 3G the JS takes seconds; the exported HTML must already show the screen, not a blank page.
    test(`${route.path} shows its heading in the HTML, before any JavaScript runs`, async ({
      request,
    }) => {
      const html = await (await request.get(urlFor(route))).text();
      expect(html).toMatch(new RegExp(`<h1[^>]*>${titleFor(route, "am")}</h1>`));
    });
  }

  test("an unknown path answers 404 with a translated page and a way back to Drops", async ({
    page,
  }) => {
    const response = await page.goto("/no-such-screen/");
    expect(response?.status()).toBe(404);
    await expect(page.locator("html")).toHaveAttribute("lang", "am");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(MESSAGES.am.notFound.title);
    expect(await page.locator("title").count()).toBe(1);

    await page.getByRole("link", { name: MESSAGES.am.placeholder.home }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(MESSAGES.am.placeholder.home);
  });

  test("a user whose locale is English gets English and <html lang>", async ({ page }) => {
    await presetLocale(page, "en");
    await page.goto("/wallet/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Wallet");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
  });
});
