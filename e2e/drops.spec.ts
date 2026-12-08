import type { APIRequestContext, Page, TestInfo } from "@playwright/test";
import type {} from "../packages/api/src/mocks/browser";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import { liveStory } from "../packages/live/src/testing/index";
import { bridgeIs } from "./auth";
import { checkScreen } from "./check-screen";
import {
  boardWeek,
  liveLobby,
  moreWeek,
  setWeek,
  startingWeek,
  tonightAt,
  type Setup,
} from "./drops-week";
import { expect, screenUse, test } from "./fixtures";
import { LOCALES, MESSAGES, presetLocale, type Locale } from "./routes";
import { holdRequests } from "./welcome";

// F92 AC1, AC5, AC6: the Drops tab as the owner's Version B (docs/tasks/F92/design), at 360 × 800 in en and am. Every
// state the plan lists (the board's signed-in, guest, Kits and scrolled views; Today with "Starting…"; the week split
// per day; loading, error, offline, the offline banner, an empty chip, nothing this week), each ending in
// checkScreen(). The week's drops are put in the mock's db at times worked out from the real clock (the fake live
// server's pongs are the app's server time), in Addis days: today's TV at 20:00 when that is still ahead, else soon.

const STATES = [
  "all",
  "guest",
  "kits",
  "scrolled",
  "today",
  "days",
  "loading",
  "error",
  "offline",
  "offline-banner",
  "empty-chip",
  "nothing",
] as const;
type State = (typeof STATES)[number];

const { lgTv } = FIXTURE_IDS;

/** The tab has loaded: the chips (or the nothing line), and the photos near the screen painted. */
async function settled(page: Page, locale: Locale) {
  const copy = MESSAGES[locale].drops;
  await expect(
    page.getByRole("group", { name: copy.filterLabel }).or(page.getByText(copy.nothing)),
  ).toBeVisible();
  await page.waitForFunction(() =>
    [...document.images]
      .filter((image) => image.getBoundingClientRect().top < window.innerHeight * 2)
      .every((image) => image.complete),
  );
}

function setupFor(state: State, nowMs: number): Setup {
  const base: Setup = {
    extras: boardWeek(nowMs),
    tvAt: tonightAt(nowMs),
    tvJoined: true,
    galaxyJoined: false,
    noDrops: false,
  };
  switch (state) {
    case "guest":
      return { ...base, tvJoined: false };
    case "today":
      return { ...base, extras: [...startingWeek(nowMs), ...boardWeek(nowMs)] };
    case "days":
      return { ...base, extras: [...boardWeek(nowMs), ...moreWeek(nowMs)] };
    case "empty-chip":
      return { ...base, extras: boardWeek(nowMs).filter((extra) => !extra.kit) };
    case "nothing":
      return { ...base, extras: [], noDrops: true };
    default:
      return base;
  }
}

