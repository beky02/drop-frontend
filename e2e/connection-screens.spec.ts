import type { APIRequestContext, Page, TestInfo } from "@playwright/test";
import type {} from "../packages/api/src/mocks/browser";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import { SAMPLE_PHASES, liveStory } from "../packages/live/src/testing/index";
import { checkScreen } from "./check-screen";
import { codeOf } from "./codes";
import { openDetail } from "./detail";
import { expect, screenUse, test } from "./fixtures";
import { fakeLive, liveView, scopeFor, useLiveScope } from "./live";
import { LOCALES, MESSAGES, presetLocale, type Locale } from "./routes";
import { WAIT_DROP, openWait, youBefore } from "./wait-room";
import { holdRequests } from "./welcome";

// F43b (F43's scenarios 9–12): connection loss on the screens that follow a drop live but aren't the room — the
// waiting room, Detail, Home's live cards and You're in — end to end on the fake live server. The socket is cut
// (reconnects refused, the connection dropped, or the device offline) until the test ends the outage; meanwhile the
// server's state changes (the socket's `sub` reply and the mock's REST db), and no screen may show a running clock,
// "started" or "ended" without the server's word, not even for a moment; on reconnect each catches up from the server's
// fresh answer. My drops' overdue rule (the live clock only while live) is pinned by its unit tests
// (`my-drops.test.tsx`: "…the socket goes silent and its held deadline passes: Bid back stays", "…the live clock
// reached 0:00…": F12c L1, F12d L1; plan D10).

const { galaxy, lgTv } = FIXTURE_IDS;
const BY_CODE = (path: string) => new RegExp(`${path}/\\?code=DR-[0-9A-Z]{5}$`);
type Live = ReturnType<typeof fakeLive>;

/** The drop's live connection, as the app's live client holds it. */
const connection = (page: Page, dropId: string) =>
  liveView(page, dropId).then((view) => view.connection);

/**
 * Cut the socket until `restore`: every new connection refused, the open one dropped; resolves once the client knows.
 * The client calls a connection stale after its own silence rule (3 s plus the ping cadence's slack: up to 6 s for an
 * idle drop before its start).
 */
async function cut(page: Page, live: Live, dropId: string) {
  await live.refuse(60_000);
  await live.drop();
  await expect.poll(() => connection(page, dropId), { timeout: 10_000 }).not.toBe("live");
}

/** The outage is over: the client's next attempt connects (its backoff decides when). */
const restore = (live: Live) => live.refuse(0);

/** The client is live again (a new socket's `sub` answered). */
const backLive = (page: Page, dropId: string) =>
  expect.poll(() => connection(page, dropId), { timeout: 25_000 }).toBe("live");

/**
 * Every other page the browser shows from now on, the router's replaces included: a screen that left and came back
 * counts; the same page with another query (`?id=` → `?code=`) doesn't.
 */
function pathsFrom(page: Page): string[] {
  const start = new URL(page.url()).pathname;
  const paths: string[] = [];
  page.on("framenavigated", (frame) => {
    const path = new URL(frame.url()).pathname;
    if (frame === page.mainFrame() && path !== start) paths.push(path);
  });
  return paths;
}

declare global {
  interface Window {
    __never?: Record<string, boolean>;
  }
}

/** From now on, whether a link or button whose text starts with `text` ever shows, even for a moment. */
async function watchFor(page: Page, text: string) {
  await page.evaluate((text) => {
    const seen = (window.__never ??= {});
    seen[text] = false;
    const look = () => {
      if (seen[text]) return;
      const controls = Array.from(document.querySelectorAll("a, button"));
      if (controls.some((control) => control.textContent?.trim().startsWith(text)))
        seen[text] = true;
    };
    look();
    new MutationObserver(look).observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
    });
  }, text);
  return () => page.evaluate((text) => window.__never?.[text] ?? false, text);
}

/** The start's distance: past `cut`'s worst case (page load, the first answer, up to 6 s to see the cut). */
const START_IN_MS = 15_000;

