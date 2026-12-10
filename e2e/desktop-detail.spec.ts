import {
  devices,
  expect,
  type APIRequestContext,
  type Page,
  type TestInfo,
} from "@playwright/test";
import type {} from "../packages/api/src/mocks/browser";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import { liveStory } from "../packages/live/src/testing/index";
import { bridgeIs } from "./auth";
import { checkScreen } from "./check-screen";
import { codeOf } from "./codes";
import { screenUse, test } from "./fixtures";
import { fakeLive, scopeFor, useLiveScope } from "./live";
import { LOCALES, MESSAGES, presetLocale, type Locale } from "./routes";
import { holdRequests } from "./welcome";

// F95: the drop and business-kit page on desktop (the owner's boards "Drop detail", "· guest", "· live" and "Business
// kit detail", 1440 px) at 1440, 1280 and 1024 px in en and am, each ending in checkScreen() at its width (the whole
// page); joined, ended and cancelled at 1440; the phone page centred at 768 (AC2). Then, in English at 1440: the sticky
// panel stopping before Coming up next (AC3), the guest's Join opening sign-in (AC4), the code chip, the share menu and
// the viewer from the keyboard (AC5), what isn't there (AC6), the start without a reload (AC7), and the join pop-up:
// centred, focus kept inside, Esc, one key per Pay (AC8) — and the bottom sheet at 360.
// The page's content is detail-mix.spec.ts's board content: the TV's four photos, its description, key facts,
// highlights and specs, two kits coming up, the support chat's link; the kit is the TV made the Game zone starter kit.

type Screen = { width: number; height: number };
const WIDE: Screen = { width: 1440, height: 900 };
const WIDTHS: Screen[] = [WIDE, { width: 1280, height: 900 }, { width: 1024, height: 800 }];
const TABLET: Screen = { width: 768, height: 1024 };

/** A laptop's browser: no touch, a mouse, the window at `screen`. */
const desktopAt = (screen: Screen) =>
  ({
    userAgent: devices["Desktop Chrome"].userAgent,
    viewport: screen,
    screen,
    deviceScaleFactor: 1,
    isMobile: false,
    hasTouch: false,
  }) as const;

const STATES = ["guest", "upcoming", "kit", "live"] as const;
const MORE = ["joined", "ended", "cancelled"] as const;
type State = (typeof STATES)[number] | (typeof MORE)[number];

const { lgTv, galaxy, won } = FIXTURE_IDS;
/** 2,200 s into the Galaxy A17 (the HOT phase). */
const AT = 2200;

