import { expect } from "@playwright/test";
import { dropCode } from "../packages/api/src/mocks/areas/drops/fixtures";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import { screenUse, test } from "./fixtures";
import { MESSAGES, presetLocale } from "./routes";

// F25 AC 5: a `?code=` link opens today's Detail (`useDropId()` resolves it through `GET /drops/by-code/{code}`), in
// any spelling; a code no drop has is "not available". The Detail's own states are detail.spec.ts's.
const tvCode = dropCode(FIXTURE_IDS.lgTv);

test.describe("a drop link by code", () => {
  test.use(screenUse("en"));
  for (const [how, code] of [
    ["as given", tvCode],
    ["lower case without dr-", tvCode.slice(3).toLowerCase()],
  ] as const) {
    test(`?code= ${how} opens the drop's Detail`, async ({ page }) => {
      await presetLocale(page, "en");
      const asked = page.waitForRequest((request) => request.url().includes("/drops/by-code/"));
      await page.goto(`/drop/?code=${encodeURIComponent(code)}`);
      expect(new URL((await asked).url()).pathname).toMatch(
        new RegExp(`/drops/by-code/${tvCode}$`),
      );
      await expect(page.getByRole("heading", { level: 1, name: 'LG 55" TV' })).toBeVisible();
    });
  }

  test("a code no drop has is not available", async ({ page }) => {
    await presetLocale(page, "en");
    await page.goto("/drop/?code=DR-ZZZZZ");
    await expect(page.getByRole("heading", { name: MESSAGES.en.detail.notFound })).toBeVisible();
  });
});