/** Waits until the start has passed by 1.5 s, having checked it was still ahead when the outage began. */
async function passTheStart(startedAtMs: number) {
  expect(Date.now(), "the start must fall inside the outage").toBeLessThan(startedAtMs);
  await new Promise((resolve) => setTimeout(resolve, startedAtMs - Date.now() + 1_500));
}

test.describe("scenario 9: the waiting room", () => {
  test.setTimeout(75_000);

  test("the start passes while cut off: nothing claims it started; the room once LIVE comes on reconnect", async ({
    page,
    request,
  }, testInfo) => {
    const { story, live } = await openWait(page, request, testInfo, "en", {
      startInMs: START_IN_MS,
      messages: (s) => [s.scheduled(-15), youBefore(s, -15)],
    });
    await expect(page.locator("[data-waiting]")).toBeVisible();
    await backLive(page, WAIT_DROP);
    const seen = pathsFrom(page);
    await cut(page, live, WAIT_DROP);
    // Meanwhile the drop starts: every later `sub` gets it running, and REST says LIVE.
    await live.reply(WAIT_DROP, [
      story.snapshot(0, 6, { deadlineAt: story.at(SAMPLE_PHASES[0].resetS) }),
      youBefore(story, 6),
    ]);
    await page.evaluate((id) => {
      window.__dropMocks!.db.drops[id]!.status = "LIVE";
    }, WAIT_DROP);
    await passTheStart(story.startedAtMs);
    // The start has passed while cut off: still the waiting room, nothing that says it started.
    expect(await connection(page, WAIT_DROP)).not.toBe("live");
    expect(seen).toEqual([]); // never left, not even for a moment
    await expect(page.locator("[data-waiting]")).toBeVisible();
    // The countdown reached 0:00 and stops there: the disabled button still says when it starts, nothing more.
    await expect(page.getByRole("button", { name: "Starts in 0:00" })).toBeVisible();
    // On reconnect the server says LIVE: the room.
    await restore(live);
    await expect(page).toHaveURL(BY_CODE("/drop/live"), { timeout: 25_000 });
  });

  for (const locale of LOCALES) {
    test.describe(`in ${locale}`, () => {
      test.use(screenUse(locale));
      test(`conn-wait-moved-${locale}: a start moved during the outage shows the moved banner and the new time on reconnect`, async ({
        page,
        request,
      }, testInfo) => {
        const { story, live } = await openWait(page, request, testInfo, locale);
        await expect(page.locator("[data-waiting]")).toBeVisible();
        await backLive(page, WAIT_DROP);
        await expect(page.locator("[data-moved]")).toHaveCount(0);
        const days = page.locator('[data-box="unitDays"]');
        await expect(days).toHaveCount(0); // 5 h 14 min to go: no days box
        await cut(page, live, WAIT_DROP);
        // Meanwhile an admin moves the start a day on (B25): the socket's snapshot says the new start (it carries no
        // `postponedFromStartAt`), REST says both.
        const newStart = new Date(story.startedAtMs + 86_400_000).toISOString();
        await live.reply(WAIT_DROP, [
          story.scheduled(-60, { startAt: newStart }),
          youBefore(story, -60),
        ]);
        await page.evaluate(
          ({ id, newStart }) => {
            const tv = window.__dropMocks!.db.drops[id]!;
            tv.postponedFromStartAt = tv.startAt;
            tv.startAt = newStart;
            tv.registrationClosesAt = newStart;
          },
          { id: WAIT_DROP, newStart },
        );
        await restore(live);
        await backLive(page, WAIT_DROP);
        await expect(page.locator("[data-moved]")).toBeVisible({ timeout: 10_000 });
        // The new time: a day and 5 h 14 min to go.
        await expect(days).toHaveText("01");
        await expect(page).toHaveURL(BY_CODE("/drop/wait"));
        await checkScreen(page, testInfo, { name: "conn-wait-moved", locale });
      });
    });
  }
});

