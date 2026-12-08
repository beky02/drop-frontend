import {
  devices,
  type APIRequestContext,
  type Locator,
  type Page,
  type TestInfo,
} from "@playwright/test";
import type {} from "../packages/api/src/mocks/browser";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import { liveStory } from "../packages/live/src/testing/index";
import { checkScreen } from "./check-screen";
import { expect, screenUse, test } from "./fixtures";
import { addKits } from "./home-kits";
import { fakeLive, scopeFor, useLiveScope } from "./live";
import { LOCALES, MESSAGES, presetLocale, type Locale } from "./routes";
import { holdRequests } from "./welcome";

// F97: the signed-in Home on desktop (the owner's board "Desktop · Home · Next up: outbid") at 1440, 1280 and 1024 px in
// en and am, each state ending in checkScreen() at its width (AC1): the board's page whole and its first screen; Next
// up's states (AC2: outbid as the board, leading, claim, waiting, join, none) with Bid back a link to the live room;
// the lists' G-state; no bell and one strong button (AC5); hover and the pointer (scope 8); the phone signed-in Home in
// the 480 px column at 768 (AC3). The mock build's data, changed while every request is held, with a third upcoming
// drop and two kits; the room's `you` and snapshot from the test's own fake live scope (home-signed-in.spec.ts's way).

type Screen = { width: number; height: number };
const WIDE: Screen = { width: 1440, height: 900 };
const WIDTHS: Screen[] = [WIDE, { width: 1280, height: 900 }, { width: 1024, height: 800 }];
const TABLET: Screen = { width: 768, height: 1024 };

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

const STATES = ["outbid", "leading", "claim", "waiting", "join", "none"] as const;
type State = (typeof STATES)[number];

const AT = 2200;

/** The fake live scope answering Galaxy's sub: the room (snapshot + you) for a drop the player is in, else the lobby. */
async function serveGalaxy(
  page: Page,
  request: APIRequestContext,
  testInfo: TestInfo,
  state: State,
) {
  const scope = scopeFor(testInfo);
  await useLiveScope(page, scope);
  const fake = fakeLive(request, scope);
  await fake.reset();
  const story = liveStory({ dropId: FIXTURE_IDS.galaxy, startedAtMs: Date.now() - AT * 1000 });
  const leading = state === "leading" || state === "claim";
  await fake.reply(
    FIXTURE_IDS.galaxy,
    state === "outbid" || state === "leading" || state === "claim"
      ? [
          story.snapshot(100, AT, { leaderHandle: leading ? "Selam_42" : "Meron_19" }),
          story.you(100, AT, { isLeader: leading }),
        ]
      : [story.lobby(100, AT)],
  );
}

/** A third upcoming drop (the mock has one live, one upcoming), so Starting soon's row is full as the board draws it. */
function addUpcoming() {
  const db = window.__dropMocks!.db;
  const template = Object.values(db.drops).find((drop) => drop.status === "SCHEDULED")!;
  const id = "00000000-0000-4000-8000-0000000f9701";
  const startAt = new Date(Date.parse(template.startAt) + 3 * 3_600_000).toISOString();
  const slug = "hisense-43-tv";
  db.drops[id] = {
    ...structuredClone(template),
    id,
    code: "DR-F9701",
    startAt,
    registrationClosesAt: startAt,
    registeredCount: 640,
    product: {
      ...structuredClone(template.product),
      name: 'Hisense 43" TV',
      referencePriceSantim: 3_800_000,
      image: `https://cdn.drop.test/products/${slug}.svg`,
      images: [`https://cdn.drop.test/products/${slug}.svg`],
      imageSmall: `https://cdn.drop.test/products/${slug}-small.svg`,
      imageMedium: `https://cdn.drop.test/products/${slug}-medium.svg`,
      imagesSmall: [`https://cdn.drop.test/products/${slug}-small.svg`],
    },
  };
}