/** The board's content on the mock's db (detail-mix.spec.ts's), and the state's own changes. */
function boardContent({ state, ids }: { state: State; ids: typeof FIXTURE_IDS }) {
  const db = window.__dropMocks!.db;
  db.config.support = { ...db.config.support, chatUrl: "https://t.me/drop_support" };
  const tv = db.drops[ids.lgTv]!;
  const photo = (name: string) => `https://cdn.drop.test/products/${name}.svg`;
  // Two kits coming up, a day and two days after the TV.
  [
    ["Game zone kit", "GAMING"],
    ["Barber shop kit", "BARBER"],
  ].forEach(([name, category], i) => {
    const other = `00000000-0000-4000-8000-0000000c0de${i + 1}`;
    const slug = name!.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const startAt = new Date(Date.parse(tv.startAt) + (i + 1) * 86_400_000).toISOString();
    db.drops[other] = {
      ...structuredClone(tv),
      id: other,
      code: `DR-K1T0${i + 1}`,
      startAt,
      registrationClosesAt: startAt,
      product: {
        ...structuredClone(tv.product),
        id: other.replace(/^.{8}/, "c0000000"),
        name: name!,
        category: category as "GAMING",
        referencePriceSantim: i === 0 ? 23_000_000 : 12_000_000,
        image: photo(slug),
        images: [photo(slug)],
        imageSmall: photo(`${slug}-small`),
        imagesSmall: [photo(`${slug}-small`)],
        imageMedium: photo(`${slug}-medium`),
        kind: "KIT",
        items: [
          { qty: 2, name: "Smart TV" },
          { qty: 1, name: "Sound bar" },
        ],
        description: null,
        keyFacts: [],
        highlights: [],
        businessIdeas: [],
      },
    };
  });
  const photos = ["lg-55-tv", "lg-55-tv-side", "lg-55-tv-back", "lg-55-tv-remote"];
  tv.product.images = photos.map(photo);
  tv.product.imagesSmall = photos.map((name) => photo(`${name}-small`));
  if (state === "kit") {
    tv.product = {
      ...tv.product,
      name: "Game zone starter kit",
      category: "GAMING",
      kind: "KIT",
      referencePriceSantim: 23_000_000,
      specs: {},
      image: photo("game-zone-starter-kit"),
      images: [photo("game-zone-starter-kit")],
      imageSmall: photo("game-zone-starter-kit-small"),
      imagesSmall: [photo("game-zone-starter-kit-small")],
      imageMedium: photo("game-zone-starter-kit-medium"),
      items: [
        {
          qty: 2,
          name: '43" Smart TV',
          note: "Full HD, HDMI, wall mount included",
          valueSantim: 7600000,
          imageSmall: photo("smart-tv-43-small"),
        },
        {
          qty: 2,
          name: "PlayStation 5",
          note: "Disc edition, 1 TB",
          valueSantim: 13600000,
          imageSmall: null,
        },
        {
          qty: 4,
          name: "DualSense controller",
          note: "Wireless, rechargeable",
          valueSantim: 1800000,
          imageSmall: null,
        },
      ],
      description:
        "Everything you need to open a small game zone: two big screens, two PlayStation 5 consoles and four controllers. Set it up in a shop or a room and charge players by the hour.",
      keyFacts: [
        { value: "8", label: "items in one prize" },
        { value: "ETB 230k", label: "total value" },
        { value: "3", label: "sockets needed" },
        { value: "3 × 4 m", label: "space" },
      ],
      highlights: [],
      businessIdeas: [
        "Open a game zone with 2 playing stations.",
        "Charge per hour or per match.",
        "Everything arrives together, in one delivery.",
      ],
    };
  }
  if (state === "joined") {
    db.myDrops[ids.lgTv] = {
      registeredAt: new Date().toISOString(),
      entryPaidSantim: tv.entryFeeSantim,
      bidsUsed: 0,
      spentSantim: tv.entryFeeSantim,
    };
  }
  if (state === "cancelled") tv.status = "CANCELLED";
}

/** The drop each state opens. */
const dropOf = (state: State) => (state === "live" ? galaxy : state === "ended" ? won : lgTv);

/** The fake live server: the Galaxy's room for a joined player (its feed, three taps, then `you`). */
async function scriptLive(
  page: Page,
  request: APIRequestContext,
  testInfo: TestInfo,
  state: State,
) {
  const scope = scopeFor(testInfo);
  await useLiveScope(page, scope);
  const live = fakeLive(request, scope);
  await live.reset();
  if (state !== "live") return live;
  const story = liveStory({ dropId: galaxy, startedAtMs: Date.now() - AT * 1000 });
  await live.reply(galaxy, [
    story.snapshot(3411, AT),
    story.you(3411, AT, { bidsUsed: 4, isLeader: false }),
  ]);
  return live;
}

/** Every picture painted: the page scrolled through once, then back to the top; the pointer off every card. */
async function settleImages(page: Page) {
  await page.evaluate(async () => {
    for (let y = 0; y < document.documentElement.scrollHeight; y += window.innerHeight / 2) {
      window.scrollTo(0, y);
      await new Promise((done) => setTimeout(done, 50));
    }
    window.scrollTo(0, 0);
  });
  await page.waitForFunction(() =>
    [...document.images]
      .filter((image) => image.checkVisibility({ visibilityProperty: true }))
      .every((image) => image.complete && image.naturalWidth > 0),
  );
  await page.mouse.move(2, 2);
}

