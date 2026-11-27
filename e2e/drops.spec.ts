import type { APIRequestContext, Page, TestInfo } from "@playwright/test";
import type {} from "../packages/api/src/mocks/browser";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import { liveStory } from "../packages/live/src/testing/index";
import { checkScreen } from "./check-screen";
import { expect, screenUse, test } from "./fixtures";
import { fakeLive, scopeFor, useLiveScope } from "./live";
import { LOCALES, MESSAGES, presetLocale, type Locale } from "./routes";
import { holdRequests } from "./welcome";

// F26b AC7: the Drops tab (V2Drops) at 360 × 800 in en and am — All, Live now, Joined, Today, a category, an empty
// filter, loading, offline and the end card — each ending in checkScreen(); the chips on one line in both languages
// (F20f's FilterChips check, moved here; F04 D6's chip half: one height).

const STATES = [
  "all",
  "live",
  "joined",
  "today",
  "phones",
  "empty-filter",
  "loading",
  "offline",
  "end",
] as const;
type State = (typeof STATES)[number];

/** The test's own fake live scope, answering the sample live drop's sub with its lobby (the card's clock). */
async function liveLobby(page: Page, request: APIRequestContext, testInfo: TestInfo) {
  const scope = scopeFor(testInfo);
  await useLiveScope(page, scope);
  const fake = fakeLive(request, scope);
  await fake.reset();
  const story = liveStory({ dropId: FIXTURE_IDS.galaxy, startedAtMs: Date.now() - 2_200_000 });
  await fake.reply(FIXTURE_IDS.galaxy, [story.lobby(100, 2200)]);
}

/** The tab has loaded: the chips, and the photos near the screen painted. */
async function settled(page: Page, locale: Locale) {
  await expect(page.getByRole("group", { name: MESSAGES[locale].drops.filterLabel })).toBeVisible();
  await page.waitForFunction(() =>
    [...document.images]
      .filter((image) => image.getBoundingClientRect().top < window.innerHeight * 2)
      .every((image) => image.complete),
  );
}

async function reach(
  page: Page,
  request: APIRequestContext,
  testInfo: TestInfo,
  locale: Locale,
  state: State,
) {
  const copy = MESSAGES[locale].drops;
  await liveLobby(page, request, testInfo);
  await presetLocale(page, locale);
  if (state === "offline") {
    await page.addInitScript(
      (value) => window.sessionStorage.setItem("drop.mocks", JSON.stringify([value])),
      "drops:NETWORK",
    );
  }
  const held = await holdRequests(page, "/drops");
  await page.goto("/drops/");
  await held.held();
  if (state === "loading") return;
  await page.evaluate(
    ({ joined, nothingJoined, ids }) => {
      const db = window.__dropMocks!.db;
      if (joined) {
        db.myDrops[ids.lgTv] = {
          registeredAt: new Date().toISOString(),
          entryPaidSantim: db.drops[ids.lgTv]!.entryFeeSantim,
          bidsUsed: 0,
          spentSantim: db.drops[ids.lgTv]!.entryFeeSantim,
        };
      }
      if (nothingJoined) for (const id of Object.keys(db.myDrops)) delete db.myDrops[id];
    },
    { joined: state === "joined", nothingJoined: state === "empty-filter", ids: FIXTURE_IDS },
  );
  await held.release();
  if (state === "offline") {
    await expect(
      page.getByRole("heading", { name: MESSAGES[locale].states.offTitle }),
    ).toBeVisible();
    await page.context().setOffline(true);
    return;
  }
  await settled(page, locale);
  const chip = (name: string) =>
    page
      .getByRole("group", { name: copy.filterLabel })
      .getByRole("button", { name: new RegExp(`^${name}`) });
  if (state === "live") await chip(copy.filter.live).click();
  if (state === "joined" || state === "empty-filter") await chip(copy.filter.joined).click();
  if (state === "today") await chip(copy.filter.today).click();
  if (state === "phones") await chip(copy.category.PHONE).click();
  if (state === "empty-filter") {
    await expect(page.getByRole("heading", { name: copy.endTitle })).toBeVisible();
  }
  if (state === "end") {
    await page.getByRole("link", { name: new RegExp(copy.endTitle) }).scrollIntoViewIfNeeded();
  }
  // A live card on screen: its clock from the fake server's first message.
  const live = page.getByRole("region", { name: copy.liveNow });
  if ((await live.count()) > 0 && state !== "end") {
    await expect(live.locator("[data-digits]").first()).toBeVisible({ timeout: 10_000 });
  }
}

for (const locale of LOCALES) {
  test.describe(`the Drops tab in ${locale}`, () => {
    test.use(screenUse(locale));
    for (const state of STATES) {
      test(`drops-${state}-${locale}`, async ({ page, request }, testInfo) => {
        await reach(page, request, testInfo, locale, state);
        await checkScreen(page, testInfo, { name: `drops-${state}`, locale });
      });
    }

    test(`the chips stay on one line, one height, scrolling sideways (${locale})`, async ({
      page,
      request,
    }, testInfo) => {
      await liveLobby(page, request, testInfo);
      await presetLocale(page, locale);
      await page.goto("/drops/");
      await settled(page, locale);
      const group = page.getByRole("group", { name: MESSAGES[locale].drops.filterLabel });
      const boxes = await group.getByRole("button").evaluateAll((chips) =>
        chips.map((chip) => {
          const box = chip.getBoundingClientRect();
          return { top: Math.round(box.top), height: Math.round(box.height) };
        }),
      );
      expect(boxes.length).toBeGreaterThanOrEqual(4);
      expect(new Set(boxes.map((box) => box.top)).size).toBe(1); // one line: no wrap
      expect(new Set(boxes.map((box) => box.height)).size).toBe(1); // one height in both languages
      const overflow = await group.evaluate((element) => {
        const scroller = element.closest("[class*='overflow-x']") ?? element;
        return getComputedStyle(scroller).overflowX;
      });
      expect(overflow).toMatch(/auto|scroll/);
    });
  });
}
