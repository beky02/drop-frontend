import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { LOCALES, MESSAGES, ROUTES, WCAG, presetLocale, titleFor, urlFor, userFor } from "./routes";
import { DETAIL_STATES, JOIN_STATES, reachDetailState, reachJoinState } from "./detail";
import { FAIRNESS_STATES, HOW_STATES, reachFairnessState, reachHow } from "./fairness";
import { LIVE_STATES, reachLiveState } from "./live-room";
import { HOME_STATES, reachHomeState } from "./home";
import { CLAIM_STATES, reachClaimState } from "./claim";
import { LIMITS_STATES, SETTINGS_STATES, reachLimitsState, reachSettingsState } from "./settings";
import { RESULT_STATES, reachResultState } from "./result";
import { TOPUP_STATES, reachTopupState } from "./topup";
import { WAIT_STATES, reachWaitState } from "./wait-room";
import { A1_STATES, reachA1State } from "./welcome";

test.describe("accessibility (axe)", () => {
  for (const locale of LOCALES) {
    for (const route of ROUTES) {
      test(`${route.path} has no axe violations in ${locale}`, async ({ page }) => {
        await presetLocale(page, locale, userFor(route));
        await page.goto(urlFor(route));
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(titleFor(route, locale));
        await expect(page.locator("html")).toHaveAttribute("lang", locale);
        const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
        expect(violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`)).toEqual([]);
      });
    }
  }

  // F04a: every Home state (A2, G1–G3), reached as for the screenshots — not just the first paint (review A7).
  for (const locale of LOCALES) {
    for (const state of HOME_STATES) {
      test(`Home ${state} has no axe violations in ${locale}`, async ({ page }) => {
        await reachHomeState(page, locale, state);
        await expect(page.locator("html")).toHaveAttribute("lang", locale);
        const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
        expect(violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`)).toEqual([]);
      });
    }
  }

  // F04b: every Detail and join state, reached as for the screenshots.
  for (const locale of LOCALES) {
    for (const state of DETAIL_STATES) {
      test(`Detail ${state} has no axe violations in ${locale}`, async ({ page }) => {
        await reachDetailState(page, locale, state);
        const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
        expect(violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`)).toEqual([]);
      });
    }
    for (const state of JOIN_STATES) {
      test(`join ${state} has no axe violations in ${locale}`, async ({ page }) => {
        await reachJoinState(page, locale, state);
        const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
        expect(violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`)).toEqual([]);
      });
    }
  }

  // F06a: every live-room state, reached as for the screenshots.
  for (const locale of LOCALES) {
    for (const state of LIVE_STATES) {
      test(`live room ${state} has no axe violations in ${locale}`, async ({
        page,
        request,
      }, testInfo) => {
        await reachLiveState(page, request, testInfo, locale, state);
        const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
        expect(violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`)).toEqual([]);
      });
    }
  }

  // F07a: every waiting-room state, reached as for the screenshots.
  for (const locale of LOCALES) {
    for (const state of WAIT_STATES) {
      test(`waiting room ${state} has no axe violations in ${locale}`, async ({
        page,
        request,
      }, testInfo) => {
        await reachWaitState(page, request, testInfo, locale, state);
        const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
        expect(violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`)).toEqual([]);
      });
    }
  }

  // F07b: every top-up sheet state over the waiting room, reached as for the screenshots.
  for (const locale of LOCALES) {
    for (const state of TOPUP_STATES) {
      test(`top-up ${state} has no axe violations in ${locale}`, async ({
        page,
        request,
      }, testInfo) => {
        await reachTopupState(page, request, testInfo, locale, state);
        const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
        expect(violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`)).toEqual([]);
      });
    }
  }

  // F08a: every result state, reached as for the screenshots.
  for (const locale of LOCALES) {
    for (const state of RESULT_STATES) {
      test(`result ${state} has no axe violations in ${locale}`, async ({ page }) => {
        await reachResultState(page, locale, state);
        const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
        expect(violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`)).toEqual([]);
      });
    }
  }

  // F09: every claim state, reached as for the screenshots.
  for (const locale of LOCALES) {
    for (const state of CLAIM_STATES) {
      test(`claim ${state} has no axe violations in ${locale}`, async ({ page }) => {
        await reachClaimState(page, locale, state);
        const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
        expect(violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`)).toEqual([]);
      });
    }
  }

  // F10a: every Settings and My limits state, reached as for the screenshots.
  for (const locale of LOCALES) {
    for (const state of SETTINGS_STATES) {
      test(`settings ${state} has no axe violations in ${locale}`, async ({ page }) => {
        await reachSettingsState(page, locale, state);
        const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
        expect(violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`)).toEqual([]);
      });
    }
    for (const state of LIMITS_STATES) {
      test(`limits ${state} has no axe violations in ${locale}`, async ({ page }) => {
        await reachLimitsState(page, locale, state);
        const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
        expect(violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`)).toEqual([]);
      });
    }
  }

  // F02b: the sign-in error state (generic and offline) in both languages.
  for (const locale of LOCALES) {
    for (const scenario of ["auth:UNAUTHENTICATED", "auth:NETWORK"]) {
      test(`the sign-in error (${scenario}) has no axe violations in ${locale}`, async ({
        page,
      }) => {
        await presetLocale(page, locale);
        await page.addInitScript(
          (value) => window.sessionStorage.setItem("drop.mocks", JSON.stringify([value])),
          scenario,
        );
        await page.goto("/");
        await expect(
          page.getByRole("button", { name: MESSAGES[locale].common.tryAgain }),
        ).toBeVisible();
        await expect(page.locator("html")).toHaveAttribute("lang", locale);
        const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
        expect(violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`)).toEqual([]);
      });
    }
  }

  // F02c: A1 in each state after the first (the route loop above checks it unchecked).
  for (const locale of LOCALES) {
    for (const state of A1_STATES.filter((state) => state !== "unchecked")) {
      test(`A1 ${state} has no axe violations in ${locale}`, async ({ page }) => {
        await reachA1State(page, locale, state);
        await expect(page.locator("html")).toHaveAttribute("lang", locale);
        const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
        expect(violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`)).toEqual([]);
      });
    }
  }

  // F10b: F3 How it works and every F4 Fairness state, reached as for the screenshots (review A7).
  for (const locale of LOCALES) {
    for (const state of HOW_STATES) {
      test(`How it works ${state} has no axe violations in ${locale}`, async ({ page }) => {
        await reachHow(page, locale, state);
        const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
        expect(violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`)).toEqual([]);
      });
    }
    for (const state of FAIRNESS_STATES) {
      test(`Fairness ${state} has no axe violations in ${locale}`, async ({ page }) => {
        await reachFairnessState(page, locale, state);
        const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
        expect(violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`)).toEqual([]);
      });
    }
  }
});