/** The Galaxy A17's Detail, live and not joined (its lobby), as Selam_42: the fake live server scripted first. */
async function openLiveDetail(
  page: Page,
  request: APIRequestContext,
  testInfo: TestInfo,
  locale: Locale,
) {
  await openDetail(
    page,
    locale,
    { request, testInfo },
    { id: galaxy, setup: "live", socket: "lobby" },
  );
  const live = fakeLive(request, scopeFor(testInfo));
  const clock = page.getByTestId("stage").getByRole("timer");
  await expect(clock.locator("[data-digits]")).toBeVisible();
  return { live, clock };
}

/** The Galaxy's lobby as the server holds it now, its deadline 5 min away (bids moved it on during the outage). */
function freshLobby(seq: number) {
  const story = liveStory({ dropId: galaxy, startedAtMs: Date.now() - 2_200_000 });
  return story.lobby(seq, 2200, { deadlineAt: story.at(2200 + 300) });
}

test.describe("scenario 10: Detail", () => {
  test.setTimeout(90_000);

  for (const locale of LOCALES) {
    test.describe(`in ${locale}`, () => {
      test.use(screenUse(locale));
      test(`conn-detail-stale-${locale}: cut off, the live clock freezes and dims; the server's fresh lobby ticks once live`, async ({
        page,
        request,
      }, testInfo) => {
        const { live, clock } = await openLiveDetail(page, request, testInfo, locale);
        await backLive(page, galaxy);
        await cut(page, live, galaxy);
        await live.reply(galaxy, [freshLobby(3420)]);
        await expect(clock).toHaveAttribute("data-stale", "true");
        const frozen = await clock.textContent();
        await page.waitForTimeout(2_500);
        // TDD §9: never a running clock without the server's word.
        expect(await clock.textContent()).toBe(frozen);
        await checkScreen(page, testInfo, { name: "conn-detail-stale", locale });
        // Still the outage's state when the screen was checked.
        expect(await connection(page, galaxy)).not.toBe("live");
        await expect(clock).toHaveAttribute("data-stale", "true");
        await restore(live);
        await backLive(page, galaxy);
        await expect(clock).not.toHaveAttribute("data-stale", "true");
        // The fresh lobby's clock (about 5:00), never the held deadline's.
        await expect(clock).toHaveText(/^4:\d\d$/, { timeout: 5_000 });
      });
    });
  }

  test("a start during the outage is read fresh on reconnect: Join live comes with the server's word, never before", async ({
    page,
    request,
  }, testInfo) => {
    // The TV, not joined: Detail follows its lifecycle only. It starts 15 s from now.
    await presetLocale(page, "en");
    const scope = scopeFor(testInfo);
    await useLiveScope(page, scope);
    const live = fakeLive(request, scope);
    await live.reset();
    const story = liveStory({ dropId: lgTv, startedAtMs: Date.now() + START_IN_MS });
    const held = await holdRequests(page, `/drops/${lgTv}`);
    await page.goto(`/drop/?code=${codeOf(lgTv)}`);
    await held.held();
    await page.waitForFunction(() => window.__dropMocks?.ready === true);
    await page.evaluate(
      ({ id, startAt }) => {
        const tv = window.__dropMocks!.db.drops[id]!;
        tv.startAt = startAt;
        tv.registrationClosesAt = startAt;
      },
      { id: lgTv, startAt: new Date(story.startedAtMs).toISOString() },
    );
    await held.release();
    const joinLive = page.getByRole("button", { name: /^Join live/ });
    await expect(page.getByRole("button", { name: /^Join ·/ })).toBeVisible();
    await backLive(page, lgTv);
    const joinLiveShown = await watchFor(page, "Join live");
    await cut(page, live, lgTv);
    // Meanwhile it starts: the next `sub` gets its lobby, and REST says LIVE.
    await live.reply(lgTv, [story.lobby(0, 6)]);
    await page.evaluate((id) => {
      window.__dropMocks!.db.drops[id]!.status = "LIVE";
    }, lgTv);
    await passTheStart(story.startedAtMs);
    // The start has passed while cut off: nothing said it was running, not even for a moment.
    expect(await connection(page, lgTv)).not.toBe("live");
    expect(await joinLiveShown()).toBe(false);
    await restore(live);
    await backLive(page, lgTv);
    await expect(joinLive).toBeVisible({ timeout: 10_000 });
  });

  test("a pause and an end during the outage are read fresh on reconnect: the bar follows the server", async ({
    page,
    request,
  }, testInfo) => {
    const { live } = await openLiveDetail(page, request, testInfo, "en");
    await backLive(page, galaxy);
    await cut(page, live, galaxy);
    // Meanwhile the drop pauses: the socket's lobby and REST both say PAUSED.
    const story = liveStory({ dropId: galaxy, startedAtMs: Date.now() - 2_200_000 });
    await live.reply(galaxy, [
      story.lobby(3413, 2200, { status: "PAUSED", pausedAt: story.at(2200) }),
    ]);
    await page.evaluate((id) => {
      window.__dropMocks!.db.drops[id]!.status = "PAUSED";
    }, galaxy);
    await restore(live);
    await backLive(page, galaxy);
    await expect(page.getByText(MESSAGES.en.dropDetail.paused)).toBeVisible({ timeout: 10_000 });
    // And then it ends, cut off again: on reconnect the `sub` gets the ended drop's snapshot (the contract: an ended
    // drop's snapshot goes to anyone, isRegistered false) and REST says CLOSED: the bar offers the result, never before.
    const resultShown = await watchFor(page, MESSAGES.en.dropDetail.seeResult);
    await cut(page, live, galaxy);
    const close = { deadlineAt: story.at(2300), nextPhaseAt: null, isRegistered: false };
    await live.reply(galaxy, [story.snapshot(3414, 2300, { status: "CLOSED", ...close })]);
    await page.evaluate((id) => {
      window.__dropMocks!.db.drops[id]!.status = "CLOSED";
    }, galaxy);
    // While cut off, the server's last word holds: still paused, the result never offered.
    await page.waitForTimeout(3_000);
    expect(await connection(page, galaxy)).not.toBe("live");
    await expect(page.getByText(MESSAGES.en.dropDetail.paused)).toBeVisible();
    expect(await resultShown()).toBe(false);
    await restore(live);
    await backLive(page, galaxy);
    await expect(page.getByRole("link", { name: MESSAGES.en.dropDetail.seeResult })).toBeVisible({
      timeout: 10_000,
    });
  });
});

