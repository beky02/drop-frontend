import type { Page } from "@playwright/test";
import type {} from "../packages/api/src/mocks/browser";
import { SESSION_STORAGE_KEY } from "../apps/miniapp/src/lib/session-keys";
import {
  AUTH_STATES,
  CODE_STATES,
  LOGIN_STATES,
  NEW_NUMBER,
  SIGNUP_STATES,
  bridgeIs,
  reachAuthState,
  reachCodeState,
  reachLoginState,
  reachSignupState,
  inMinutes,
} from "./auth";
import { checkScreen } from "./check-screen";
import { expect, screenUse, test } from "./fixtures";
import { LOCALES, MESSAGES, presetLocale, type Locale } from "./routes";

/**
 * The legal line's two links: 48 × 48 px tap boxes that don't overlap around the "·" (F72, F70b D1), on the line's
 * first line, as the board has it: the sentence never wraps them to a second (F12i D1).
 */
async function legalLinksApart(page: Page, locale: Locale) {
  const copy = MESSAGES[locale].auth;
  const termsLink = page.getByRole("link", { name: copy.terms, exact: true });
  const terms = await termsLink.boundingBox();
  const privacy = await page.getByRole("link", { name: copy.privacy, exact: true }).boundingBox();
  const line = await termsLink.locator("xpath=ancestor::p[1]").boundingBox();
  expect(terms).not.toBeNull();
  expect(privacy).not.toBeNull();
  expect(line).not.toBeNull();
  for (const box of [terms!, privacy!]) {
    expect(box.height).toBeGreaterThanOrEqual(48);
    expect(box.width).toBeGreaterThanOrEqual(48);
  }
  expect(terms!.x + terms!.width).toBeLessThanOrEqual(privacy!.x + 0.5);
  // One line: the links' row is the paragraph's only row.
  expect(line!.height).toBeLessThanOrEqual(terms!.height + 1);
}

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
    // Plain Welcome: the next sign-in goes Home, never back to Me (F66a, QA1).
    await expect(page).toHaveURL(/\/welcome\/$/);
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
    // The session's own storage key, from the app's module (F12i: a renamed key can't pass this vacuously).
    expect(
      await page.evaluate((key) => window.sessionStorage.getItem(key), SESSION_STORAGE_KEY),
    ).toBeNull();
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
        // The legal line in full (F70b: only sign up's is links only).
        await expect(page.getByText(MESSAGES[locale].auth.legal)).toBeVisible();
        await legalLinksApart(page, locale);
      });
    }
  });
}

// A2, A3 and A4 in every state the plan lists, in en and am (F33). A2/A3 show the user's own number: checkScreen()
// allows it there, from the app's login state.
for (const locale of LOCALES) {
  test.describe(`the phone login in ${locale}`, () => {
    test.use(screenUse(locale));
    for (const state of LOGIN_STATES) {
      test(`login-${state}-${locale}`, async ({ page }, testInfo) => {
        await reachLoginState(page, locale, state);
        await checkScreen(page, testInfo, {
          name: `login-${state}`,
          locale,
          ownPhone: `+251${NEW_NUMBER}`,
        });
        await expect(page.getByText(MESSAGES[locale].auth.legal)).toBeVisible(); // in full (F70b)
        await legalLinksApart(page, locale);
      });
    }
    for (const state of CODE_STATES) {
      test(`code-${state}-${locale}`, async ({ page }, testInfo) => {
        await reachCodeState(page, locale, state);
        await checkScreen(page, testInfo, { name: `code-${state}`, locale });
      });
    }
    for (const state of SIGNUP_STATES) {
      test(`signup-${state}-${locale}`, async ({ page }, testInfo) => {
        await reachSignupState(page, locale, state);
        await checkScreen(page, testInfo, { name: `signup-${state}`, locale });
        // Under the 18+ checkbox, which already says what is accepted: the two links alone (F70b, the owner: "Links
        // only").
        const copy = MESSAGES[locale].auth;
        await expect(page.getByRole("link", { name: copy.terms, exact: true })).toBeVisible();
        await expect(page.getByRole("link", { name: copy.privacy, exact: true })).toBeVisible();
        await expect(page.getByText(copy.legal)).toHaveCount(0);
        await legalLinksApart(page, locale);
      });
    }
  });
}

