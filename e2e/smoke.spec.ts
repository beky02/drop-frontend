import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import { codeOf } from "./codes";
import { expect, test } from "@playwright/test";
import {
  expectSignInSheet,
  isOldSignInPage,
  MESSAGES,
  presetLocale,
  redirectFor,
  ROUTES,
  titleFor,
  urlFor,
  userFor,
} from "./routes";

/** A drop id's shape (a placeholder fetches nothing, so no drop needs to exist). */

/** Text as React writes it into HTML: English copy has apostrophes and ampersands. */
const asHtml = (text: string) =>
  text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#x27;");

test.describe("static export", () => {
  for (const route of ROUTES) {
    test(`${route.path} is a static HTML page that renders in English`, async ({ page }) => {
      await presetLocale(page, "en", userFor(route));
      const response = await page.goto(urlFor(route));
      expect(response?.status()).toBe(200);
      await expect(page.locator("html")).toHaveAttribute("lang", "en");
      // Phase 1's `/config` (saferPlay off) sends `/me/limits` to Me (F34b): Me's heading, at Me's URL. An old sign-in
      // page opens the sign-in sheet over Home (F79).
      const redirect = redirectFor(route);
      const lands = redirect ? ROUTES.find((other) => `${other.path}/` === redirect)! : route;
      if (isOldSignInPage(route)) await expectSignInSheet(page, "en");
      else {
        if (redirect) await expect(page).toHaveURL(new RegExp(`${redirect}$`));
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(titleFor(lands, "en"));
      }
      // "demo-drop" isn't a drop id: a built screen shows "not available" itself, and a drop placeholder shows no id
      // (F21c: useDropId() refuses it; its `{ id }` path is use-drop-id.test.ts's). The route meta is still there.
      if (route.needsDrop && !("headingKey" in route)) {
        await expect(page.getByTestId("route-meta")).toBeVisible();
        await expect(page.getByTestId("route-id")).toHaveCount(0);
        // A drop id is read once the page's JS runs (the exported HTML's fallback shows none): proof the placeholder
        // hydrates and reads its URL through useDropId().
        await page.goto(`${route.path}?code=${codeOf(FIXTURE_IDS.lgTv)}`);
        await expect(page.getByTestId("route-id")).toHaveText(FIXTURE_IDS.lgTv);
      }
    });

    // On 3G the JS takes seconds; the exported HTML must already show the screen, not a blank page.
    test(`${route.path} shows its heading in the HTML, before any JavaScript runs`, async ({
      request,
    }) => {
      const html = await (await request.get(urlFor(route))).text();
      expect(html).toMatch(/<html lang="en"/);
      const headings = [...html.matchAll(/<h1[^>]*>(.*?)<\/h1>/g)].map((match) => match[1]);
      // A route `/config` may send elsewhere (F34b) exports its loading shape: it never claims the screen before
      // the flags say it draws.
      // An old sign-in page (F79) exports nothing of its own: it sends a guest on once its script runs.
      if (redirectFor(route) || isOldSignInPage(route))
        expect(headings).not.toContain(asHtml(titleFor(route, "en")));
      else expect(headings).toContain(asHtml(titleFor(route, "en")));
    });
  }

  test("an unknown path answers 404 with a translated page and a way back to Drops", async ({
    page,
  }) => {
    const response = await page.goto("/no-such-screen/");
    expect(response?.status()).toBe(404);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(MESSAGES.en.notFound.title);
    expect(await page.locator("title").count()).toBe(1);

    await page.getByRole("link", { name: MESSAGES.en.notFound.home }).click();
    // Home (V2, F26a): its visually hidden h1.
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(MESSAGES.en.common.navHome);
  });

  test("a user whose locale is Amharic gets Amharic and <html lang>", async ({ page }) => {
    await presetLocale(page, "am");
    await page.goto("/me/wallet/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("ዋሌት");
    await expect(page.locator("html")).toHaveAttribute("lang", "am");
  });
});