/** Home with the Galaxy A17 followed live (its lobby): the fake live server scripted before the page loads. */
async function openLiveCards(
  page: Page,
  request: APIRequestContext,
  testInfo: TestInfo,
  locale: Locale,
  path: "/" | "/drops/" = "/",
) {
  await presetLocale(page, locale);
  const scope = scopeFor(testInfo);
  await useLiveScope(page, scope);
  const live = fakeLive(request, scope);
  await live.reset();
  const story = liveStory({ dropId: galaxy, startedAtMs: Date.now() - 2_200_000 });
  await live.reply(galaxy, [story.lobby(3412, 2200)]);
  await page.goto(path);
  // The live clocks (the cards' panels, Your drops' mini clock), not an upcoming drop's countdown to its start: that
  // one is the server's time to a fixed start, and keeps running (plan D2).
  const liveDigits = page.locator("[data-digits]:not([data-unit] > [data-digits])");
  await expect(liveDigits.first()).toBeVisible();
  await backLive(page, galaxy);
  return { live, liveDigits };
}

/** Every live clock on Home holds still for 2 s, and each is the stale one: none still running. */
async function allFrozen(page: Page, liveDigits: ReturnType<Page["locator"]>) {
  const frozen = await liveDigits.allTextContents();
  await page.waitForTimeout(2_000);
  expect(await liveDigits.allTextContents()).toEqual(frozen);
  await expect(page.locator("[data-stale]")).toHaveCount(await liveDigits.count());
}