/** Opens `/` as the mock user in `locale` and brings Next up to `state` (the board's data around it). */
async function reach(
  page: Page,
  request: APIRequestContext,
  testInfo: TestInfo,
  locale: Locale,
  state: State,
  { scenario }: { scenario?: string } = {},
) {
  await serveGalaxy(page, request, testInfo, state);
  await presetLocale(page, locale);
  if (scenario) {
    await page.addInitScript(
      (value) => window.sessionStorage.setItem("drop.mocks", JSON.stringify([value])),
      scenario,
    );
  }
  const held = await holdRequests(page, "");
  await page.goto("/");
  await held.held();
  await page.waitForFunction(() => window.__dropMocks?.ready === true);
  if (state !== "none") {
    await page.evaluate(addUpcoming);
    await page.evaluate(addKits, 2);
  }
  await page.evaluate(
    ({ state, ids }) => {
      const db = window.__dropMocks!.db;
      const join = (id: string) => {
        db.myDrops[id] = {
          registeredAt: new Date().toISOString(),
          entryPaidSantim: db.drops[id]!.entryFeeSantim,
          bidsUsed: 0,
          spentSantim: db.drops[id]!.entryFeeSantim,
        };
      };
      // The mock's won prize ranks above leading and waiting: only the claim state keeps it, on a prize of its own.
      for (const claim of Object.values(db.claims)) {
        if (state !== "claim") claim.status = "DELIVERED";
        else {
          const won = db.drops[claim.dropId]!;
          won.product = { ...won.product, name: "Tecno Spark 30, 256 GB" };
        }
      }
      if (state === "leading" || state === "claim") db.leaders[ids.galaxy] = db.me.handle;
      // In the live drop and one more (the board's "you're in 1 more"; Starting soon's joined card).
      if (state === "outbid" || state === "leading" || state === "claim") join(ids.lgTv);
      if (state === "waiting") {
        // Not in the live drop; the LG TV joined and starting in 10 minutes.
        delete db.myDrops[ids.galaxy];
        db.drops[ids.lgTv]!.startAt = new Date(Date.now() + 10 * 60_000).toISOString();
        join(ids.lgTv);
      }
      if (state === "join") {
        // A first visit: in no drop, so Next up is the live drop's Join.
        db.me.onboarding = { dropJoined: false, checklistHidden: false };
        db.me.stats = { ...db.me.stats, dropsJoined: 0 };
        for (const id of Object.keys(db.myDrops)) delete db.myDrops[id];
      }
      if (state === "none") {
        // Nothing to play and in nothing: no step to show.
        for (const id of Object.keys(db.myDrops)) delete db.myDrops[id];
        for (const [id, drop] of Object.entries(db.drops)) {
          if (["SCHEDULED", "LIVE", "PAUSED"].includes(drop.status)) delete db.drops[id];
        }
      }
    },
    { state, ids: FIXTURE_IDS },
  );
  await held.release();
}

const CARD: Record<State, string | null> = {
  outbid: "next-outbid",
  leading: "next-leading",
  claim: "next-claim",
  waiting: "next-waiting",
  join: "next-join-live",
  none: null,
};

const desktopPage = (page: Page) => page.locator('[data-desktop-home="signed-in"]');
const nextUp = (page: Page) => page.locator('[data-card^="next-"]');
const topBar = (page: Page) => page.locator("header[data-desktop-bar]");

/** The page is in: the wallet pill, Next up's card (its clock from the fake server when live), every picture painted. */
async function settled(page: Page, locale: Locale, state: State) {
  const copy = MESSAGES[locale];
  await expect(desktopPage(page)).toBeVisible({ timeout: 15_000 });
  await expect(
    topBar(page).getByRole("link", { name: new RegExp(`^${copy.common.nav.wallet} ETB`) }),
  ).toBeVisible();
  const card = CARD[state];
  if (card === null) {
    await expect(page.getByRole("region", { name: copy.home.winners })).toBeVisible();
    await expect(nextUp(page)).toHaveCount(0);
  } else {
    await expect(page.locator(`[data-card="${card}"]`)).toBeVisible({ timeout: 15_000 });
    if (state !== "claim") {
      const digits = page.locator(`[data-card="${card}"] [data-digits]`).first();
      await expect(digits).not.toHaveText(/–/, { timeout: 10_000 });
    }
  }
  await settleImages(page);
  // The mouse off the page: no card lifted under it.
  await page.mouse.move(2, 2);
}

/** Every picture shown painted: the page scrolled through once (the cards' lazy pictures), then back to the top. */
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
      .every((image) => image.complete),
  );
}

/** The visible links and buttons on screen with the mint fill (`--c-mint`), by their names. */
async function mintInView(page: Page) {
  return page.evaluate(() => {
    const mint = getComputedStyle(document.documentElement).getPropertyValue("--c-mint").trim();
    const probe = document.createElement("span");
    probe.style.color = mint;
    document.body.append(probe);
    const rgb = getComputedStyle(probe).color;
    probe.remove();
    return [...document.querySelectorAll<HTMLElement>("a[href], button")]
      .filter((el) => {
        const box = el.getBoundingClientRect();
        return (
          el.checkVisibility() &&
          box.bottom > 0 &&
          box.top < window.innerHeight &&
          getComputedStyle(el).backgroundColor === rgb
        );
      })
      .map((el) => el.innerText.replaceAll(" ", " ").trim());
  });
}

