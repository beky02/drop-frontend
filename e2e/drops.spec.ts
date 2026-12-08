import type { APIRequestContext, Page, TestInfo } from "@playwright/test";
import type {} from "../packages/api/src/mocks/browser";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import { liveStory } from "../packages/live/src/testing/index";
import { bridgeIs } from "./auth";
import { checkScreen } from "./check-screen";
import { expect, screenUse, test } from "./fixtures";
import { fakeLive, scopeFor, useLiveScope } from "./live";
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

const DAY = 86_400_000;
const ADDIS = 3 * 3_600_000;
const { galaxy, lgTv } = FIXTURE_IDS;

/** `day` days from today, `hh:mm` in Addis, as an ISO time. */
function addisAt(nowMs: number, day: number, hh: number, mm = 0): string {
  const local = new Date(nowMs + ADDIS);
  const midnight =
    Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) - ADDIS;
  return new Date(midnight + day * DAY + (hh * 60 + mm) * 60_000).toISOString();
}

/**
 * Today's TV: 20:00 Addis while that is 10 minutes ahead or more, else up to 30 minutes from now, held to today's 23:58
 * and at least a minute ahead: still today (and Tonight) until 23:59 Addis (review Q2).
 */
function tonightAt(nowMs: number): string {
  const eight = addisAt(nowMs, 0, 20);
  if (Date.parse(eight) - nowMs >= 10 * 60_000) return eight;
  const lastToday = Date.parse(addisAt(nowMs, 0, 23, 58));
  return new Date(Math.max(nowMs + 60_000, Math.min(nowMs + 30 * 60_000, lastToday))).toISOString();
}

type Extra = {
  id: string;
  code: string;
  name: string;
  startAt: string;
  category: string;
  kit?: [number, string][];
  joined?: boolean;
  price: number;
  players: number;
};

/** The board's week: the TV tonight (joined), then a blender, a phone (joined) and two kits later in the week. */
function boardWeek(nowMs: number): Extra[] {
  return [
    {
      id: "00000000-0000-4000-8000-0000000f9201",
      code: "DR-F92B1",
      name: "Philips blender, 2 L",
      startAt: addisAt(nowMs, 1, 19, 30),
      category: "APPLIANCE",
      price: 950_000,
      players: 640,
    },
    {
      id: "00000000-0000-4000-8000-0000000f9202",
      code: "DR-F92B2",
      name: "Tecno Spark 40, 128 GB",
      startAt: addisAt(nowMs, 3, 20),
      category: "PHONE",
      joined: true,
      price: 1_800_000,
      players: 1120,
    },
    {
      id: "00000000-0000-4000-8000-0000000f9203",
      code: "DR-F92B3",
      name: "Game zone kit",
      startAt: addisAt(nowMs, 4, 20),
      category: "GAMING",
      kit: [
        [2, "TV"],
        [2, "PS5"],
        [4, "Controller"],
      ],
      price: 23_000_000,
      players: 3410,
    },
    {
      id: "00000000-0000-4000-8000-0000000f9204",
      code: "DR-F92B4",
      name: "Barber shop kit",
      startAt: addisAt(nowMs, 6, 20),
      category: "BARBER",
      kit: [
        [2, "Chair"],
        [2, "Clipper set"],
        [1, "Mirror and hair dryer"], // a name too long for a tile's chip: it wraps inside it
      ],
      price: 12_000_000,
      players: 1980,
    },
    {
      // Day 7: past the week, never shown.
      id: "00000000-0000-4000-8000-0000000f9205",
      code: "DR-F92B5",
      name: "Next week's fridge",
      startAt: addisAt(nowMs, 7, 20),
      category: "APPLIANCE",
      price: 4_000_000,
      players: 90,
    },
  ];
}

/** Six more products across days 1–6: 10 later drops, one section per day (plan D3). */
function moreWeek(nowMs: number): Extra[] {
  return [1, 2, 2, 3, 5, 6].map((day, i) => ({
    id: `00000000-0000-4000-8000-0000000f93${String(i).padStart(2, "0")}`,
    code: `DR-F93C${i}`,
    name: `Smart TV ${i + 1}`,
    startAt: addisAt(nowMs, day, 18 + (i % 3)),
    category: "TV",
    price: 6_000_000,
    players: 300 + i * 50,
  }));
}

