import type { Page } from "@playwright/test";
import type {} from "../packages/api/src/mocks/browser";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import { SESSION_STORAGE_KEY } from "../apps/miniapp/src/lib/session-keys";
import {
  NEW_NUMBER,
  OWN_NUMBER,
  RIGHT_CODE,
  SHEET_ON_HOME,
  SIGN_IN_STATES,
  bridgeIs,
  codeField,
  inMinutes,
  openSheet,
  phoneField,
  reachSignInState,
  sendCode,
  sheet,
} from "./auth";
import { checkScreen } from "./check-screen";
import { codeOf } from "./codes";
import { expect, screenUse, test } from "./fixtures";
import { LOCALES, MESSAGES, presetLocale } from "./routes";

const copy = MESSAGES.en;
const signIn = copy.auth.signIn;
const LG = () => codeOf(FIXTURE_IDS.lgTv);

/** Each join's Idempotency-Key, as the app sent it. */
function joinKeys(page: Page) {
  const keys: (string | undefined)[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST" && /\/drops\/[^/]+\/registrations$/.test(request.url()))
      keys.push(request.headers()["idempotency-key"]);
  });
  return keys;
}

// F79 AC 1: every state of the sheet in en and am, at 360 × 800, checked by checkScreen(). The start step shows the
// user's own number in its field while they type it (rule 9): checkScreen() allows it there.
for (const locale of LOCALES) {
  test.describe(`the sign-in sheet in ${locale}`, () => {
    test.use(screenUse(locale));
    for (const state of SIGN_IN_STATES) {
      test(`signin-${state}-${locale}`, async ({ page }, testInfo) => {
        await reachSignInState(page, locale, state);
        await checkScreen(page, testInfo, {
          name: `signin-${state}`,
          locale,
          ownPhone: `+251${NEW_NUMBER}`,
        });
      });
    }
  });
}

