import { expect, type Page } from "@playwright/test";
import type {} from "../packages/api/src/mocks/browser";
import type {} from "../apps/miniapp/src/lib/mocks";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import { codeOf } from "./codes";
import { MESSAGES, presetLocale, type Locale } from "./routes";
import { holdRequests } from "./welcome";

// The sign-in sheet (F79) in a mock build, through the mock's own login (packages/api/src/mocks/areas/auth): its right
// code is 123456 (MOCK_OTP_CODE), the sample user's number signs in, any other number gets a sign-up token. Each state
// is reached as a user would: the sheet's start → Send code → the code step → the nickname step. The mock build is
// inside the mock telebirr, which signs the user in by itself (F33a D3): the sheet's signed-out states start outside.

export const SIGN_IN_STATES = [
  "start",
  "start-join",
  "code",
  "code-wrong",
  "code-locked",
  "nickname",
  "telebirr",
] as const;
export type SignInState = (typeof SIGN_IN_STATES)[number];

/** A number the sample has no account for: it signs up. */
export const NEW_NUMBER = "911234567";
/** The sample user's own number (OWN_PHONE): it signs in. */
export const OWN_NUMBER = "912345142";
export const RIGHT_CODE = "123456";

/**
 * The mock bridge as the session first loads it (`lib/mocks.ts` reads `drop.mocks.telebirr`): outside telebirr
 * (signed out, as a live phase-1 build starts), or inside one that refuses to sign in.
 */
export async function bridgeIs(page: Page, how: "outside" | "refusing") {
  await page.addInitScript((how) => window.sessionStorage.setItem("drop.mocks.telebirr", how), how);
}

/**
 * A sign-in wait's line in whole minutes (F48b), from the message's own ICU plural: never retyped, so the Amharic is
 * the messages' ("በ10 ደቂቃ").
 */
export function inMinutes(message: string, minutes: number): string {
  const line = message.replace(
    /\{minutes, plural, one \{([^}]*)\} other \{([^}]*)\}\}/,
    (_, one: string, other: string) => (minutes === 1 ? one : other).replace("#", String(minutes)),
  );
  if (line === message) throw new Error(`no {minutes} plural in "${message}"`);
  return line;
}

/** The sheet's URL on Home, as the old pages and the session gate open it (F79). */
export const SHEET_ON_HOME = /\/\?sheet=signin&step=start&reason=(general|join)/;

/** The sheet, by its heading (its dialog's name). */
export const sheet = (page: Page, name: string) => page.getByRole("dialog", { name });
export const phoneField = (page: Page, locale: Locale) =>
  page.getByRole("textbox", { name: MESSAGES[locale].auth.signIn.phoneL });
/** The code step's field (the sheet's only textbox there). */
export const codeField = (page: Page) => page.getByRole("dialog").getByRole("textbox");

/** The general sheet, opened as the old A1 link does (it lands on Home), signed out. */
export async function openSheet(page: Page, locale: Locale, url = "/welcome/") {
  await presetLocale(page, locale);
  await bridgeIs(page, "outside");
  await page.goto(url);
  await expect(page).toHaveURL(SHEET_ON_HOME);
  await expect(sheet(page, MESSAGES[locale].auth.signIn.genTitle)).toBeVisible();
}

/** The start step with `number`, Send code, and the code step shows. */
export async function sendCode(page: Page, locale: Locale, number = NEW_NUMBER) {
  const copy = MESSAGES[locale].auth.signIn;
  await phoneField(page, locale).fill(number);
  await page.getByRole("button", { name: copy.send }).click();
  await expect(page.getByRole("heading", { name: copy.cdTitle })).toBeVisible();
}

/** The sheet in `state`, in `locale`; returns once the state shows (the flags read from `/config`). */
export async function reachSignInState(page: Page, locale: Locale, state: SignInState) {
  const copy = MESSAGES[locale].auth;
  if (state === "start-join") {
    await presetLocale(page, locale);
    await bridgeIs(page, "outside");
    // Lane A's guest Join link until F77 links the sheet itself: the old page, with that drop's join as next.
    const next = `/drop/?code=${codeOf(FIXTURE_IDS.lgTv)}&sheet=join`;
    await page.goto(`/welcome/?next=${encodeURIComponent(next)}`);
    const joining = sheet(page, copy.signIn.joinTitle);
    await expect(joining).toBeVisible();
    await expect(joining.getByText(/ · ETB 10$/)).toBeVisible();
    await phoneField(page, locale).fill(NEW_NUMBER);
    return;
  }
  if (state === "telebirr") {
    const config = await holdRequests(page, "/config");
    await presetLocale(page, locale);
    await bridgeIs(page, "outside");
    await page.goto("/welcome/");
    await config.held();
    await page.waitForFunction(() => window.__dropMocks?.ready === true);
    await page.evaluate(() => {
      window.__dropMocks!.db.config.flags.telebirrLogin = true;
    });
    await config.release();
    await expect(page.getByRole("button", { name: new RegExp(copy.signIn.tb) })).toBeVisible();
    return;
  }
  await openSheet(page, locale);
  if (state === "start") return;
  await sendCode(page, locale);
  if (state === "code") {
    await codeField(page).fill(RIGHT_CODE.slice(0, 5));
    return;
  }
  if (state === "nickname") {
    await codeField(page).fill(RIGHT_CODE);
    await expect(sheet(page, copy.signIn.nickTitle)).toBeVisible();
    await page.getByRole("textbox", { name: copy.nickL }).fill("Abebe_7");
    await expect(page.getByText(copy.nickFree).first()).toBeVisible();
    await page.getByText(copy.signIn.age).click();
    await expect(page.getByRole("button", { name: copy.signIn.create })).not.toHaveAttribute(
      "aria-disabled",
    );
    return;
  }
  const wrong = state === "code-wrong" ? ["000000"] : ["000000", "000001", "000002"];
  for (const [index, code] of wrong.entries()) {
    await codeField(page).fill(code);
    if (index < 2)
      await expect(page.getByRole("dialog").getByRole("status")).toContainText(
        locale === "en" ? "isn't right" : "ትክክል",
      );
  }
  if (state === "code-locked")
    // The mock's lockout (600 s): ten minutes, a line that holds for the whole minute (F48b).
    await expect(
      page
        .getByRole("dialog")
        .getByRole("status")
        .filter({ hasText: inMinutes(copy.otpLocked, 10) }),
    ).toBeVisible();
}
