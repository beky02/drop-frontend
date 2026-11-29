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
 * The mock bridge as the session first loads it: outside telebirr (signed out, as a live phase-1 build starts), or
 * inside one that refuses to sign in.
 */
export async function bridgeIs(page: Page, how: "outside" | "refusing") {
  await page.addInitScript((how) => {
    Object.defineProperty(window, "__dropTelebirr", {
      configurable: true,
      set(bridge: { isInTelebirr: () => boolean; authOutcome: string | null }) {
        if (how === "outside") bridge.isInTelebirr = () => false;
        else bridge.authOutcome = "failed";
        Object.defineProperty(window, "__dropTelebirr", {
          value: bridge,
          writable: true,
          configurable: true,
        });
      },
    });
  }, how);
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
