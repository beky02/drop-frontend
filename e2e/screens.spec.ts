import { expect, test } from "@playwright/test";
import { LOCALES, MESSAGES, ROUTES, presetLocale, slugFor, titleFor, urlFor } from "./routes";
import { CLAIM_STATES, reachClaimState } from "./claim";
import { DETAIL_STATES, JOIN_STATES, reachDetailState, reachJoinState } from "./detail";
import { FAIRNESS_STATES, HOW_STATES, reachFairnessState, reachHow } from "./fairness";
import { HOME_STATES, reachHomeState } from "./home";
import { LIVE_STATES, demoOn, openDemoRoom, reachLiveState } from "./live-room";
import { RESULT_STATES, reachResultState } from "./result";
import { LIMITS_STATES, SETTINGS_STATES, reachLimitsState, reachSettingsState } from "./settings";
import { TOPUP_STATES, reachTopupState } from "./topup";
import { WAIT_STATES, reachWaitState } from "./wait-room";
import { A1_STATES, reachA1State } from "./welcome";

// `pnpm screens [--grep <name>]` → e2e/screenshots/<screen>-<state>-<am|en>.png at 360 × 800.
// Tasks add a test per frame and state; F01a only has the placeholders.
for (const locale of LOCALES) {
  // Routes whose real screen is built get their own states below.
  for (const route of ROUTES.filter((route) => !("headingKey" in route))) {
    const name = `${slugFor(route)}-placeholder-${locale}`;
    test(name, async ({ page }) => {
      await presetLocale(page, locale);
      await page.goto(urlFor(route));
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(titleFor(route, locale));
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: `e2e/screenshots/${name}.png` });
    });
  }
}

// F02b: a sign-in that fails shows G3's copy offline, the generic error otherwise, with "Try again".
const SIGN_IN_ERRORS = [
  { state: "offline", scenario: "auth:NETWORK", title: "offTitle" },
  { state: "error", scenario: "auth:UNAUTHENTICATED", title: "errorTitle" },
] as const;
for (const locale of LOCALES) {
  for (const { state, scenario, title } of SIGN_IN_ERRORS) {
    const name = `session-${state}-${locale}`;
    test(name, async ({ page }) => {
      await presetLocale(page, locale);
      await page.addInitScript(
        (value) => window.sessionStorage.setItem("drop.mocks", JSON.stringify([value])),
        scenario,
      );
      await page.goto("/");
      const copy = MESSAGES[locale];
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        title === "offTitle" ? copy.states.offTitle : copy.session.errorTitle,
      );
      await expect(page.getByRole("button", { name: copy.common.tryAgain })).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: `e2e/screenshots/${name}.png` });
    });
  }
}

// F02c: A1 Welcome — every state the spec lists (unchecked, checked, sending, error) plus offline.
for (const locale of LOCALES) {
  for (const state of A1_STATES) {
    const name = `welcome-${state}-${locale}`;
    test(name, async ({ page }) => {
      await reachA1State(page, locale, state);
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: `e2e/screenshots/${name}.png` });
    });
  }
}

// F04a: A2 Home and G1–G3 — every state in the plan's Screens and states table.
for (const locale of LOCALES) {
  for (const state of HOME_STATES) {
    const name = `home-${state}-${locale}`;
    test(name, async ({ page }) => {
      await reachHomeState(page, locale, state);
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: `e2e/screenshots/${name}.png` });
    });
  }
}

// F04b: A3 Detail, A4, A4b, the Joined sheet, G4, G5 and the join's pages — every row of the plan's Screens and states.
for (const locale of LOCALES) {
  for (const state of DETAIL_STATES) {
    const name = `detail-${state}-${locale}`;
    test(name, async ({ page }) => {
      await reachDetailState(page, locale, state);
      await page.evaluate(() => document.fonts.ready);
      // A sheet slides in for 240 ms: shoot it where it comes to rest.
      await page.screenshot({ path: `e2e/screenshots/${name}.png`, animations: "disabled" });
    });
  }
  for (const state of JOIN_STATES) {
    const name = `join-${state}-${locale}`;
    test(name, async ({ page }) => {
      await reachJoinState(page, locale, state);
      await page.evaluate(() => document.fonts.ready);
      // A sheet slides in for 240 ms: shoot it where it comes to rest.
      await page.screenshot({ path: `e2e/screenshots/${name}.png`, animations: "disabled" });
    });
  }
}

// F06a: the live room — every row of F06's plan, Screens and states.
for (const locale of LOCALES) {
  for (const state of LIVE_STATES) {
    const name = `live-${state}-${locale}`;
    test(name, async ({ page, request }, testInfo) => {
      await reachLiveState(page, request, testInfo, locale, state);
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: `e2e/screenshots/${name}.png`, animations: "disabled" });
    });
  }
}

