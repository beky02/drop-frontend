import { devices, expect as baseExpect, type Locator, type Page } from "@playwright/test";
import type {} from "../packages/api/src/mocks/browser";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import { bridgeIs } from "./auth";
import { checkScreen } from "./check-screen";
import { codeOf } from "./codes";
import { boardWeek, setWeek, tonightAt, type Setup } from "./drops-week";
import { expect, screenUse, test } from "./fixtures";
import { LOCALES, MESSAGES, presetLocale, type Locale } from "./routes";
import { holdRequests } from "./welcome";

// F98: the desktop loading states (the owner, 8 Dec 2026: "the loadings … are for mobile only"). At 1440 and 1024 px in
// en and am, each desktop page's loading moments, held in turn, end in checkScreen() (AC1):
// - the session settling (every request held): the neutral top bar and the page's skeleton, the exported HTML's shape;
// - the desktop chunk loading (the page's chunk held by its content): its skeleton as the lazy boundary's holding;
// - the data loading (the page's reads held, past G1's 3 s): the same shapes drawn by the page, the slow note in its row.
// With JS held back, a 1440 px page has no BottomNav and no phone column (AC2); the main blocks don't move when the
// content lands (AC3, All drops and the drop page). 768 and 360 keep their screens (AC4: the other specs, unchanged).

type Screen = { width: number; height: number };
const WIDTHS: Screen[] = [
  { width: 1440, height: 900 },
  { width: 1024, height: 800 },
];
const WIDE = WIDTHS[0]!;

/** A laptop's browser: no touch, a mouse, the window at `screen` (Desktop Chrome's agent; the project's browser). */
const desktopAt = (screen: Screen) =>
  ({
    userAgent: devices["Desktop Chrome"].userAgent,
    viewport: screen,
    screen,
    deviceScaleFactor: 1,
    isMobile: false,
    hasTouch: false,
  }) as const;

/** Each desktop chunk by a mark only its own code carries (a JSX attribute of its page or the bar). */
const CHUNK = {
  home: "data-desktop-home",
  drops: "data-desktop-drops",
  drop: "data-desktop-detail",
  bar: "data-desktop-bar",
} as const;

// A chunk the page asks for once MSW's service worker controls it (the signed-in Home's, the drop page's: after the sign-in
// or the drop's read) is fetched by the worker, which a page's route never sees: Playwright's flag routes the worker's
// requests through the context too. This file only: set before its tests, restored after.
const SW_EVENTS = "PW_EXPERIMENTAL_SERVICE_WORKER_NETWORK_EVENTS";
let swEventsBefore: string | undefined;
test.beforeAll(() => {
  swEventsBefore = process.env[SW_EVENTS];
  process.env[SW_EVENTS] = "1";
});
test.afterAll(() => {
  if (swEventsBefore === undefined) delete process.env[SW_EVENTS];
  else process.env[SW_EVENTS] = swEventsBefore;
});

/** Holds every script chunk whose code carries one of `marks` until released: a desktop chunk still on its way. */
async function holdChunks(page: Page, marks: string[]) {
  let open!: () => void;
  const gate = new Promise<void>((resolve) => (open = resolve));
  let held = 0;
  await page.context().route(/\/_next\/static\/chunks\/.+\.js(\?.*)?$/, async (route) => {
    const response = await route.fetch();
    const body = await response.text();
    if (marks.some((mark) => body.includes(mark))) {
      held += 1;
      await gate;
    }
    await route.fulfill({ response, body });
  });
  return {
    held: () => baseExpect.poll(() => held, { timeout: 15_000 }).toBeGreaterThan(0),
    release: () => open(),
  };
}

const LGTV = codeOf(FIXTURE_IDS.lgTv);
const PATH = { home: "/", drops: "/drops/", drop: `/drop/?code=${LGTV}` } as const;
type PageName = keyof typeof PATH;

type Moment = "settling" | "chunk" | "data";
type Case = { page: PageName; moment: Moment; signedIn: boolean; skeleton: string };

const CASES: Case[] = [
  { page: "home", moment: "settling", signedIn: true, skeleton: '[data-desktop-skeleton="home"]' },
  { page: "home", moment: "chunk", signedIn: false, skeleton: '[data-desktop-skeleton="home"]' },
  { page: "home", moment: "data", signedIn: false, skeleton: "[data-card-row-skeleton]" },
  {
    page: "home",
    moment: "chunk",
    signedIn: true,
    skeleton: '[data-desktop-skeleton="home-signed-in"]',
  },
  { page: "home", moment: "data", signedIn: true, skeleton: "[data-wide-skeleton]" },
  {
    page: "drops",
    moment: "settling",
    signedIn: true,
    skeleton: '[data-desktop-skeleton="drops"]',
  },
  { page: "drops", moment: "chunk", signedIn: true, skeleton: '[data-desktop-skeleton="drops"]' },
  { page: "drops", moment: "data", signedIn: true, skeleton: "[data-main-skeleton]" },
  { page: "drop", moment: "settling", signedIn: true, skeleton: '[data-desktop-skeleton="drop"]' },
  { page: "drop", moment: "chunk", signedIn: false, skeleton: '[data-desktop-skeleton="drop"]' },
  { page: "drop", moment: "data", signedIn: false, skeleton: '[data-desktop-skeleton="drop"]' },
];

