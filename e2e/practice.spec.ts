import { expect, type Page } from "@playwright/test";
import type {} from "../packages/api/src/mocks/browser";
import { checkScreen } from "./check-screen";
import { screenUse, test } from "./fixtures";
import { LOCALES, MESSAGES, presetLocale, type Locale } from "./routes";

// F110 (F35 AC 3 and 5): the owner's row 13 — the watched round, the quiz right and wrong, the free round (the intro,
// leading, outbid by a bot) and Done after it (won, lost: the round's end replaces the page) or opened bare — and B2's
// "how" story, each in en and am at 360×800 ending in checkScreen() (am with reduced motion), signed out, with the
// network off once the page is in: the round plays offline from Start (it sends nothing: rule 6), and comes back online
// only for its last stretch, since Done is a page change like any link (its code isn't on the round's page). The round
// runs on Playwright's clock with a fixed seed drawn at Start (seed 2: nobody answers your first bid, you win; seed 3: a
// bot outbids you after about 5 s and wins when you stop).

const TOUR = ["watch", "quiz-right", "quiz-wrong", "done"] as const;
const ROOM = ["live-intro", "live-leading", "live-outbid", "done-won", "done-lost"] as const;
type TourState = (typeof TOUR)[number];
type RoomState = (typeof ROOM)[number];

async function prepare(page: Page, locale: Locale) {
  await presetLocale(page, locale, { signedOut: true });
}

/** The network off once the page is in and its mock API is up (going off earlier stops the mock worker registering). */
async function goOffline(page: Page) {
  await page.waitForFunction(() => window.__dropMocks?.ready === true);
  await page.context().setOffline(true);
}

async function reachTour(page: Page, locale: Locale, state: TourState) {
  const copy = MESSAGES[locale].practice;
  await prepare(page, locale);
  const path =
    state === "watch" ? "/practice/" : state === "done" ? "/practice/done/" : "/practice/quiz/";
  await page.goto(path);
  const title = state === "watch" ? copy.wTitle : state === "done" ? copy.dTitle : copy.qTitle;
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
  // The clock lines come from `/config`'s phases (plan D1): in before the network goes.
  if (state === "watch") await expect(page.getByText(/3:00/)).toBeVisible();
  if (state === "done") {
    await expect(page.getByRole("heading", { name: copy.dReal })).toBeVisible();
    await expect(page.getByText(/5:00/)).toBeVisible();
  }
  await goOffline(page);
  if (state === "quiz-right") {
    await page.getByRole("button", { name: "Meron" }).click();
    await expect(page.getByRole("status").filter({ hasText: copy.qRight })).toBeVisible();
  } else if (state === "quiz-wrong") {
    const hana = page.getByRole("button", { name: "Hana" });
    await hana.click();
    await expect(hana).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("status").filter({ hasText: copy.quizWrong })).toBeVisible();
    await expect(page.getByText(copy.qRight)).toHaveCount(0);
  }
}

/** Starts the round on `seed`: the next Math.random() (the one Start draws) returns it, then Math.random is itself. */
async function startOn(page: Page, locale: Locale, seed: number) {
  await page.evaluate(
    (value) => {
      const real = Math.random;
      Math.random = () => {
        Math.random = real;
        return value;
      };
    },
    seed / 2 ** 31,
  );
  await page.getByRole("button", { name: MESSAGES[locale].practice.introGo }).click();
  await page.clock.runFor(1000);
}

async function reachRoom(page: Page, locale: Locale, state: RoomState) {
  const copy = MESSAGES[locale];
  await prepare(page, locale);
  await page.clock.install();
  await page.goto("/practice/live/");
  const intro = page.getByRole("dialog", { name: copy.practice.introTitle });
  await expect(intro).toBeVisible();
  await goOffline(page);
  if (state === "live-intro") return;
  const bid = page.getByRole("button", { name: copy.practice.bid });
  await startOn(page, locale, state === "live-leading" || state === "done-won" ? 2 : 3);
  await expect(intro).toBeHidden();
  await bid.click();
  if (state === "live-leading") {
    await expect(page.getByRole("button", { name: copy.live.leading })).toBeVisible();
    await expect(page.locator("[data-leader=you]")).toBeVisible();
    return;
  }
  if (state === "live-outbid") {
    await page.clock.runFor(6000);
    await expect(page.locator("[data-leader=bot]")).toBeVisible();
    await expect(page.getByText(copy.practice.bot).first()).toBeVisible();
    await expect(bid).toBeEnabled();
    return;
  }
  const won = state === "done-won";
  // 20 s offline: no round ends sooner (30 s after the last bid). Then back online for Done's page.
  await page.clock.runFor(20_000);
  await expect(page.getByRole("timer")).toBeVisible();
  await page.context().setOffline(false);
  await page.clock.runFor(won ? 11_000 : 40_000);
  await expect(page).toHaveURL(
    new RegExp(`/practice/done/\\?r=${won ? "won" : "lost"}&bids=\\d+&s=\\d+$`),
  );
  const title = won ? copy.practice.dTitle : copy.practice.lostTitle;
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
  await expect(page.getByRole("link", { name: copy.practice.seeDrops })).toBeVisible();
  // The round's chips: no money but ETB 0 (nothing was spent).
  await expect(page.getByText("ETB 0", { exact: true })).toBeVisible();
}

for (const locale of LOCALES) {
  test.describe(`Practice and the story in ${locale}`, () => {
    test.use(screenUse(locale));
    for (const state of TOUR) {
      test(`practice-${state}-${locale}`, async ({ page }, testInfo) => {
        await reachTour(page, locale, state);
        await checkScreen(page, testInfo, { name: `practice-${state}`, locale });
      });
    }
    for (const state of ROOM) {
      test(`practice-${state}-${locale}`, async ({ page }, testInfo) => {
        await reachRoom(page, locale, state);
        await checkScreen(page, testInfo, { name: `practice-${state}`, locale });
      });
    }
    test(`story-how-${locale}`, async ({ page }, testInfo) => {
      await prepare(page, locale);
      await page.goto("/story/?id=how");
      await expect(
        page.getByRole("heading", { level: 1, name: MESSAGES[locale].story.main }),
      ).toBeVisible();
      await goOffline(page);
      await checkScreen(page, testInfo, { name: "story-how", locale });
    });
  });
}
