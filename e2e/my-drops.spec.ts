import { checkScreen } from "./check-screen";
import { expect, screenUse, test } from "./fixtures";
import { MY_DROPS_STATES, reachMyDropsState } from "./my-drops";
import { LOCALES, MESSAGES } from "./routes";

// G2 My drops (F30b AC 1, 2): every state in en and am at 360×800, each ending in checkScreen(); and the tabs in a real
// browser: ←/→ move and wrap, Home and End, a roving tabindex, the selected tab in the URL (F20f's dropped check).
for (const locale of LOCALES) {
  test.describe(`My drops in ${locale}`, () => {
    test.use(screenUse(locale));
    for (const state of MY_DROPS_STATES) {
      test(`my-drops-${state}-${locale}`, async ({ page, request }, testInfo) => {
        await reachMyDropsState(page, locale, state, { request, testInfo });
        await checkScreen(page, testInfo, { name: `my-drops-${state}`, locale });
      });
    }
  });
}

test.describe("My drops' tabs", () => {
  test.use(screenUse("en"));
  test("move with ←/→ (wrapping), Home and End; one tab in the tab order; the tab in the URL", async ({
    page,
    request,
  }, testInfo) => {
    const copy = MESSAGES.en.myDrops;
    await reachMyDropsState(page, "en", "active", { request, testInfo });
    const active = page.getByRole("tab", { name: copy.tabActive });
    const finished = page.getByRole("tab", { name: copy.tabDone });
    await expect(active).toHaveAttribute("aria-selected", "true");
    await expect(active).toHaveAttribute("tabindex", "0");
    await expect(finished).toHaveAttribute("tabindex", "-1");
    await active.focus();
    const step = async (key: string, to: typeof active, tab: "active" | "finished") => {
      await page.keyboard.press(key);
      await expect(to).toBeFocused();
      await expect(to).toHaveAttribute("aria-selected", "true");
      await expect(page).toHaveURL(new RegExp(`tab=${tab}`));
    };
    await step("ArrowRight", finished, "finished");
    await step("ArrowRight", active, "active"); // wraps
    await step("ArrowLeft", finished, "finished"); // wraps back
    await step("Home", active, "active");
    await step("End", finished, "finished");
    // The panel follows the tab: the finished list's won card.
    await expect(page.getByText(copy.wonChip)).toBeVisible();
  });
});