const nameOf = ({ page, moment, signedIn }: Case) =>
  `desktop-loading-${page === "home" ? (signedIn && moment !== "settling" ? "signed" : "home") : page}-${moment}`;

/** The reads a page's data moment holds: the lists (Home, All drops), the drop by its code (the drop page). */
const READ: Record<PageName, string> = {
  home: "/drops",
  drops: "/drops",
  drop: `/by-code/${LGTV}`,
};

async function reach(page: Page, locale: Locale, c: Case) {
  await presetLocale(page, locale);
  if (!c.signedIn) await bridgeIs(page, "outside");
  if (c.moment === "settling") {
    // Every request held: the sign-in can't answer, so the session never settles. The page's chunk held too: the
    // exported HTML's shape, whichever lands first.
    await holdChunks(page, [CHUNK[c.page]]);
    const held = await holdRequests(page, "");
    await page.goto(PATH[c.page]);
    await held.held();
    // The neutral bar from 1024 px: the mark and grey pills, never a guest's Sign in or a player's wallet.
    await expect(page.locator("[data-bar-skeleton]")).toBeVisible();
    await expect(page.locator("header[data-desktop-bar]")).toHaveCount(0);
  } else if (c.moment === "chunk") {
    const chunks = await holdChunks(page, [CHUNK[c.page]]);
    await page.goto(PATH[c.page]);
    await chunks.held();
  } else {
    const held = await holdRequests(page, READ[c.page]);
    await page.goto(PATH[c.page]);
    await held.held();
    // Desktop only: the page's own loading parts, from its chunk (the drop page draws its skeleton before its chunk).
    if (c.page !== "drop") await expect(page.locator(`[${CHUNK[c.page]}]`)).toBeVisible();
    // G1's slow note after 3 s, in its heading row.
    await expect(page.locator("[data-slow-note]:visible")).toHaveText(
      MESSAGES[locale].states.loadingSlow,
      { timeout: 8_000 },
    );
  }
  await expect(page.locator(c.skeleton).filter({ visible: true }).first()).toBeVisible();
  // No phone at desktop width: no BottomNav, no phone loading.
  await expect(page.locator('[data-shell="nav"]')).toBeHidden();
  await expect(
    page.locator('main.max-w-md:visible, [aria-busy="true"] [data-skeleton]:visible'),
  ).toHaveCount(0);
}

for (const locale of LOCALES) {
  for (const screen of WIDTHS) {
    test.describe(`desktop loading at ${screen.width} in ${locale} (F98 AC1)`, () => {
      test.use({ ...desktopAt(screen), ...screenUse(locale) });
      for (const c of CASES) {
        const name = nameOf(c);
        test(`${name}-${screen.width}-${locale}`, async ({ page }, testInfo) => {
          await reach(page, locale, c);
          await checkScreen(page, testInfo, { name: `${name}-${screen.width}`, locale, screen });
        });
      }
    });
  }
}

test.describe("JS held back: the exported HTML at 1440 (F98 AC2)", () => {
  test.use({ ...desktopAt(WIDE), ...screenUse("en"), javaScriptEnabled: false });
  for (const [name, path, skeleton] of [
    ["home", PATH.home, '[data-desktop-skeleton="home"]'],
    ["drops", PATH.drops, '[data-desktop-skeleton="drops"]'],
    ["drop", PATH.drop, '[data-desktop-skeleton="drop"]'],
  ] as const) {
    test(`${name}: no BottomNav, no 480 px column, the desktop skeleton and the neutral bar`, async ({
      page,
    }, testInfo) => {
      await page.goto(path);
      await expect(page.locator(skeleton)).toBeVisible();
      await expect(page.locator("[data-bar-skeleton]")).toBeVisible();
      await expect(page.locator('[data-shell="nav"]')).toBeHidden();
      // The page box fills the window; nothing visible outside the desktop skeleton is the phone's 480 px column or its
      // 448 px page (the drop page's panel is 480 px wide by the board: 1,200 − 680 − 40).
      const shell = await page.locator("[data-shell-page]").evaluate((el) => {
        const column = el.parentElement!.getBoundingClientRect();
        const narrow = [...document.querySelectorAll("body *")].filter((node) => {
          if (node.closest("[data-desktop-skeleton]")) return false;
          const box = node.getBoundingClientRect();
          return box.height > 0 && (Math.round(box.width) === 480 || Math.round(box.width) === 448);
        }).length;
        return { width: Math.round(column.width), narrow };
      });
      expect(shell).toEqual({ width: 1440, narrow: 0 });
      // The content box: 1,200 px, centred.
      const wrap = await page.locator(`${skeleton} main`).boundingBox();
      expect(Math.round(wrap!.width)).toBe(1200);
      expect(Math.round(wrap!.x)).toBe(120);
      // No axe with JS off (it runs in the page): the exported HTML's first paint, attached for the report.
      await testInfo.attach(`desktop-loading-nojs-${name}-1440-en.png`, {
        body: await page.screenshot(),
        contentType: "image/png",
      });
    });
  }
});