/** Text with its no-break spaces as plain ones. */
const nb = (value: string | null) => value?.replaceAll(" ", " ") ?? "";

for (const locale of LOCALES) {
  const copy = MESSAGES[locale];

  for (const screen of WIDTHS) {
    test.describe(`signed-in desktop Home at ${screen.width} in ${locale} (F97 AC1)`, () => {
      test.use({ ...desktopAt(screen), ...screenUse(locale) });

      test(`the board's page, whole (${screen.width}, ${locale})`, async ({
        page,
        request,
      }, testInfo) => {
        await reach(page, request, testInfo, locale, "outbid");
        await settled(page, locale, "outbid");
        // The shell's signed-in bar (Home current, My drops, the wallet), no BottomNav, one "Main" landmark.
        await expect(page.getByRole("navigation", { name: copy.common.navLabel })).toHaveCount(1);
        await expect(
          topBar(page).getByRole("link", { name: copy.common.navHome, exact: true }),
        ).toHaveAttribute("aria-current", "page");
        await expect(
          topBar(page).getByRole("link", { name: copy.common.navMyDrops }),
        ).toBeVisible();
        // The phone header is hidden from 1024 px: one banner.
        await expect(page.getByRole("banner")).toHaveCount(1);
        // The content box: 1,200 px from 1280, 48 px each side below; centred.
        const content = (await page.locator("main").boundingBox())!;
        expect(Math.round(content.width)).toBe(screen.width >= 1280 ? 1200 : screen.width - 96);
        expect(Math.round(content.x)).toBe(Math.round((screen.width - content.width) / 2));
        // The sections in the board's order.
        const titles = await page
          .locator("main section[aria-labelledby]")
          .evaluateAll((all) =>
            all.map(
              (section) =>
                document.getElementById(section.getAttribute("aria-labelledby")!)?.textContent,
            ),
          );
        expect(titles).toEqual([
          copy.home.soon,
          copy.home.kits.title,
          copy.home.voteT,
          copy.home.winners,
        ]);
        // Starting soon: three cards in one row, inside the content box.
        const row = await page
          .getByRole("region", { name: copy.home.soon })
          .locator("article[data-card]")
          .evaluateAll((all) =>
            all.map((card) => card.getBoundingClientRect().toJSON() as DOMRect),
          );
        expect(row).toHaveLength(3);
        expect(new Set(row.map((box) => Math.round(box.top))).size, "one row").toBe(1);
        for (const box of row) {
          expect(box.left).toBeGreaterThanOrEqual(content.x - 0.5);
          expect(box.right).toBeLessThanOrEqual(content.x + content.width + 0.5);
        }
        // Next up's card spans the content box; its button column on the right.
        const card = (await nextUp(page).boundingBox())!;
        expect(Math.round(card.width)).toBe(Math.round(content.width));
        // Nothing in a card runs past its edges (the kit's date line did at 1024 on one line); a clipped box is the
        // design's own truncation, left out.
        const spills = await page.locator("main article[data-card]").evaluateAll((cards) =>
          cards.flatMap((card) => {
            const edge = card.getBoundingClientRect();
            const clipped = (node: Element) => {
              for (let at: Element | null = node; at && at !== card; at = at.parentElement) {
                if (getComputedStyle(at).overflow !== "visible") return true;
              }
              return false;
            };
            // The text itself, not its box: a `min-w-0` flex item shrinks while its one-line text runs on.
            const texts: Text[] = [];
            const walk = document.createTreeWalker(card, NodeFilter.SHOW_TEXT);
            for (let node = walk.nextNode(); node; node = walk.nextNode()) {
              if (node.textContent?.trim()) texts.push(node as Text);
            }
            return texts
              .filter((text) => !clipped(text.parentElement!) && text.parentElement !== card)
              .filter((text) => {
                const range = document.createRange();
                range.selectNodeContents(text);
                const box = range.getBoundingClientRect();
                return box.width > 0 && (box.right > edge.right + 1 || box.left < edge.left - 1);
              })
              .map((text) => text.textContent!.trim().slice(0, 40));
          }),
        );
        expect(spills, "inside its card").toEqual([]);
        await checkScreen(page, testInfo, {
          name: `desktop-home-signed-${screen.width}-full`,
          locale,
          screen,
          fullPage: true,
        });
      });
    });
  }

  test.describe(`signed-in desktop Home at 1440 in ${locale} (F97)`, () => {
    test.use({ ...desktopAt(WIDE), ...screenUse(locale) });

    test(`the first screen (${locale})`, async ({ page, request }, testInfo) => {
      await reach(page, request, testInfo, locale, "outbid");
      await settled(page, locale, "outbid");
      await checkScreen(page, testInfo, { name: "desktop-home-signed-1440", locale, screen: WIDE });
    });

    for (const state of STATES.filter((s) => s !== "outbid")) {
      test(`AC2: Next up ${state} (${locale})`, async ({ page, request }, testInfo) => {
        await reach(page, request, testInfo, locale, state);
        await settled(page, locale, state);
        const card = nextUp(page);
        switch (state) {
          case "leading":
            await expect(card.getByRole("heading", { level: 3 })).toHaveText(copy.home.mLead);
            await expect(card.getByRole("link", { name: copy.home.backLive })).toHaveAttribute(
              "href",
              /^\/drop\/live\/\?/,
            );
            await expect(card.getByRole("link", { name: copy.home.nuOpenRoom })).toHaveCount(0);
            break;
          case "claim":
            await expect(card.getByRole("link", { name: copy.home.nuClaim })).toHaveAttribute(
              "href",
              /^\/claim\/\?/,
            );
            break;
          case "waiting":
            await expect(card.getByRole("link", { name: copy.home.nuToWaiting })).toHaveAttribute(
              "href",
              /^\/drop\/wait\/\?/,
            );
            break;
          case "join":
            await expect(page.getByText(copy.home.greetFirst)).toBeVisible();
            expect(nb(await card.getByRole("link", { name: /ETB/ }).textContent())).toMatch(
              /ETB 10$/,
            );
            break;
          case "none":
            await expect(card).toHaveCount(0);
            break;
        }
        await checkScreen(page, testInfo, {
          name: `desktop-home-signed-${state}`,
          locale,
          screen: WIDE,
        });
      });
    }

    test(`AC2: outbid as the board; Bid back and Open the live room go to the live room, never a bid (${locale})`, async ({
      page,
      request,
    }, testInfo) => {
      await reach(page, request, testInfo, locale, "outbid");
      await settled(page, locale, "outbid");
      const card = nextUp(page);
      await expect(card.getByRole("heading", { level: 3 })).toHaveText(
        copy.home.nuOutbid.replace("{handle}", "Meron_19"),
      );
      await expect(card).toContainText(copy.home.nextUp);
      const bidBack = card.getByRole("link", {
        name: new RegExp(copy.home.nuBidBack.split(" {")[0]!),
      });
      expect(nb(await bidBack.textContent())).toMatch(/ETB 10$/);
      const room = card.getByRole("link", { name: copy.home.nuOpenRoom });
      for (const link of [bidBack, room]) {
        await expect(link).toHaveAttribute("href", /^\/drop\/live\/\?/);
        expect(await link.getAttribute("href")).not.toMatch(/sheet=/);
      }
      // Bid back opens the room: no bid request, no sheet (rule 7, O38).
      const writes: string[] = [];
      page.on("request", (sent) => {
        if (sent.method() !== "GET") writes.push(`${sent.method()} ${sent.url()}`);
      });
      await bidBack.click();
      await page.waitForURL(/\/drop\/live\/\?/);
      expect(writes.filter((write) => /\/bids/.test(write))).toEqual([]);
      await expect(page.getByRole("dialog")).toHaveCount(0);
      void testInfo;
    });

    test(`AC5: no bell; a joined drop's ✓ and You're in · waiting room; Bid back the one mint button in view (${locale})`, async ({
      page,
      request,
    }, testInfo) => {
      await reach(page, request, testInfo, locale, "outbid");
      await settled(page, locale, "outbid");
      const soon = page.getByRole("region", { name: copy.home.soon });
      await expect(soon.getByRole("button")).toHaveCount(0);
      await expect(page.locator("main").getByRole("link", { name: /remind/i })).toHaveCount(0);
      const joined = soon.locator('article[data-card="upcoming-joined"]');
      await expect(joined).toContainText(copy.home.mIn);
      await expect(
        joined.getByRole("link", { name: MESSAGES[locale].dropCard.inSoon }),
      ).toBeVisible();
      expect(await mintInView(page)).toEqual([
        expect.stringMatching(new RegExp(`^${copy.home.nuBidBack.split(" {")[0]!}`)),
      ]);
      // Further down: the kits' Join soft too, nothing mint.
      await page
        .getByRole("region", { name: copy.home.kits.title })
        .evaluate((el) => el.scrollIntoView({ block: "start" }));
      await page.mouse.move(2, 2);
      expect(await mintInView(page)).toEqual([]);
      void testInfo;
    });

    test(`scope 8: cards lift, links underline, Bid back darkens; everything clickable has the pointer (${locale})`, async ({
      page,
      request,
    }, testInfo) => {
      await reach(page, request, testInfo, locale, "outbid");
      await settled(page, locale, "outbid");
      const notPointer = await page.evaluate(() =>
        [
          ...document.querySelectorAll<HTMLElement>(
            'main a[href], main button, main [role="button"]',
          ),
        ]
          .filter((el) => el.checkVisibility() && getComputedStyle(el).cursor !== "pointer")
          .map((el) => el.outerHTML.slice(0, 120)),
      );
      expect(notPointer).toEqual([]);
      const card = page.getByRole("region", { name: copy.home.soon }).locator("article").first();
      await card.scrollIntoViewIfNeeded();
      await page.mouse.move(2, 2);
      const rest = await card.evaluate((el) => getComputedStyle(el).boxShadow);
      await card.hover({ position: { x: 20, y: 20 } });
      await expect
        .poll(() =>
          card.evaluate((el) => ({
            lifted: getComputedStyle(el).translate,
            shadow: getComputedStyle(el).boxShadow,
          })),
        )
        .toEqual({
          lifted: locale === "am" ? "none" : "0px -2px",
          shadow: expect.not.stringMatching(rest),
        });
      const room = nextUp(page).getByRole("link", { name: copy.home.nuOpenRoom });
      await room.scrollIntoViewIfNeeded();
      await page.mouse.move(2, 2);
      expect(await room.evaluate((el) => getComputedStyle(el).textDecorationLine)).toBe("none");
      await room.hover();
      await expect
        .poll(() => room.evaluate((el) => getComputedStyle(el).textDecorationLine))
        .toBe("underline");
      const bidBack = nextUp(page).getByRole("link", {
        name: new RegExp(copy.home.nuBidBack.split(" {")[0]!),
      });
      const fill = (target: Locator) =>
        target.evaluate((el) => getComputedStyle(el).backgroundColor);
      await page.mouse.move(2, 2);
      const before = await fill(bidBack);
      await bidBack.hover();
      await expect.poll(() => fill(bidBack)).not.toBe(before);
      void testInfo;
    });

    test(`the lists failed offline: the G-state in the page (${locale})`, async ({
      page,
      request,
    }, testInfo) => {
      await reach(page, request, testInfo, locale, "outbid", { scenario: "drops:NETWORK" });
      await expect(desktopPage(page)).toBeVisible({ timeout: 15_000 });
      await expect(page.getByRole("heading", { name: copy.states.offTitle })).toBeVisible();
      await page.mouse.move(2, 2);
      await checkScreen(page, testInfo, {
        name: "desktop-home-signed-error",
        locale,
        screen: WIDE,
      });
    });
  });

  test.describe(`768 in ${locale}: the phone signed-in Home in the 480 px column (F97 AC3)`, () => {
    test.use({ ...desktopAt(TABLET), ...screenUse(locale) });

    test(`the phone signed-in Home centred at 480 px, its header and BottomNav in the column (${locale})`, async ({
      page,
      request,
    }, testInfo) => {
      await reach(page, request, testInfo, locale, "outbid");
      await expect(page.locator('[data-card="next-outbid"]')).toBeVisible({ timeout: 15_000 });
      await expect(desktopPage(page)).toHaveCount(0);
      await expect(topBar(page)).toHaveCount(0);
      const left = (TABLET.width - 480) / 2;
      for (const part of [
        page.locator("[data-shell=header]").first(),
        page.locator("main"),
        page.locator("[data-shell=nav] > nav"),
      ] as Locator[]) {
        const box = (await part.boundingBox())!;
        expect(Math.round(box.x), "inside the column").toBeGreaterThanOrEqual(left);
        expect(Math.round(box.x + box.width), "inside the column").toBeLessThanOrEqual(left + 480);
      }
      await settleImages(page);
      await page.mouse.move(2, 2);
      await checkScreen(page, testInfo, {
        name: "desktop-home-signed-768",
        locale,
        screen: TABLET,
      });
    });
  });
}