async function reach(
  page: Page,
  request: APIRequestContext,
  testInfo: TestInfo,
  locale: Locale,
  state: State,
) {
  await presetLocale(page, locale);
  if (state === "guest") await bridgeIs(page, "outside");
  await scriptLive(page, request, testInfo, state);
  const id = dropOf(state);
  // Everything held until the mock's db is set up, /config included (its chat link).
  const held = await holdRequests(page, "");
  await page.goto(`/drop/?code=${codeOf(id)}`);
  await held.held();
  await page.waitForFunction(() => window.__dropMocks?.ready === true);
  await page.evaluate(boardContent, { state, ids: FIXTURE_IDS });
  await held.release();
  await expect(page.locator("[data-desktop-detail]")).toBeVisible();
  await expect(page.getByTestId("panel")).toBeVisible();
  if (state === "live") {
    // The room's clock and feed from the fake server's first messages, then the bids left from its `you`.
    await expect(page.getByTestId("live-clock")).toHaveText(/^\d+:\d\d$/, { timeout: 10_000 });
    await expect(page.getByTestId("last-taps").locator("li")).toHaveCount(3);
    await expect(page.getByTestId("cover")).toBeVisible();
  }
  if (id === lgTv)
    await expect(page.getByTestId("next").getByRole("article").first()).toBeVisible();
  await settleImages(page);
}

const box = async (page: Page, selector: string) => (await page.locator(selector).boundingBox())!;

