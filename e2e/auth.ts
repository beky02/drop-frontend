import { expect, type Page } from "@playwright/test";
import type {} from "../packages/api/src/mocks/browser";
import type {} from "../apps/miniapp/src/lib/mocks";
import { MESSAGES, presetLocale, type Locale } from "./routes";
import { holdRequests } from "./welcome";

// A1 (F33a) in a mock build: how e2e/auth.spec.ts reaches each state. The mock build is inside the mock telebirr,
// which signs the user in by itself (F33a D3): A1's signed-out states start outside it.

export const AUTH_STATES = ["welcome", "welcome-telebirr", "welcome-error"] as const;
export type AuthState = (typeof AUTH_STATES)[number];

/**
 * The mock bridge as the session first loads it (`lib/mocks.ts` reads `drop.mocks.telebirr`): outside telebirr
 * (signed out, as a live phase-1 build starts), or inside one that refuses to sign in.
 */
export async function bridgeIs(page: Page, how: "outside" | "refusing") {
  await page.addInitScript((how) => window.sessionStorage.setItem("drop.mocks.telebirr", how), how);
}

/** A1 in `state`, in `locale`; returns once it shows (the flags read from `/config`, not the bundled copy). */
export async function reachAuthState(page: Page, locale: Locale, state: AuthState) {
  const copy = MESSAGES[locale];
  await presetLocale(page, locale);
  await bridgeIs(page, state === "welcome-error" ? "refusing" : "outside");
  const config = state === "welcome" ? null : await holdRequests(page, "/config");
  await page.goto("/welcome/");
  if (config) {
    await config.held();
    await page.waitForFunction(() => window.__dropMocks?.ready === true);
    await page.evaluate(() => {
      window.__dropMocks!.db.config.flags.telebirrLogin = true;
    });
    await config.release();
  }
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(copy.auth.title);
  await expect(page.getByRole("link", { name: copy.auth.phone })).toBeVisible();
  if (state !== "welcome") {
    await expect(page.getByRole("button", { name: new RegExp(copy.auth.telebirr) })).toBeVisible();
  }
  if (state === "welcome-error") {
    await expect(page.getByRole("status").getByText(copy.session.errorTitle)).toBeVisible();
  }
}

// A2–A4 (F33) through the mock's own login (packages/api/src/mocks/areas/auth): its right code is 123456 (MOCK_OTP_CODE),
// the sample user's number signs in, any other number gets a sign-up token. Each state is reached as a user would:
// A2 → Send code → A3 → the code → A4.
export const LOGIN_STATES = ["empty", "valid", "sending", "error", "limited"] as const;
export const CODE_STATES = ["typing", "filled", "wrong", "expired", "locked"] as const;
export const SIGNUP_STATES = ["default", "taken", "invalid", "ticked"] as const;
export type LoginStateName = (typeof LOGIN_STATES)[number];
export type CodeStateName = (typeof CODE_STATES)[number];
export type SignupStateName = (typeof SIGNUP_STATES)[number];

/** A number the sample has no account for: it signs up. */
export const NEW_NUMBER = "911234567";
const RIGHT_CODE = "123456";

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

const phoneField = (page: Page, locale: Locale) =>
  page.getByRole("textbox", { name: MESSAGES[locale].auth.phLabel });
const codeField = (page: Page) => page.getByRole("textbox");

async function openLogin(page: Page, locale: Locale) {
  await presetLocale(page, locale);
  await bridgeIs(page, "outside");
  await page.goto("/login/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(MESSAGES[locale].auth.phone);
}

export async function reachLoginState(page: Page, locale: Locale, state: LoginStateName) {
  const copy = MESSAGES[locale].auth;
  const hold =
    state === "sending" || state === "limited"
      ? await holdRequests(page, "/auth/otp/request")
      : null;
  await openLogin(page, locale);
  if (state === "empty") return;
  await phoneField(page, locale).fill(state === "error" ? "812345678" : NEW_NUMBER);
  if (state === "error") {
    await expect(page.getByText(copy.phHelpBad)).toBeVisible();
    return;
  }
  if (state === "valid") return;
  await page.getByRole("button", { name: copy.send }).click();
  await hold!.held();
  if (state === "sending") return;
  await hold!.release({ status: 429, code: "RATE_LIMITED", headers: { "Retry-After": "45" } });
  await expect(page.getByRole("status").filter({ hasText: /0:4\d/ })).toBeVisible();
}

/** A2 for `number`, Send code, and A3 shows. */
async function openCode(page: Page, locale: Locale, number = NEW_NUMBER) {
  await openLogin(page, locale);
  await phoneField(page, locale).fill(number);
  await page.getByRole("button", { name: MESSAGES[locale].auth.send }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(MESSAGES[locale].auth.cdTitle);
}

export async function reachCodeState(page: Page, locale: Locale, state: CodeStateName) {
  const copy = MESSAGES[locale].auth;
  const hold = state === "filled" ? await holdRequests(page, "/auth/otp/verify") : null;
  await openCode(page, locale);
  // The resend wait starts at 60 s: "1 minute" for its first second, then the countdown the user sees for the rest
  // (F48b, review D1). The screens show the countdown.
  const [before, after] = copy.resendInSeconds.split("{time}") as [string, string];
  const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  await expect(
    page.getByText(new RegExp(`^${escape(before)}0:5\\d${escape(after)}$`)),
  ).toBeVisible();
  if (state === "typing") {
    await codeField(page).fill("123");
    return;
  }
  if (state === "filled") {
    await codeField(page).fill(RIGHT_CODE);
    await hold!.held();
    return;
  }
  if (state === "expired") {
    await page.evaluate(() => {
      window.__dropMocks!.db.auth.otp!.expiresAtMs = Date.now() - 1;
    });
    await codeField(page).fill(RIGHT_CODE);
    await expect(page.getByText(copy.cdHelpResend)).toBeVisible();
    await expect(page.getByRole("button", { name: copy.resendSms })).toBeVisible();
    return;
  }
  const wrong = state === "wrong" ? ["000000"] : ["000000", "000001", "000002"];
  for (const [index, code] of wrong.entries()) {
    await codeField(page).fill(code);
    if (index < 2)
      await expect(page.getByRole("status").first()).toContainText(
        locale === "en" ? "isn't right" : "ትክክል",
      );
  }
  if (state === "locked")
    // The mock's lockout (600 s): ten minutes, a line that holds for the whole minute (F48b).
    await expect(
      page.getByRole("status").filter({ hasText: inMinutes(copy.otpLocked, 10) }),
    ).toBeVisible();
}

export async function reachSignupState(page: Page, locale: Locale, state: SignupStateName) {
  const copy = MESSAGES[locale].auth;
  await openCode(page, locale);
  await codeField(page).fill(RIGHT_CODE);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(copy.pfTitle);
  if (state === "default") return;
  const nickname = page.getByRole("textbox", { name: copy.nickL });
  await nickname.fill(state === "taken" ? "Selam_42" : state === "invalid" ? "Ab" : "Abebe_7");
  if (state === "taken") await expect(page.getByText(copy.nickTaken).first()).toBeVisible();
  if (state === "invalid")
    await expect(page.getByText(copy.nickTooShort.replace("{min}", "3")).first()).toBeVisible();
  if (state === "ticked") {
    await expect(page.getByText(copy.nickFree).first()).toBeVisible();
    await page.getByText(copy.ageText).click();
    await expect(page.getByRole("button", { name: copy.create })).not.toHaveAttribute(
      "aria-disabled",
    );
  }
}
