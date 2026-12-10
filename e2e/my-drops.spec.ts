import { checkScreen } from "./check-screen";
import { expect, screenUse, test } from "./fixtures";
import { expectMyDropsLinks, MY_DROPS_STATES, reachMyDropsState } from "./my-drops";
import { LOCALES, MESSAGES } from "./routes";

// G2 My drops (F30b AC 1, 2; F104 the owner's row 11): every state in en and am at 360×800, each ending in checkScreen();
// and the one scroll in a real browser (F104: no tabs, `?tab=finished` lands on Finished, the flat bar with Me current).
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

test.describe("My drops on one scroll (F104)", () => {
  test.use(screenUse("en"));
  test("no tabs; ?tab=finished (Home's and Me's links) lands on Finished; the flat bottom bar with Me current", async ({
    page,
    request,
  }, testInfo) => {
    const copy = MESSAGES.en;
    await reachMyDropsState(page, "en", "finished", { request, testInfo });
    await expect(page.getByRole("tab")).toHaveCount(0);
    await expect(
      page.getByRole("heading", { level: 2, name: copy.myDrops.doneH }),
    ).toBeInViewport();
    await expect(page.getByText(copy.myDrops.wonChip)).toBeVisible();
    // The phone row 11: the BottomNav under its own back bar, Me current (the shell's NAV_ONLY).
    const nav = page.getByRole("navigation", { name: copy.common.navLabel });
    await expect(nav).toBeVisible();
    await expect(nav.getByRole("link", { name: copy.common.navMe, exact: true })).toHaveAttribute(
      "aria-current",
      "page",
    );
    // The last card clears the bar (nothing hidden under it at the end of the scroll).
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const last = (await page.locator("[data-finished-card]").last().boundingBox())!;
    const bar = (await nav.boundingBox())!;
    expect(last.y + last.height).toBeLessThanOrEqual(bar.y);
  });

  for (const state of ["active", "finished"] as const) {
    test(`every card's link goes where Decided says, ${state}; Claim is the dark button (AC4, AC6)`, async ({
      page,
      request,
    }, testInfo) => {
      await reachMyDropsState(page, "en", state, { request, testInfo });
      await expectMyDropsLinks(page, "en", state, page.locator("[data-my-drops-phone]"));
    });
  }
});