for (const locale of LOCALES) {
  const copy = MESSAGES[locale];

  for (const screen of WIDTHS) {
    test.describe(`The drop page on desktop at ${screen.width} in ${locale} (F95 AC1)`, () => {
      test.use({ ...desktopAt(screen), ...screenUse(locale) });

      for (const state of STATES) {
        test(`desktop-detail-${state}-${screen.width}-${locale}`, async ({
          page,
          request,
        }, testInfo) => {
          await reach(page, request, testInfo, locale, state);
          // The content box: 1,200 px from 1280, 48 px each side below; 680 px content (less at 1024), the panel 380+.
          const wrap = await box(page, "[data-desktop-detail] > div");
          expect(Math.round(wrap.width)).toBe(screen.width >= 1280 ? 1200 : screen.width - 96);
          const gallery = await box(page, "[data-testid=gallery]");
          const panel = await box(page, "[data-testid=panel]");
          expect(Math.round(gallery.width)).toBe(
            screen.width >= 1280 ? 680 : screen.width - 96 - 40 - 380,
          );
          expect(Math.round(panel.x - (gallery.x + gallery.width))).toBe(40);
          expect(Math.round(panel.width)).toBeGreaterThanOrEqual(380);
          // One h1, the panel's name; the breadcrumb's way back to Drops.
          await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
          await expect(
            page
              .locator("[data-desktop-detail]")
              .getByRole("link", { name: copy.common.navDrops, exact: true }),
          ).toHaveAttribute("href", "/drops/");
          // The phone body isn't drawn (no floating bar).
          await expect(page.locator("[data-sticky-action-bar]")).toHaveCount(0);
          if (state === "kit") {
            await expect(page.getByTestId("kit").locator("> ul > li")).toHaveCount(3);
            await expect(page.getByTestId("business")).toBeVisible();
            await expect(page.getByTestId("key-facts").locator("li")).toHaveCount(4);
          }
          if (state === "upcoming" || state === "guest") {
            await expect(page.getByTestId("specs")).toBeVisible();
            await expect(page.getByTestId("highlights")).toBeVisible();
            await expect(page.locator("[data-testid=chip][data-kind=upcoming]")).toBeVisible();
          }
          if (state === "guest") {
            // No live clock for guests, no balance line: the phase-1 line.
            await expect(page.getByTestId("cover")).toHaveText(
              `${copy.drops.freeLookT} ${copy.drops.freeLookB}`,
            );
          }
          // See all only while the drop runs, Share alone before it (spec §6.9, review S2).
          await expect(
            page.getByTestId("panel").getByRole("link", { name: copy.dropMore.seeAll }),
          ).toHaveCount(state === "live" ? 1 : 0);
          if (state === "live") {
            await expect(page.locator("[data-testid=chip][data-kind=live]")).toBeVisible();
            await expect(
              page.getByRole("link", { name: new RegExp(copy.home.backLive) }),
            ).toHaveAttribute("href", `/drop/live/?code=${codeOf(galaxy)}`);
          }
          // Coming up next: 4 across from 1200 px, 3 below (the fourth tile hidden there).
          if (dropOf(state) === lgTv) {
            const tiles = page.getByTestId("next").locator("> ul > li");
            const visible = await tiles.evaluateAll(
              (items) => items.filter((item) => item.checkVisibility()).length,
            );
            expect(visible).toBe(Math.min(screen.width >= 1200 ? 4 : 3, await tiles.count()));
          }
          await checkScreen(page, testInfo, {
            name: `desktop-detail-${state}-${screen.width}`,
            locale,
            screen,
            fullPage: true,
          });
        });
      }
    });
  }

  test.describe(`The drop page on desktop, more states, at 1440 in ${locale} (F95 AC1)`, () => {
    test.use({ ...desktopAt(WIDE), ...screenUse(locale) });

    for (const state of MORE) {
      test(`desktop-detail-${state}-1440-${locale}`, async ({ page, request }, testInfo) => {
        await reach(page, request, testInfo, locale, state);
        if (state === "joined") {
          await expect(page.getByTestId("panel-wait")).toHaveText(copy.dropCard.inSoon);
          await expect(page.getByTestId("panel-wait")).toHaveAttribute(
            "href",
            `/drop/wait/?code=${codeOf(lgTv)}`,
          );
        }
        if (state === "cancelled") {
          await expect(page.getByTestId("ended-banner")).toContainText(copy.home.cancelled);
          await expect(page.getByTestId("ended-banner")).toContainText(copy.dropMore.fairCancelSub);
        }
        if (state === "ended") {
          await expect(page.getByRole("link", { name: copy.dropDetail.seeResult })).toBeVisible();
          // The fixture's winner (D1, Selam_42), by handle only (review Q7).
          await expect(page.getByTestId("ended-banner")).toContainText(
            copy.drops.wonBy.replace("{handle}", "Selam_42"),
          );
          await expect(page.getByTestId("when")).toHaveCount(0);
        }
        if (state === "cancelled") {
          await expect(page.locator("[data-testid=gallery] [data-kind=ended]")).toHaveText(
            copy.home.cancelled,
          );
        }
        // See all only while a drop runs; before it Share alone (spec §6.9, review S2).
        await expect(
          page.getByTestId("panel").getByRole("link", { name: copy.dropMore.seeAll }),
        ).toHaveCount(0);
        await checkScreen(page, testInfo, {
          name: `desktop-detail-${state}-1440`,
          locale,
          screen: WIDE,
          fullPage: true,
        });
      });
    }
  });

  test.describe(`The drop page at 768 in ${locale} (F95 AC2)`, () => {
    test.use({ ...desktopAt(TABLET), ...screenUse(locale) });

    test(`desktop-detail-768-${locale}`, async ({ page, request }, testInfo) => {
      await presetLocale(page, locale);
      await scriptLive(page, request, testInfo, "upcoming");
      await page.goto(`/drop/?code=${codeOf(lgTv)}`);
      await expect(page.getByTestId("when")).toBeVisible();
      // The phone page, centred in its 480 px column; no desktop body.
      await expect(page.locator("[data-desktop-detail]")).toHaveCount(0);
      const column = await box(page, "[data-shell-page]");
      expect(Math.round(column.width)).toBe(480);
      expect(Math.round(column.x)).toBe((768 - 480) / 2);
      await checkScreen(page, testInfo, { name: "desktop-detail-768", locale, screen: TABLET });
    });
  });
}