async function reach(
  page: Page,
  request: APIRequestContext,
  testInfo: TestInfo,
  locale: Locale,
  state: State,
) {
  const copy = MESSAGES[locale].drops;
  const setup = setupFor(state, Date.now());
  await liveLobby(page, request, testInfo, {
    atMs: Date.parse(setup.tvAt),
    joined: setup.tvJoined && state !== "guest",
  });
  await presetLocale(page, locale);
  if (state === "guest") await bridgeIs(page, "outside");
  if (state === "offline" || state === "error") {
    await page.addInitScript(
      (value) => window.sessionStorage.setItem("drop.mocks", JSON.stringify([value])),
      state === "offline" ? "drops:NETWORK" : "drops:FORBIDDEN",
    );
  }
  const held = await holdRequests(page, "/drops");
  await page.goto(state === "empty-chip" ? "/drops/?type=kit" : "/drops/");
  await held.held();
  if (state === "loading") return;
  await page.evaluate(setWeek, [setup, FIXTURE_IDS] as const);
  await held.release();
  if (state === "offline") {
    await expect(
      page.getByRole("heading", { name: MESSAGES[locale].states.offTitle }),
    ).toBeVisible();
    await page.context().setOffline(true);
    return;
  }
  if (state === "error") {
    await expect(page.getByText(copy.errorBody)).toBeVisible();
    return;
  }
  await settled(page, locale);
  if (state === "offline-banner") {
    // The lists are in; the network goes: the banner over them, the cards stay.
    await page.context().setOffline(true);
    await expect(page.getByText(MESSAGES[locale].states.offTitle)).toBeVisible();
    await expect(page.getByRole("article").first()).toBeVisible();
    return;
  }
  if (state === "kits") {
    await page
      .getByRole("group", { name: copy.filterLabel })
      .getByRole("button", { name: new RegExp(`^${copy.chip.kit}`) })
      .click();
    await expect(page).toHaveURL(/\/drops\/\?type=kit$/);
    await expect(page.getByRole("region", { name: copy.liveNow })).toHaveCount(0);
    await settled(page, locale);
  }
  if (state === "today") {
    // A start already passed, before 17:00: the heading says Today, and the card Starting… (review Q1).
    const today = page.getByRole("region", { name: copy.today, exact: true });
    await expect(today.getByText(copy.starting)).toBeVisible();
  }
  if (state === "days") {
    // Past 8 later drops, one section per day (plan D3): Tomorrow's heading at the top, pinned.
    const tomorrow = page.getByRole("region", { name: MESSAGES[locale].common.dateTomorrow });
    const top = (await tomorrow.boundingBox())!.y;
    await page.mouse.move(180, 400);
    await page.mouse.wheel(0, top + 40);
    await expect(tomorrow.locator("[data-pinned]")).toHaveCount(1);
    await settled(page, locale);
  }
  if (state === "scrolled") {
    // The Later this week heading pinned at the top, its tiles under it (the board's scrolled view).
    const later = page.getByRole("region", { name: copy.later });
    const top = (await later.boundingBox())!.y;
    await page.mouse.move(180, 400);
    await page.mouse.wheel(0, top + 140);
    await expect(later.locator("[data-pinned]")).toHaveCount(1);
    await settled(page, locale);
  }
  // A signed-in live card on screen: its clock from the fake server's first message.
  const live = page.getByRole("region", { name: copy.liveNow });
  if (state !== "guest" && state !== "scrolled" && state !== "days" && (await live.count()) > 0) {
    await expect(live.locator("[data-digits]").first()).toHaveText(/^\d+:\d\d$/, {
      timeout: 10_000,
    });
  }
}