/** Every live clock on Home shows the fresh lobby's time (about 5:00). */
const allFresh = (liveDigits: ReturnType<Page["locator"]>) =>
  expect
    .poll(async () => (await liveDigits.allTextContents()).every((text) => /^4:\d\d$/.test(text)), {
      timeout: 5_000,
    })
    .toBe(true);

test.describe("scenario 11: Home's live cards", () => {
  test.setTimeout(75_000);

  for (const locale of LOCALES) {
    test.describe(`in ${locale}`, () => {
      test.use(screenUse(locale));
      test(`conn-home-stale-${locale}: cut off, every live clock freezes and dims; the server's fresh lobby ticks once live`, async ({
        page,
        request,
      }, testInfo) => {
        const { live, liveDigits } = await openLiveCards(page, request, testInfo, locale);
        await cut(page, live, galaxy);
        await live.reply(galaxy, [freshLobby(3420)]);
        await expect(page.locator("[data-stale]").first()).toBeVisible();
        await allFrozen(page, liveDigits);
        await checkScreen(page, testInfo, { name: "conn-home-stale", locale });
        expect(await connection(page, galaxy)).not.toBe("live");
        await expect(page.locator("[data-stale]")).toHaveCount(await liveDigits.count());
        await restore(live);
        await backLive(page, galaxy);
        await expect(page.locator("[data-stale]")).toHaveCount(0, { timeout: 5_000 });
        await allFresh(liveDigits);
      });

      test(`conn-home-offline-${locale}: the device offline: the banner over the loaded lists, the live clocks frozen and dimmed; online again, live`, async ({
        page,
        request,
      }, testInfo) => {
        const { live, liveDigits } = await openLiveCards(page, request, testInfo, locale);
        const banner = page.getByText(MESSAGES[locale].states.offTitle);
        await expect(banner).toHaveCount(0);
        await live.refuse(60_000);
        await page.context().setOffline(true);
        await live.drop(); // offline emulation may leave an open socket be: closed as the network would
        await live.reply(galaxy, [freshLobby(3420)]);
        await expect.poll(() => connection(page, galaxy), { timeout: 10_000 }).toBe("offline");
        // The banner over what loaded: the cards stay, their clocks held.
        await expect(banner).toBeVisible();
        await expect(liveDigits.first()).toBeVisible();
        await allFrozen(page, liveDigits);
        await checkScreen(page, testInfo, { name: "conn-home-offline", locale });
        expect(await connection(page, galaxy)).toBe("offline");
        await page.context().setOffline(false);
        await restore(live);
        await backLive(page, galaxy);
        await expect(banner).toHaveCount(0);
        await expect(page.locator("[data-stale]")).toHaveCount(0, { timeout: 5_000 });
        await allFresh(liveDigits);
      });
    });
  }
});