// F79 AC 2: the journeys.
test.describe("the sign-in sheet, end to end", () => {
  test("a guest's Join: the sheet over the drop, the code, then that drop's join sheet; one key for the join", async ({
    page,
  }) => {
    const keys = joinKeys(page);
    await presetLocale(page, "en");
    await bridgeIs(page, "outside");
    // Today's guest Join (a card's Join opens the Detail; F77 links the sheet itself): Log in or sign up on the Detail.
    await page.goto(`/drop/?code=${LG()}&sheet=join`);
    await page.getByRole("button", { name: copy.dropDetail.signIn }).click();
    const joining = sheet(page, signIn.joinTitle);
    await expect(joining).toBeVisible();
    await expect(joining.getByText(/^LG 55" TV · .+ · ETB 10$/)).toBeVisible();
    await expect(page).toHaveURL(/\/drop\/\?.*sheet=signin.*reason=join/);
    await sendCode(page, "en", OWN_NUMBER);
    // The number never in the URL, and masked outside its field (rule 9).
    expect(page.url()).not.toContain(OWN_NUMBER);
    await expect(joining.getByText("+251 9•• ••• 142")).toBeVisible();
    await codeField(page).fill(RIGHT_CODE);
    // Signed in: that drop's join sheet, over the same Detail (next kept).
    const pay = page.getByRole("dialog").getByRole("button", {
      name: copy.join.sheet.pay.replace("{entry}", "ETB 10"),
    });
    await expect(pay).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`/drop/\\?code=${LG()}&sheet=join$`));
    expect(await page.evaluate(() => window.sessionStorage.getItem("drop.login"))).toBeNull();
    await pay.click();
    await expect(page).toHaveURL(/\/drop\/joined\/\?(code|id)=/);
    // One join tap, one key (rule 5): signing in made none of its own.
    expect(keys).toHaveLength(1);
    expect(keys[0]).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });

  test("a new player: the nickname and the 18+ tick, then Home", async ({ page }) => {
    await openSheet(page, "en");
    await sendCode(page, "en", NEW_NUMBER);
    await codeField(page).fill(RIGHT_CODE);
    await expect(sheet(page, signIn.nickTitle)).toBeVisible();
    // The server's suggestions, the first filled in.
    await expect(page.getByRole("textbox", { name: copy.auth.nickL })).not.toHaveValue("");
    await page.getByRole("textbox", { name: copy.auth.nickL }).fill("Abebe_7");
    await expect(page.getByText(copy.auth.nickFree).first()).toBeVisible();
    const create = page.getByRole("button", { name: signIn.create });
    await expect(create).toHaveAttribute("aria-disabled", "true");
    await page.getByText(signIn.age).click();
    await create.click();
    await expect(page).toHaveURL(/:\d+\/$/);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(
      await page.evaluate((key) => window.sessionStorage.getItem(key), SESSION_STORAGE_KEY),
    ).not.toBeNull();
  });

  test("a wrong code says the server's tries; the third locks the number for its wait", async ({
    page,
  }) => {
    await openSheet(page, "en");
    await sendCode(page, "en", NEW_NUMBER);
    const status = page.getByRole("dialog").getByRole("status");
    await codeField(page).fill("000000");
    await expect(status).toHaveText("That code isn't right. 2 tries left.");
    await codeField(page).fill("000001");
    await expect(status).toHaveText("That code isn't right. 1 try left.");
    await codeField(page).fill("000002");
    await expect(status).toHaveText(inMinutes(copy.auth.otpLocked, 10));
    await expect(codeField(page)).toBeDisabled();
  });

  test("a new code only once its timer has run out", async ({ page }) => {
    await openSheet(page, "en");
    await page.waitForFunction(() => window.__dropMocks?.ready === true);
    await page.evaluate(() => {
      window.__dropMocks!.db.config.otp.resendAfterS = 3;
    });
    await sendCode(page, "en", NEW_NUMBER);
    const again = page.getByRole("button", { name: signIn.sendNew });
    await expect(page.getByText(/^New code in 0:0\d$/)).toBeVisible();
    await expect(again).toHaveCount(0);
    await expect(again).toBeVisible({ timeout: 10_000 });
    await again.click();
    await expect
      .poll(() =>
        page.evaluate(() =>
          window
            .__dropMocks!.log.filter((entry) => entry.op === "POST /auth/otp/request")
            .map((entry) => entry.status),
        ),
      )
      .toEqual([202, 202]);
  });

  test("Back closes the sheet, from the start and from the code step", async ({ page }) => {
    await presetLocale(page, "en");
    await bridgeIs(page, "outside");
    await page.goto(`/drop/?code=${LG()}`);
    const signInButton = page.getByRole("button", { name: copy.dropDetail.signIn });
    await signInButton.click();
    await expect(sheet(page, signIn.joinTitle)).toBeVisible();
    await page.goBack();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page).toHaveURL(new RegExp(`/drop/\\?code=${LG()}$`));
    await page.waitForTimeout(600); // past the button's tap latch (TAP_LATCH_MS)
    await signInButton.click();
    await expect(page).toHaveURL(/sheet=signin/);
    await expect(sheet(page, signIn.joinTitle)).toBeVisible();
    await sendCode(page, "en", NEW_NUMBER);
    await page.goBack();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page).toHaveURL(new RegExp(`/drop/\\?code=${LG()}$`));
  });

  for (const old of ["/welcome/", "/login/", "/login/code/", "/signup/"]) {
    test(`${old} lands on the sheet over Home with the same next`, async ({ page }) => {
      await presetLocale(page, "en");
      await bridgeIs(page, "outside");
      await page.goto(`${old}?next=${encodeURIComponent("/me/wallet/")}`);
      await expect(page).toHaveURL(
        /\/\?sheet=signin&step=start&reason=general&next=%2Fme%2Fwallet%2F$/,
      );
      await expect(sheet(page, signIn.genTitle)).toBeVisible();
    });
  }

  test("signed out, a protected route opens the sheet with the way back, and signing in goes there", async ({
    page,
  }) => {
    await presetLocale(page, "en");
    await bridgeIs(page, "outside");
    await page.goto("/me/wallet/");
    await expect(page).toHaveURL(
      /\/\?sheet=signin&step=start&reason=general&next=%2Fme%2Fwallet%2F$/,
    );
    await sendCode(page, "en", OWN_NUMBER);
    await codeField(page).fill(RIGHT_CODE);
    await expect(page).toHaveURL(/\/me\/wallet\/$/);
    expect(await page.evaluate(() => window.sessionStorage.getItem("drop.login"))).toBeNull();
  });

  test("Log out: POST /auth/logout, the stored session gone, then the sheet without a way back", async ({
    page,
  }) => {
    await presetLocale(page, "en");
    await page.goto("/me/");
    const logOut = page.getByRole("button", { name: copy.me.logout });
    await expect(logOut).toBeVisible();
    await logOut.click();
    // No next: the next sign-in goes Home, never back to Me (F66a, QA1).
    await expect(page).toHaveURL(SHEET_ON_HOME);
    expect(new URL(page.url()).searchParams.get("next")).toBeNull();
    await expect
      .poll(() =>
        page.evaluate(() =>
          window
            .__dropMocks!.log.filter((entry) => entry.op === "POST /auth/logout")
            .map((entry) => entry.status),
        ),
      )
      .toEqual([204]);
    expect(
      await page.evaluate((key) => window.sessionStorage.getItem(key), SESSION_STORAGE_KEY),
    ).toBeNull();
  });
});

// F48 (drop-backend B16b, real SMS): a spent hourly SMS budget answers the code request's documented 503 with the rest
// of its window as Retry-After. The start step shows the wait with Send code off.
test("the SMS budget spent: 40 minutes, Send code off (F48)", async ({ page }) => {
  await openSheet(page, "en");
  await page.waitForFunction(() => window.__dropMocks?.ready === true);
  await page.evaluate(() =>
    window.__dropMocks!.use("otpRequest:INTERNAL", { status: 503, retryAfterS: 2400 }),
  );
  await phoneField(page, "en").fill(NEW_NUMBER);
  await page.getByRole("button", { name: signIn.send }).click();
  await expect(page.getByText(inMinutes(copy.auth.phRateLimited, 40))).toBeVisible();
  await expect(page.getByRole("button", { name: signIn.send })).toHaveAttribute(
    "aria-disabled",
    "true",
  );
});
