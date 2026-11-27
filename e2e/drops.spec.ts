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
// filter, loading, error, offline (no list, and the banner over a loaded one) and the end card — each ending in
// checkScreen(); the chips on one line in both languages (F20f's FilterChips check, moved here; F04 D6's chip half:
// one pill height), the row to the screen's edges; the cards' actions on one line.

const STATES = [
  "all",
  "live",
  "joined",
  "today",
  "phones",
  "empty-filter",
  "loading",
  "error",
  "offline",
  "offline-banner",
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
  if (state === "offline" || state === "error") {
    await page.addInitScript(
      (value) => window.sessionStorage.setItem("drop.mocks", JSON.stringify([value])),
      state === "offline" ? "drops:NETWORK" : "drops:FORBIDDEN",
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
  if (state === "error") {
    await expect(
      page.getByRole("heading", { name: MESSAGES[locale].common.errorTitle }),
    ).toBeVisible();
    return;
  }
  await settled(page, locale);
  if (state === "offline-banner") {
    // The lists are in; the network goes: the banner over them, the cards stay.
    await page.context().setOffline(true);
    await expect(page.getByText(MESSAGES[locale].states.offTitle)).toBeVisible();
    await expect(page.getByRole("article").first()).toBeVisible();
  }
  const chip = (name: string) =>
    page
      .getByRole("group", { name: copy.filterLabel })
      .getByRole("button", { name: new RegExp(`^${name}`) });
  if (state === "live") await chip(copy.filter.live).click();
  if (state === "joined" || state === "empty-filter") await chip(copy.filter.joined).click();
  if (state === "today") await chip(copy.filter.today).click();
  if (state === "phones") await chip(copy.category.PHONE).click();
  if (state === "empty-filter") {
    // The end card alone says it (plan D6): its copy once.
    await expect(page.getByRole("link", { name: new RegExp(copy.endTitle) })).toBeVisible();
    await expect(page.getByText(copy.endTitle)).toHaveCount(1);
  }
  if (state === "end") {
    await page.getByRole("link", { name: new RegExp(copy.endTitle) }).scrollIntoViewIfNeeded();
  }
  // A live card on screen: its clock from the fake server's first message.
  const live = page.getByRole("region", { name: copy.liveNow });
  if ((await live.count()) > 0 && state !== "end" && state !== "offline-banner") {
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
      // The pills, not their 48 px buttons (always 48 tall): the drawn chip is what must keep one line and height.
      const pills = await group.locator("[data-pill]").evaluateAll((chips) =>
        chips.map((chip) => {
          const box = chip.getBoundingClientRect();
          return { top: Math.round(box.top), height: Math.round(box.height) };
        }),
      );
      expect(pills.length).toBeGreaterThanOrEqual(4);
      expect(new Set(pills.map((box) => box.top)).size).toBe(1); // one line: no wrap
      expect(new Set(pills.map((box) => box.height)).size).toBe(1); // one height in the row
      // …and the chip token in both languages (an Amharic pill sized by its text would be taller).
      const chipH = await page.evaluate(() =>
        Math.round(
          parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--chip-h")),
        ),
      );
      expect(pills[0]!.height).toBe(chipH);
      // The row itself scrolls (it holds more than the screen), from one edge of the screen to the other (review D3).
      const row = await group.evaluate((element) => {
        const box = element.getBoundingClientRect();
        return {
          overflowX: getComputedStyle(element).overflowX,
          overflows: element.scrollWidth > element.clientWidth,
          left: Math.round(box.left),
          right: Math.round(box.right),
          width: window.innerWidth,
        };
      });
      expect(row.overflowX).toMatch(/auto|scroll/);
      expect(row.overflows).toBe(true);
      expect(row.left).toBe(0);
      expect(row.right).toBe(row.width);
      // The last chip can be reached and lands whole on the screen, inside the row's side padding.
      const last = group.getByRole("button").last();
      await last.scrollIntoViewIfNeeded();
      const end = await last.locator("[data-pill]").evaluate((pill) => {
        const box = pill.getBoundingClientRect();
        return { left: box.left, right: box.right, width: window.innerWidth };
      });
      expect(end.left).toBeGreaterThanOrEqual(0);
      expect(end.right).toBeLessThanOrEqual(end.width);
    });

    test(`the cards' actions stay on one line (${locale}; review D2)`, async ({
      page,
      request,
    }, testInfo) => {
      await liveLobby(page, request, testInfo);
      await presetLocale(page, locale);
      await page.goto("/drops/");
      await settled(page, locale);
      // Each card's action (the link that names its card) is the button's own height: a second line would grow it.
      const actions = await page.locator("article a[aria-describedby]").evaluateAll((links) =>
        links.map((link) => ({
          label: link.textContent ?? "",
          height: Math.round(link.getBoundingClientRect().height),
          minHeight: Math.round(parseFloat(getComputedStyle(link).minHeight)),
        })),
      );
      expect(actions.length).toBeGreaterThanOrEqual(2);
      for (const action of actions)
        expect(action, action.label).toMatchObject({ height: action.minHeight });
    });
  });
}