test.describe("scenario 11b: the Drops page's live cards (F43c, F43b S6)", () => {
  test.setTimeout(75_000);

  for (const locale of LOCALES) {
    test.describe(`in ${locale}`, () => {
      test.use(screenUse(locale));
      test(`conn-drops-stale-${locale}: cut off, every live clock freezes and dims; the server's fresh lobby ticks once live`, async ({
        page,
        request,
      }, testInfo) => {
        const { live, liveDigits } = await openLiveCards(
          page,
          request,
          testInfo,
          locale,
          "/drops/",
        );
        await cut(page, live, galaxy);
        await live.reply(galaxy, [freshLobby(3420)]);
        await expect(page.locator("[data-stale]").first()).toBeVisible();
        await allFrozen(page, liveDigits);
        await checkScreen(page, testInfo, { name: "conn-drops-stale", locale });
        expect(await connection(page, galaxy)).not.toBe("live");
        await expect(page.locator("[data-stale]")).toHaveCount(await liveDigits.count());
        await restore(live);
        await backLive(page, galaxy);
        await expect(page.locator("[data-stale]")).toHaveCount(0, { timeout: 5_000 });
        await allFresh(liveDigits);
      });

      test(`conn-drops-offline-${locale}: the device offline: the banner over the loaded lists, the live clocks frozen and dimmed; online again, live`, async ({
        page,
        request,
      }, testInfo) => {
        const { live, liveDigits } = await openLiveCards(
          page,
          request,
          testInfo,
          locale,
          "/drops/",
        );
        const banner = page.getByText(MESSAGES[locale].states.offTitle);
        await expect(banner).toHaveCount(0);
        await live.refuse(60_000);
        await page.context().setOffline(true);
        await live.drop(); // offline emulation may leave an open socket be: closed as the network would
        await live.reply(galaxy, [freshLobby(3420)]);
        await expect.poll(() => connection(page, galaxy), { timeout: 10_000 }).toBe("offline");
        await expect(banner).toBeVisible();
        await expect(liveDigits.first()).toBeVisible();
        await allFrozen(page, liveDigits);
        await checkScreen(page, testInfo, { name: "conn-drops-offline", locale });
        expect(await connection(page, galaxy)).toBe("offline");
        await page.context().setOffline(false);
        await restore(live);
        await backLive(page, galaxy);
        await expect(banner).toHaveCount(0);
        await expect(page.locator("[data-stale]")).toHaveCount(0, { timeout: 5_000 });
        await allFresh(liveDigits);
      });
    });
  }
});

test.describe("scenario 12: You're in", () => {
  test.setTimeout(75_000);

  test("the drop starts during the outage: the room on reconnect, nothing claiming it before", async ({
    page,
    request,
  }, testInfo) => {
    await presetLocale(page, "en");
    await page.addInitScript(() => window.sessionStorage.setItem("drop.mocks.demo", "off"));
    const scope = scopeFor(testInfo);
    await useLiveScope(page, scope);
    const live = fakeLive(request, scope);
    await live.reset();
    const story = liveStory({ dropId: lgTv, startedAtMs: Date.now() + START_IN_MS });
    await live.reply(lgTv, [story.scheduled(-15), youBefore(story, -15)]);
    // Every read waits (the user's, the drop's and its `me`): the registration and the start are set before any answers.
    const held = await holdRequests(page, "");
    await page.goto(`/drop/joined/?code=${codeOf(lgTv)}`);
    await held.held();
    await page.waitForFunction(() => window.__dropMocks?.ready === true);
    await page.evaluate(
      ({ id, startAt }) => {
        const db = window.__dropMocks!.db;
        const tv = db.drops[id]!;
        tv.startAt = startAt;
        tv.registrationClosesAt = startAt;
        db.myDrops[id] = {
          registeredAt: new Date().toISOString(),
          entryPaidSantim: tv.entryFeeSantim,
          bidsUsed: 0,
          spentSantim: tv.entryFeeSantim,
        };
      },
      { id: lgTv, startAt: new Date(story.startedAtMs).toISOString() },
    );
    await held.release();
    await expect(page).toHaveURL(BY_CODE("/drop/joined"));
    await backLive(page, lgTv);
    const seen = pathsFrom(page);
    await cut(page, live, lgTv);
    await live.reply(lgTv, [
      story.snapshot(0, 6, { deadlineAt: story.at(SAMPLE_PHASES[0].resetS) }),
      youBefore(story, 6),
    ]);
    await page.evaluate((id) => {
      window.__dropMocks!.db.drops[id]!.status = "LIVE";
    }, lgTv);
    await passTheStart(story.startedAtMs);
    // The start has passed while cut off: still You're in.
    expect(await connection(page, lgTv)).not.toBe("live");
    expect(seen).toEqual([]); // never left, not even for a moment
    await expect(page).toHaveURL(BY_CODE("/drop/joined"));
    // On reconnect the server says LIVE: the room.
    await restore(live);
    await expect(page).toHaveURL(BY_CODE("/drop/live"), { timeout: 25_000 });
  });
});