test.describe("The drop page on desktop: the panel, menus and the join (F95, en, 1440)", () => {
  test.use({ ...desktopAt(WIDE), ...screenUse("en") });
  const copy = MESSAGES.en;

  test("the panel sticks under the top bar and stops before Coming up next (AC3)", async ({
    page,
    request,
  }, testInfo) => {
    await reach(page, request, testInfo, "en", "upcoming");
    const panel = page.getByTestId("panel");
    const next = page.getByTestId("next");
    const height = (await panel.boundingBox())!.height;
    // Part way down: the panel's top at 100 px, or (taller than the window) its foot 24 px above the window's.
    await page.evaluate(() => window.scrollTo(0, 400));
    await expect
      .poll(async () => {
        const top = Math.round((await panel.boundingBox())!.y);
        return top === Math.round(Math.min(100, 900 - height - 24));
      })
      .toBe(true);
    // At the end: it has stopped above Coming up next.
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const end = (await panel.boundingBox())!;
    const nextTop = (await next.boundingBox())!.y;
    expect(end.y + end.height).toBeLessThanOrEqual(nextTop);
    // …having travelled down with its row: its foot on the columns' foot (a panel that never stuck stays at the top).
    const row = (await panel.locator("..").boundingBox())!;
    expect(Math.abs(end.y + end.height - (row.y + row.height))).toBeLessThanOrEqual(2);
  });

  test("a guest's Join · ETB 10 opens sign-in, then this drop's join (AC4)", async ({
    page,
    request,
  }, testInfo) => {
    await reach(page, request, testInfo, "en", "guest");
    const join = page.getByTestId("panel").getByRole("button", { name: /^Join · ETB 10/ });
    await expect(join).toBeVisible();
    await join.click();
    await expect(page.getByRole("dialog")).toBeVisible();
    const url = new URL(page.url());
    expect(url.searchParams.get("sheet")).toBe("signin");
    expect(url.searchParams.get("next")).toBe(`/drop/?code=${codeOf(lgTv)}&sheet=join`);
  });

  test("the code chip copies and says so; the share menu and the viewer work from the keyboard (AC5)", async ({
    page,
    request,
    context,
  }, testInfo) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await reach(page, request, testInfo, "en", "upcoming");
    const panel = page.getByTestId("panel");
    // The code chip.
    await panel
      .getByRole("button", { name: new RegExp(`${copy.dropDetail.code} ${codeOf(lgTv)}`) })
      .click();
    await expect(panel.getByText(copy.dropDetail.codeCopied).first()).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(codeOf(lgTv));
    // The share menu: four items, ↓ moves, Esc closes and gives focus back.
    const share = panel.getByRole("button", { name: copy.dropDetail.share });
    await share.click();
    const menu = page.getByRole("menu");
    await expect(menu.getByRole("menuitem")).toHaveText([
      "Telegram",
      "WhatsApp",
      "Facebook",
      copy.share.copy,
    ]);
    await expect(menu.getByRole("menuitem").first()).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(menu.getByRole("menuitem").nth(1)).toBeFocused();
    await expect(menu.getByRole("menuitem").first()).toHaveAttribute(
      "href",
      /^https:\/\/t\.me\/share\/url\?url=/,
    );
    // The open menu on screen (review D1).
    await checkScreen(page, testInfo, {
      name: "desktop-detail-share-1440",
      locale: "en",
      screen: WIDE,
    });
    await page.keyboard.press("Escape");
    await expect(menu).toHaveCount(0);
    await expect(share).toBeFocused();
    // The viewer: the photo opens it, → steps, Esc closes, focus back on the photo.
    const opener = page.getByRole("button", { name: "View photo 1 full screen" });
    await opener.click();
    const viewer = page.getByRole("dialog", { name: copy.dropDetail.photos });
    await expect(viewer).toBeVisible();
    await page.keyboard.press("ArrowRight");
    await expect(viewer.getByRole("status")).toHaveText("Photo 2");
    await checkScreen(page, testInfo, {
      name: "desktop-detail-viewer-1440",
      locale: "en",
      screen: WIDE,
    });
    await page.keyboard.press("Escape");
    await expect(viewer).toBeHidden();
    await expect(page.getByRole("button", { name: "View photo 2 full screen" })).toBeFocused();
  });

  test("no joiners' avatars, no Condition/Warranty/Delivery, no Remind me, no guest clock (AC6)", async ({
    page,
    request,
  }, testInfo) => {
    await reach(page, request, testInfo, "en", "guest");
    const body = page.locator("[data-desktop-detail]");
    await expect(body.getByText(/Remind me|Condition|Warranty|Delivery/)).toHaveCount(0);
    await expect(page.getByTestId("when").locator("img, [role=img]")).toHaveCount(0);
    await expect(page.getByTestId("live-clock")).toHaveCount(0);
    await expect(page.getByTestId("last-taps")).toHaveCount(0);
    // A live drop for the guest (review S1): LIVE, but no clock on the photo or in the panel, no last taps.
    await page.goto(`/drop/?code=${codeOf(galaxy)}`);
    // reach()'s hold is an init script: this page load has its own, opened at once (the fixtures as they are).
    await page.waitForFunction(() => window.__e2eHold !== undefined);
    await page.evaluate(() => window.__e2eHold!.release());
    const panel = page.getByTestId("panel");
    await expect(panel.getByRole("heading", { level: 1 })).toHaveText(/Galaxy/);
    await expect(page.locator("[data-testid=gallery] [data-kind=live]")).toHaveCount(1); // the status chip alone
    await expect(page.locator("[data-testid=chip]")).toHaveCount(0);
    await expect(page.getByTestId("live-clock")).toHaveCount(0);
    await expect(page.getByTestId("last-taps")).toHaveCount(0);
  });

  test("the start reaches the page without a reload: LIVE, the clock and Join live (AC7)", async ({
    page,
    request,
  }, testInfo) => {
    await presetLocale(page, "en");
    const scope = scopeFor(testInfo);
    await useLiveScope(page, scope);
    const live = fakeLive(request, scope);
    await live.reset();
    const startMs = Date.now() + 60_000;
    const story = liveStory({ dropId: lgTv, startedAtMs: startMs });
    await live.reply(lgTv, [story.scheduled(-60)]);
    const held = await holdRequests(page, "");
    await page.goto(`/drop/?code=${codeOf(lgTv)}`);
    await held.held();
    await page.waitForFunction(() => window.__dropMocks?.ready === true);
    await page.evaluate(
      ({ id, startAt }) => {
        const tv = window.__dropMocks!.db.drops[id]!;
        tv.startAt = startAt;
        tv.registrationClosesAt = startAt;
      },
      { id: lgTv, startAt: new Date(startMs).toISOString() },
    );
    await held.release();
    const panel = page.getByTestId("panel");
    await expect(panel.getByRole("button", { name: /^Join · ETB 10/ })).toBeVisible();
    await expect
      .poll(async () => (await live.state()).subs[lgTv] ?? 0, { timeout: 10_000 })
      .toBeGreaterThan(0);
    const url = page.url();
    // The server's drop is live now, and open to joins: the next read says so, the next sub gets the lobby.
    await page.evaluate((id) => {
      const tv = window.__dropMocks!.db.drops[id]!;
      tv.status = "LIVE";
      tv.joinOpen = true;
    }, lgTv);
    await live.reply(lgTv, [story.lobby(0, 1)]);
    await live.push(story.started());
    await expect(page.locator("[data-testid=gallery] [data-kind=live]").first()).toBeVisible();
    await expect(page.locator("[data-testid=chip][data-kind=live]")).toBeVisible(); // the clock chip too (S7)
    await expect(panel.getByRole("button", { name: /^Join live · ETB 10/ })).toBeVisible();
    await expect(page.getByTestId("live-clock")).toHaveText(/^\d+:\d\d$/, { timeout: 10_000 });
    expect(page.url()).toBe(url);
  });

  test("the join pop-up: centred, focus kept inside, Esc closes, one key per Pay (AC8)", async ({
    page,
    request,
  }, testInfo) => {
    const keys: (string | undefined)[] = [];
    page.on("request", (sent) => {
      if (sent.method() === "POST" && /\/drops\/[^/]+\/registrations$/.test(sent.url()))
        keys.push(sent.headers()["idempotency-key"]);
    });
    await reach(page, request, testInfo, "en", "upcoming");
    const join = page.getByTestId("panel").getByRole("button", { name: /^Join · ETB 10/ });
    await join.click();
    const sheet = page.getByRole("dialog");
    await expect(sheet).toBeVisible();
    const card = (await sheet.locator("> div").last().boundingBox())!;
    expect(Math.round(card.width)).toBe(480);
    expect(Math.abs(card.x + card.width / 2 - 720)).toBeLessThanOrEqual(1);
    expect(card.y).toBeGreaterThan(0);
    expect(card.y + card.height).toBeLessThan(900);
    await checkScreen(page, testInfo, { name: "desktop-join-1440", locale: "en", screen: WIDE });
    // Tab goes round inside the pop-up.
    for (let i = 0; i < 6; i += 1) {
      await page.keyboard.press("Tab");
      expect(await sheet.evaluate((dialog) => dialog.contains(document.activeElement))).toBe(true);
    }
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
    // Open again and Pay: one POST with one key.
    await join.click();
    await expect(sheet).toBeVisible();
    await sheet.getByRole("button", { name: /^Pay/ }).click();
    // From 1024 px You're in is the pop-up's last step over the drop page (F107b).
    await expect(page).toHaveURL(/\/drop\/\?code=[^&]+&sheet=joined$/);
    expect(keys).toHaveLength(1);
    expect(keys[0]).toMatch(/^[0-9a-f-]{36}$/);
  });
});