// F06e: the live room's demo panel (mock builds only) over C5 outbid, collapsed and open. The panel is English only.
for (const locale of LOCALES) {
  for (const state of ["collapsed", "open"] as const) {
    const name = `live-demo-${state}-${locale}`;
    test(name, async ({ page, request }, testInfo) => {
      await openDemoRoom(page, request, testInfo, locale, "outbid");
      await expect(page.locator('[data-status="outbid"]')).toBeVisible();
      if (state === "open") {
        await page.getByRole("button", { name: "Live room demo (mock mode)" }).click();
        await expect(page.getByRole("dialog", { name: "Live room demo" })).toBeVisible();
      }
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: `e2e/screenshots/${name}.png`, animations: "disabled" });
    });
  }
}

// F06h: the demo panel on Home (mock builds only): collapsed (the right-edge tab) and open ("Run a drop" only).
for (const locale of LOCALES) {
  for (const state of ["collapsed", "open"] as const) {
    const name = `home-demo-${state}-${locale}`;
    test(name, async ({ page }) => {
      await presetLocale(page, locale);
      await demoOn(page);
      await page.goto("/");
      const tab = page.getByRole("button", { name: "Live room demo (mock mode)" });
      await expect(tab).toBeVisible();
      if (state === "open") {
        await tab.click();
        await expect(page.getByRole("dialog", { name: "Live room demo" })).toBeVisible();
      }
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: `e2e/screenshots/${name}.png`, animations: "disabled" });
    });
  }
}

// F07a: B1, the waiting room — every row of the plan's Screens and states.
for (const locale of LOCALES) {
  for (const state of WAIT_STATES) {
    const name = `wait-${state}-${locale}`;
    test(name, async ({ page, request }, testInfo) => {
      await reachWaitState(page, request, testInfo, locale, state);
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: `e2e/screenshots/${name}.png`, animations: "disabled" });
    });
  }
}

// F07b: B2–B4 and G4, the top-up sheet over B1 — every row of the plan's Screens and states.
for (const locale of LOCALES) {
  for (const state of TOPUP_STATES) {
    const name = `topup-${state}-${locale}`;
    test(name, async ({ page, request }, testInfo) => {
      await reachTopupState(page, request, testInfo, locale, state);
      await page.evaluate(() => document.fonts.ready);
      // A sheet slides in for 240 ms: shoot it where it comes to rest.
      await page.screenshot({ path: `e2e/screenshots/${name}.png`, animations: "disabled" });
    });
  }
}

// F08a: D1–D4, the result screen — every row of the plan's Screens and states. "celebration" is D1 with its confetti
// held mid-fall (the others finish their animations first, so the confetti has gone).
for (const locale of LOCALES) {
  for (const state of RESULT_STATES) {
    const name = `result-${state}-${locale}`;
    test(name, async ({ page }) => {
      await reachResultState(page, locale, state);
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({
        path: `e2e/screenshots/${name}.png`,
        animations: state === "celebration" ? "allow" : "disabled",
      });
    });
  }
}

// F09: E1–E3 and G7, the claim — every row of the plan's Screens and states.
for (const locale of LOCALES) {
  for (const state of CLAIM_STATES) {
    const name = `claim-${state}-${locale}`;
    test(name, async ({ page }) => {
      await reachClaimState(page, locale, state);
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: `e2e/screenshots/${name}.png`, animations: "disabled" });
    });
  }
}

// F10a: F2 Settings and F5 My limits with G6 — every row of the plan's Screens and states.
for (const locale of LOCALES) {
  for (const state of SETTINGS_STATES) {
    const name = `settings-${state}-${locale}`;
    test(name, async ({ page }) => {
      await reachSettingsState(page, locale, state);
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: `e2e/screenshots/${name}.png`, animations: "disabled" });
    });
  }
  for (const state of LIMITS_STATES) {
    const name = `limits-${state}-${locale}`;
    test(name, async ({ page }) => {
      await reachLimitsState(page, locale, state);
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: `e2e/screenshots/${name}.png`, animations: "disabled" });
    });
  }
}

// F10b: F3 How it works and F4 Fairness — every row of the plan's Screens and states.
for (const locale of LOCALES) {
  for (const state of HOW_STATES) {
    const how = `how-${state}-${locale}`;
    test(how, async ({ page }) => {
      await reachHow(page, locale, state);
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: `e2e/screenshots/${how}.png`, animations: "disabled" });
    });
  }
  for (const state of FAIRNESS_STATES) {
    const name = `fairness-${state}-${locale}`;
    test(name, async ({ page }) => {
      await reachFairnessState(page, locale, state);
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: `e2e/screenshots/${name}.png`, animations: "disabled" });
    });
  }
}