test.describe("the phone login, end to end", () => {
  test("the sample user's number: A2, A3, signed in, and on to next", async ({ page }) => {
    await presetLocale(page, "en");
    await bridgeIs(page, "outside");
    await page.goto("/me/wallet/");
    await expect(page).toHaveURL(/\/welcome\/\?next=%2Fme%2Fwallet%2F$/);
    await page.getByRole("link", { name: MESSAGES.en.auth.phone }).click();
    await expect(page).toHaveURL(/\/login\/\?next=%2Fme%2Fwallet%2F$/);
    await page.getByRole("textbox", { name: MESSAGES.en.auth.phLabel }).fill("912345142");
    await page.getByRole("button", { name: MESSAGES.en.auth.send }).click();
    await expect(page).toHaveURL(/\/login\/code\/\?next=%2Fme%2Fwallet%2F$/);
    await page.getByRole("textbox").fill("123456");
    await expect(page).toHaveURL(/\/me\/wallet\/$/);
    expect(await page.evaluate(() => window.sessionStorage.getItem("drop.login"))).toBeNull();
  });

  test("a new number: A2, A3, A4, signed up and Home", async ({ page }) => {
    await presetLocale(page, "en");
    await bridgeIs(page, "outside");
    await page.goto("/login/");
    await page.getByRole("textbox", { name: MESSAGES.en.auth.phLabel }).fill(NEW_NUMBER);
    await page.getByRole("button", { name: MESSAGES.en.auth.send }).click();
    // A3 first: until it opens, the only textbox is A2's number (F12a: flaky under load, the code typed there).
    await expect(page).toHaveURL(/\/login\/code\//);
    await page.getByRole("textbox").fill("123456");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(MESSAGES.en.auth.pfTitle);
    await page.getByRole("textbox", { name: MESSAGES.en.auth.nickL }).fill("Abebe_7");
    await expect(page.getByText(MESSAGES.en.auth.nickFree).first()).toBeVisible();
    await page.getByText(MESSAGES.en.auth.ageText).click();
    await page.getByRole("button", { name: MESSAGES.en.auth.create }).click();
    await expect(page).toHaveURL(/:\d+\/$/);
  });
});

// F48 (drop-backend B16b, real SMS): a spent hourly SMS budget answers the code request's documented 503 with the rest
// of its window as Retry-After. A2 shows the wait with Send code off (that nothing is sent by itself is the unit tests').
for (const locale of LOCALES) {
  test.describe(`the SMS budget spent in ${locale} (F48)`, () => {
    test.use(screenUse(locale));
    test(`login-sms-wait-${locale}`, async ({ page }, testInfo) => {
      const copy = MESSAGES[locale].auth;
      await reachLoginState(page, locale, "valid");
      await page.waitForFunction(() => window.__dropMocks?.ready === true);
      await page.evaluate(() =>
        window.__dropMocks!.use("otpRequest:INTERNAL", { status: 503, retryAfterS: 2400 }),
      );
      await page.getByRole("button", { name: copy.send }).click();
      // 40 minutes (F48b: the owner's "use minutes"), never a clock.
      await expect(page.getByText(inMinutes(copy.phRateLimited, 40))).toBeVisible();
      await expect(page.getByRole("button", { name: copy.send })).toHaveAttribute(
        "aria-disabled",
        "true",
      );
      await checkScreen(page, testInfo, {
        name: "login-sms-wait",
        locale,
        ownPhone: `+251${NEW_NUMBER}`,
      });
    });
  });
}
