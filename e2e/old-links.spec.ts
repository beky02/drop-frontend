// F41 AC 1: links are by code only, but links already shared with `?id=` still land on the drop: the page reads the drop
// by its id, then replaces the URL with the same page by its `?code=` (other params kept); no such drop is not found.
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import { expect, test } from "@playwright/test";
import { codeOf } from "./codes";
import { MESSAGES, presetLocale } from "./routes";

test.describe("an old shared ?id= link (F41)", () => {
  test("lands on the drop, its URL replaced by the ?code= one", async ({ page }) => {
    await presetLocale(page, "en");
    await page.goto(`/drop/?id=${FIXTURE_IDS.lgTv}&sheet=prices`);
    await expect(page).toHaveURL(
      new RegExp(`/drop/\\?code=${codeOf(FIXTURE_IDS.lgTv)}&sheet=prices$`),
    );
    await expect(page.getByRole("heading", { level: 1 })).toHaveText('LG 55" TV');
  });

  test("to no drop: the not-found page, the URL left as it was", async ({ page }) => {
    await presetLocale(page, "en");
    await page.goto("/drop/?id=00000000-0000-4000-8000-000000000000");
    await expect(page.getByText(MESSAGES.en.detail.notFound)).toBeVisible();
    await expect(page).toHaveURL(/\?id=00000000-0000-4000-8000-000000000000$/);
  });
});