/**
 * A drop whose start passed but the server hasn't said LIVE: Today, "Starting…", and the heading Today, not Tonight. Its
 * start is today, already passed and before 17:00 Addis at any hour: five minutes ago, held to today's 00:00 and 16:59
 * (review Q1).
 */
function startingWeek(nowMs: number): Extra[] {
  const passed = Math.min(nowMs - 5 * 60_000, Date.parse(addisAt(nowMs, 0, 16, 59)));
  return [
    {
      id: "00000000-0000-4000-8000-0000000f9401",
      code: "DR-F94S1",
      name: "Hisense fridge, 300 L",
      startAt: new Date(Math.max(Date.parse(addisAt(nowMs, 0, 0)), passed)).toISOString(),
      category: "APPLIANCE",
      price: 3_500_000,
      players: 410,
    },
  ];
}

type Setup = {
  extras: Extra[];
  tvAt: string | null;
  tvJoined: boolean;
  galaxyJoined: boolean;
  noDrops: boolean;
};

/** Puts the week in the mock's db (in the page, before the held lists answer). */
function setWeek([{ extras, tvAt, tvJoined, galaxyJoined, noDrops }, ids]: readonly [
  Setup,
  typeof FIXTURE_IDS,
]) {
  const db = window.__dropMocks!.db;
  const tv = db.drops[ids.lgTv]!;
  const template = structuredClone(tv);
  if (tvAt) Object.assign(tv, { startAt: tvAt, registrationClosesAt: tvAt });
  const join = (id: string) => {
    db.myDrops[id] = {
      registeredAt: new Date().toISOString(),
      entryPaidSantim: db.drops[id]!.entryFeeSantim,
      bidsUsed: 0,
      spentSantim: db.drops[id]!.entryFeeSantim,
    };
  };
  if (!galaxyJoined) delete db.myDrops[ids.galaxy];
  if (tvJoined) join(ids.lgTv);
  for (const extra of extras) {
    const slug = extra.name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const image = `https://cdn.drop.test/products/${slug}.svg`;
    db.drops[extra.id] = {
      ...structuredClone(template),
      id: extra.id,
      code: extra.code,
      startAt: extra.startAt,
      registrationClosesAt: extra.startAt,
      registrationOpensAt: new Date(Date.now() - 86_400_000).toISOString(),
      registeredCount: extra.players,
      product: {
        ...structuredClone(template.product),
        name: extra.name,
        category: extra.category as typeof template.product.category,
        referencePriceSantim: extra.price,
        image,
        images: [image],
        imagesSmall: [image],
        imageSmall: image,
        imageMedium: image,
        ...(extra.kit
          ? {
              kind: "KIT" as const,
              items: extra.kit.map(([qty, name]) => ({ qty, name })),
              description: null,
              keyFacts: [],
              highlights: [],
              businessIdeas: [],
            }
          : {}),
      },
    };
    if (extra.joined) join(extra.id);
  }
  if (noDrops) {
    for (const [id, drop] of Object.entries(db.drops)) {
      if (drop.status === "LIVE" || drop.status === "PAUSED" || drop.status === "SCHEDULED")
        delete db.drops[id];
    }
  }
}

/**
 * The test's own fake live scope, answering as drop-backend does: the live Galaxy's sub with its lobby (the card's
 * clock); the TV's, when the user is in it, with the room (its SCHEDULED snapshot and `you`), else nothing (a
 * lifecycle-only sub until it starts).
 */
async function liveLobby(
  page: Page,
  request: APIRequestContext,
  testInfo: TestInfo,
  tv?: { atMs: number; joined: boolean },
) {
  const scope = scopeFor(testInfo);
  await useLiveScope(page, scope);
  const fake = fakeLive(request, scope);
  await fake.reset();
  const story = liveStory({ dropId: galaxy, startedAtMs: Date.now() - 2_200_000 });
  await fake.reply(galaxy, [story.lobby(100, 2200)]);
  if (tv?.joined) {
    const room = liveStory({ dropId: lgTv, startedAtMs: tv.atMs });
    const atS = Math.round((Date.now() - tv.atMs) / 1000);
    await fake.reply(lgTv, [room.scheduled(atS), room.you(0, atS, { bidsUsed: 0 })]);
  } else {
    await fake.reply(lgTv, []);
  }
  return fake;
}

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