for (const locale of LOCALES) {
  test.describe(`the Drops tab, Version B, in ${locale}`, () => {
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
      await reach(page, request, testInfo, locale, "all");
      const group = page.getByRole("group", { name: MESSAGES[locale].drops.filterLabel });
      // The pills, not their 48 px buttons (always 48 tall): the drawn chip is what must keep one line and height.
      const pills = await group.locator("[data-pill]").evaluateAll((chips) =>
        chips.map((chip) => {
          const box = chip.getBoundingClientRect();
          return { top: Math.round(box.top), height: Math.round(box.height) };
        }),
      );
      expect(pills.length).toBeGreaterThanOrEqual(4);
      expect(new Set(pills.map((box) => box.top)).size).toBe(1);
      expect(new Set(pills.map((box) => box.height)).size).toBe(1);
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
    });

    test(`the big cards' buttons stay on one line (${locale})`, async ({
      page,
      request,
    }, testInfo) => {
      await reach(page, request, testInfo, locale, "all");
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

/** No reminder bell, in any role or text (the owner, 7 Dec: "Build without it"; review S5). */
async function noReminderBell(page: Page) {
  await expect(page.getByText(/remind/i)).toHaveCount(0);
  await expect(page.locator('[aria-label*="emind" i], [title*="emind" i]')).toHaveCount(0);
}

test.describe("who sees what (AC5)", () => {
  test("signed in: Live now's Join strong and alone; every other Join soft; ✓ and You're in; no bell", async ({
    page,
    request,
  }, testInfo) => {
    const copy = MESSAGES.en;
    await reach(page, request, testInfo, "en", "all");
    const strong = page.locator("article .bg-mint");
    await expect(strong).toHaveCount(1);
    await expect(
      page.getByRole("region", { name: copy.drops.liveNow }).locator(".bg-mint"),
    ).toHaveCount(1);
    await expect(page.getByRole("link", { name: copy.dropCard.inSoon })).toBeVisible();
    await expect(page.getByRole("img", { name: copy.home.youreIn })).toHaveCount(1);
    await expect(
      page.getByRole("button", { name: new RegExp(`^${copy.drops.chip.joined}`) }),
    ).toBeVisible();
    await noReminderBell(page);
    // The trust line: every drop in view on /config's defaultDrop.
    await expect(
      page.getByText(/^Every drop: ETB.10 to join, max ETB.168 in total\.$/),
    ).toBeVisible();
  });

  test("guest: no clock, no ✓, no Joined chip, no bell; Join opens the sign-in sheet over this page", async ({
    page,
    request,
  }, testInfo) => {
    const copy = MESSAGES.en;
    await reach(page, request, testInfo, "en", "guest");
    await expect(page.getByText(copy.drops.freeLookT)).toBeVisible();
    await expect(
      page.getByRole("region", { name: copy.drops.liveNow }).locator("[data-digits]"),
    ).toHaveCount(0);
    await expect(page.getByRole("img", { name: copy.home.youreIn })).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: new RegExp(`^${copy.drops.chip.joined}`) }),
    ).toHaveCount(0);
    await expect(page.getByRole("link", { name: /^Notifications/ })).toHaveCount(0);
    await noReminderBell(page);
    await expect(page.locator("article .bg-mint")).toHaveCount(0);
    const tonight = page.getByRole("region", { name: /^(Tonight|Today)$/ });
    await tonight.getByRole("button", { name: /^Join · ETB 10$/ }).click();
    await expect(page).toHaveURL(
      /\/drops\/\?.*sheet=signin.*reason=join.*next=%2Fdrop%2F%3Fcode%3DDR-/,
    );
  });
});

test("a started event moves the Tonight card to Live now with no /drops read (AC6)", async ({
  page,
  request,
}, testInfo) => {
  const copy = MESSAGES.en.drops;
  const fake = await liveLobby(page, request, testInfo);
  await presetLocale(page, "en");
  const held = await holdRequests(page, "/drops");
  await page.goto("/drops/");
  await held.held();
  const nowMs = Date.now();
  await page.evaluate(setWeek, [
    {
      extras: [],
      // A minute and a half from now: today's (the only window it isn't is 23:58:30–24:00 Addis).
      tvAt: new Date(nowMs + 90_000).toISOString(),
      tvJoined: false,
      galaxyJoined: true,
      noDrops: false,
    },
    FIXTURE_IDS,
  ] as const);
  await held.release();
  await settled(page, "en");
  const today = page.getByRole("region", { name: /^(Tonight|Today)$/ });
  await expect(today.getByRole("article")).toHaveCount(1);
  // The TV's card follows its lifecycle: its sub is on the fake server before the event.
  await expect
    .poll(async () => (await fake.state()).subs[lgTv] ?? 0, { timeout: 10_000 })
    .toBeGreaterThan(0);
  const reads = () =>
    page.evaluate(() => window.__dropMocks!.log.filter((row) => row.op === "GET /drops").length);
  const before = await reads();
  await fake.push(liveStory({ dropId: lgTv, startedAtMs: Date.now() }).started());
  await expect(today).toHaveCount(0);
  await expect(page.getByRole("region", { name: copy.liveNow }).getByRole("article")).toHaveCount(
    2,
  );
  await expect(page.getByRole("button", { name: "2 LIVE" })).toBeVisible();
  expect(await reads()).toBe(before);
});