/** A box rounded to whole px: [x, y, width]. */
async function at(locator: Locator): Promise<[number, number, number]> {
  const box = await locator.boundingBox();
  if (!box) throw new Error(`no box for ${locator}`);
  return [Math.round(box.x), Math.round(box.y), Math.round(box.width)];
}

/** Within `px` of each other, coordinate by coordinate. */
function near(skeleton: number[], content: number[], px = 4) {
  expect(content.map((value, i) => Math.abs(value - skeleton[i]!) <= px)).toEqual(
    content.map(() => true),
  );
}

for (const screen of WIDTHS) {
  test.describe(`no jump when the content lands at ${screen.width} (F98 AC3)`, () => {
    test.use({ ...desktopAt(screen), ...screenUse("en") });

    test(`All drops: the title, the sidebar, the main column and the first big card stay (${screen.width})`, async ({
      page,
    }) => {
      await bridgeIs(page, "outside");
      const held = await holdRequests(page, "/drops");
      await page.goto(PATH.drops);
      await held.held();
      await page.waitForFunction(() => window.__dropMocks?.ready === true);
      const nowMs = Date.now();
      const setup: Setup = {
        extras: boardWeek(nowMs),
        tvAt: tonightAt(nowMs),
        tvJoined: false,
        galaxyJoined: false,
        noDrops: false,
      };
      await page.evaluate(setWeek, [setup, FIXTURE_IDS] as const);
      // The first paint's skeleton (the same parts the page draws while its lists load).
      const sk = page.locator("[data-desktop-drops]");
      await expect(sk.locator("[data-main-skeleton]")).toBeVisible();
      const before = {
        title: await at(sk.locator("h1")),
        side: await at(sk.locator("[data-sidebar]")),
        filters: await at(sk.locator("[data-sidebar-skeleton]")),
        heading: await at(sk.locator("[data-main-skeleton] > div").first()),
        card: await at(sk.locator("[data-big-skeleton]").first()),
      };
      await held.release();
      await expect(page.locator("[data-main-skeleton]")).toHaveCount(0);
      const content = page.locator("[data-desktop-drops]");
      const after = {
        title: await at(content.locator("h1")),
        side: await at(content.locator("[data-sidebar]")),
        filters: await at(content.getByRole("group", { name: MESSAGES.en.drops.show })),
        heading: await at(content.locator("section h2").first()),
        card: await at(content.locator("article[data-card]").first()),
      };
      near(before.title, after.title);
      near(before.side, after.side);
      near(before.filters, after.filters);
      // The heading row's top and left (its h2 sits in the 40 px row; the row's own box is the skeleton's).
      near(before.heading.slice(0, 1), after.heading.slice(0, 1));
      near(before.card, after.card);
    });

    test(`the drop page: the crumb, the gallery, the stage and the panel stay (${screen.width})`, async ({
      page,
    }) => {
      await bridgeIs(page, "outside");
      const held = await holdRequests(page, READ.drop);
      await page.goto(PATH.drop);
      await held.held();
      const sk = page.locator('[data-desktop-skeleton="drop"]:visible');
      await expect(sk).toBeVisible();
      const before = {
        gallery: await at(sk.locator("[data-gallery-skeleton]")),
        panel: await at(sk.locator("[data-panel-skeleton]")),
      };
      await held.release();
      const content = page.locator("[data-desktop-detail]");
      await expect(content.getByTestId("panel")).toBeVisible();
      const after = {
        gallery: await at(content.getByTestId("gallery")),
        panel: await at(content.getByTestId("panel").locator("> *").first()),
      };
      near(before.gallery, after.gallery);
      near(before.panel, after.panel);
    });
  });
}