test.describe("The join pop-up in Amharic (F95 AC8)", () => {
  test.use({ ...desktopAt(WIDE), ...screenUse("am") });

  test("desktop-join-1440-am", async ({ page, request }, testInfo) => {
    await reach(page, request, testInfo, "am", "upcoming");
    await page
      .getByTestId("panel")
      .getByRole("button", { name: /ETB 10/ })
      .click();
    const sheet = page.getByRole("dialog");
    await expect(sheet).toBeVisible();
    const card = (await sheet.locator("> div").last().boundingBox())!;
    expect(Math.round(card.width)).toBe(480);
    await checkScreen(page, testInfo, { name: "desktop-join-1440", locale: "am", screen: WIDE });
  });
});

test.describe("The join sheet at 360 stays a bottom sheet (F95 AC8)", () => {
  test.use(screenUse("en"));

  test("desktop-join-sheet-360-en", async ({ page, request }, testInfo) => {
    await presetLocale(page, "en");
    await scriptLive(page, request, testInfo, "upcoming");
    await page.goto(`/drop/?code=${codeOf(lgTv)}&sheet=join`);
    const sheet = page.getByRole("dialog");
    await expect(sheet).toBeVisible();
    const card = (await sheet.locator("> div").last().boundingBox())!;
    expect(Math.round(card.y + card.height)).toBe(800);
    expect(Math.round(card.width)).toBe(360);
    await checkScreen(page, testInfo, { name: "desktop-join-sheet-360", locale: "en" });
  });
});
