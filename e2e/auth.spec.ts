import type {} from "../packages/api/src/mocks/browser";
import { AUTH_STATES, bridgeIs, reachAuthState } from "./auth";
import { checkScreen } from "./check-screen";
import { expect, screenUse, test } from "./fixtures";
import { LOCALES, MESSAGES, presetLocale } from "./routes";

// F33a in a mock build (the static project serves one): A1 for someone signed out, the protected routes' way to it,
// and Log out.

test.describe("A1 and the protected routes", () => {
  test("signed out, a protected route goes to A1 with the way back; a public one opens", async ({
    page,
  }) => {
    await presetLocale(page, "en");
    await bridgeIs(page, "outside");
    await page.goto("/me/wallet/");
    await expect(page).toHaveURL(/\/welcome\/\?next=%2Fme%2Fwallet%2F$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(MESSAGES.en.auth.title);
    await page.goto("/drops/");
    await expect(page).toHaveURL(/\/drops\/$/);
  });

  test("Log out: POST /auth/logout, the stored session gone, then A1 signed out", async ({
    page,
  }) => {
    await presetLocale(page, "en");
    await page.goto("/me/");
    const logOut = page.getByRole("button", { name: MESSAGES.en.me.logout });
    await expect(logOut).toBeVisible();
    await logOut.click();
    await expect(page).toHaveURL(/\/welcome\//);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(MESSAGES.en.auth.title);
    await expect
      .poll(() =>
        page.evaluate(() =>
          window
            .__dropMocks!.log.filter((entry) => entry.op === "POST /auth/logout")
            .map((entry) => entry.status),
        ),
      )
      .toEqual([204]);
    // The session's one storage key (lib/session.ts SESSION_STORAGE_KEY).
    expect(await page.evaluate(() => window.sessionStorage.getItem("drop.session"))).toBeNull();
  });
});

// A1 in every state the plan lists, in en and am.
for (const locale of LOCALES) {
  test.describe(`A1 in ${locale}`, () => {
    test.use(screenUse(locale));
    for (const state of AUTH_STATES) {
      test(`auth-${state}-${locale}`, async ({ page }, testInfo) => {
        await reachAuthState(page, locale, state);
        await checkScreen(page, testInfo, { name: `auth-${state}`, locale });
      });
    }
  });
}