// F43c: the waiting room's 4409 Try again, the room's hook (F43's room 7 for the room).
for (const locale of LOCALES) {
  test.describe(`the waiting room's 4409 in ${locale} (F43c)`, () => {
    test.use(screenUse(locale));
    test(`conn-wait-replaced-retrying-${locale}: no reconnect by itself; Try again offline is heard (busy), and back online it reloads into the waiting room`, async ({
      page,
      request,
    }, testInfo) => {
      test.setTimeout(45_000);
      const c = MESSAGES[locale];
      const { live } = await openWait(page, request, testInfo, locale);
      await expect(page.locator("[data-waiting]")).toBeVisible();
      await live.drop(4409);
      const retry = page.getByRole("button", { name: c.common.tryAgain });
      await expect(retry).toBeVisible({ timeout: 10_000 });
      await expect(page.locator("[data-waiting]")).toHaveCount(0);
      const sockets = (await live.state()).connections.length;
      await page.waitForTimeout(4_000); // past the first backoff steps: still no new socket
      expect((await live.state()).connections.length).toBe(sockets);

      await page.context().setOffline(true);
      await retry.click();
      await expect(page.locator('main button[aria-busy="true"]')).toBeVisible();
      await checkScreen(page, testInfo, { name: "conn-wait-replaced-retrying", locale });
      // Back online, the tap the user made is carried out: a reload, the waiting room on a new socket.
      const reloaded = page.waitForEvent("load", { timeout: 10_000 });
      await page.context().setOffline(false);
      await reloaded;
      await expect(page.locator("[data-waiting]")).toBeVisible({ timeout: 15_000 });
      expect((await live.state()).connections.length).toBeGreaterThan(sockets);
    });
  });
}

/**
 * Holds the chunk that carries the mock telebirr bridge (`import("./mocks")`, the session's first sign-in) until the
 * test lets it fail as the network would: the device offline before the session signed in, without a race.
 */
async function holdTheBridge(page: Page) {
  let release!: () => void;
  const released = new Promise<void>((resolve) => (release = resolve));
  let seen!: () => void;
  const held = new Promise<void>((resolve) => (seen = resolve));
  let first = true;
  await page.route("**/_next/static/chunks/*.js", async (route) => {
    const response = await route.fetch();
    const body = await response.text();
    if (first && body.includes("__dropTelebirr")) {
      first = false;
      seen();
      await released;
      await route.abort("internetdisconnected");
      return;
    }
    await route.fulfill({ response, body });
  });
  return { held, fail: release };
}

// F43c: the session's first sign-in goes offline (F43's follow-up, seen while building room 3).
for (const locale of LOCALES) {
  test.describe(`sign-in offline in ${locale} (F43c)`, () => {
    test.use(screenUse(locale));
    test(`sign-in offline (${locale}): the device offline before the session signed in: the offline state, never "We couldn't sign you in"`, async ({
      page,
    }) => {
      const c = MESSAGES[locale];
      await presetLocale(page, locale);
      const bridge = await holdTheBridge(page);
      await page.goto("/");
      await bridge.held;
      await page.context().setOffline(true);
      bridge.fail();
      await expect(page.getByRole("heading", { level: 1, name: c.states.offTitle })).toBeVisible();
      await expect(page.getByText(c.session.errorTitle)).toHaveCount(0);
      // The screen itself is drawn by session.spec.ts (`session-offline`, checkScreen): here, the way to it. Its console
      // holds the outage's own failures (the assets, the mock worker), so no checkScreen here.
      await expect(page.getByRole("button", { name: c.common.tryAgain })).toBeVisible();
      // Try again while still offline: the offline state again, not the sign-in error.
      await page.getByRole("button", { name: c.common.tryAgain }).click();
      await expect(page.getByRole("heading", { level: 1, name: c.states.offTitle })).toBeVisible();
      await expect(page.getByText(c.session.errorTitle)).toHaveCount(0);
    });
  });
}
