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

// F43b (F43's scenarios 9–12): connection loss on the screens that follow a drop live but aren't the room — the
// waiting room, Detail, Home's live cards and You're in — end to end on the fake live server. The socket is cut
// (reconnects refused, the connection dropped), the server's state changes meanwhile (the socket's `sub` reply and the
// mock's REST db), and no screen may show a running clock, "started" or "ended" without the server's word; on reconnect
// each catches up from the server's fresh answer. My drops' overdue rule (the live clock only while live) is pinned by
// its unit tests (`my-drops.test.tsx`: "…the socket goes silent and its held deadline passes: Bid back stays", "…the
// live clock reached 0:00…": F12c L1, F12d L1).

const { galaxy, lgTv } = FIXTURE_IDS;
const BY_CODE = (path: string) => new RegExp(`${path}/\\?code=DR-[0-9A-Z]{5}$`);

/** The drop's live connection, as the app's live client holds it. */
const connection = (page: Page, dropId: string) =>
  liveView(page, dropId).then((view) => view.connection);

/**
 * Cut the socket: new connections refused for `ms`, the open one dropped; resolves once the client knows. The client
 * calls a connection stale after its own silence rule (3 s plus the ping cadence's slack: up to 6 s for an idle drop
 * before its start), so `ms` must outlast that.
 */
async function cut(page: Page, live: ReturnType<typeof fakeLive>, dropId: string, ms: number) {
  await live.refuse(ms);
  await live.drop();
  await expect.poll(() => connection(page, dropId), { timeout: 10_000 }).not.toBe("live");
}

declare global {
  interface Window {
    __connHold?: { held: number; release: () => void };
  }
}

/**
 * Requests whose path ends with one of `suffixes` wait until released: welcome.ts's `holdRequests` for several paths
 * behind one gate (You're in reads the drop, its `me` and the user's at once, and all must see the test's db).
 */
async function holdReads(page: Page, suffixes: string[]) {
  await page.addInitScript((suffixes) => {
    const send = window.fetch.bind(window);
    let open!: () => void;
    const gate = new Promise<void>((resolve) => (open = resolve));
    const hold = { held: 0, release: () => open() };
    window.__connHold = hold;
    window.fetch = async (input, init) => {
      const request = new Request(input, init);
      const path = new URL(request.url).pathname;
      if (!suffixes.some((suffix) => path.endsWith(suffix))) return send(request);
      hold.held += 1;
      await gate;
      return send(request);
    };
  }, suffixes);
  return {
    held: () => page.waitForFunction(() => (window.__connHold?.held ?? 0) > 0),
    release: () => page.evaluate(() => window.__connHold!.release()),
  };
}

/** Every path the page shows from now on, the router's replaces included: a screen that left and came back counts. */
function pathsFrom(page: Page): string[] {
  const paths: string[] = [];
  page.on("framenavigated", (frame) => {
    if (frame === page.mainFrame()) paths.push(new URL(frame.url()).pathname);
  });
  return paths;
}

/** The client is live again (the refusal over, a new socket's `sub` answered). */
const backLive = (page: Page, dropId: string) =>
  expect.poll(() => connection(page, dropId), { timeout: 25_000 }).toBe("live");

test.describe("scenario 9: the waiting room", () => {
  test.setTimeout(60_000);

  test("the start passes while cut off: nothing claims it started; the room once LIVE comes on reconnect", async ({
    page,
    request,
  }, testInfo) => {
    const { story, live } = await openWait(page, request, testInfo, "en", {
      startInMs: 3_000,
      messages: (s) => [s.scheduled(-3), youBefore(s, -3)],
    });
    await expect(page.locator("[data-waiting]")).toBeVisible();
    await backLive(page, WAIT_DROP);
    const seen = pathsFrom(page);
    await cut(page, live, WAIT_DROP, 14_000);
    // Meanwhile the drop starts: every later `sub` gets it running, and REST says LIVE.
    await live.reply(WAIT_DROP, [
      story.snapshot(0, 6, { deadlineAt: story.at(SAMPLE_PHASES[0].resetS) }),
      youBefore(story, 6),
    ]);
    await page.evaluate((id) => {
      window.__dropMocks!.db.drops[id]!.status = "LIVE";
    }, WAIT_DROP);
    // The start (3 s after opening) has passed while cut off: still the waiting room, nothing that says it started.
    await page.waitForTimeout(Math.max(0, story.startedAtMs - Date.now()) + 1_500);
    expect(await connection(page, WAIT_DROP)).not.toBe("live");
    expect(seen).toEqual([]); // never left, not even for a moment
    await expect(page.locator("[data-waiting]")).toBeVisible();
    // The countdown reached 0:00 and stops there: the disabled button still says when it starts, nothing more.
    await expect(page.getByRole("button", { name: "Starts in 0:00" })).toBeVisible();
    // On reconnect the server says LIVE: the room.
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
        await cut(page, live, WAIT_DROP, 10_000);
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
        await backLive(page, WAIT_DROP);
        await expect(page.locator("[data-moved]")).toBeVisible({ timeout: 10_000 });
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

test.describe("scenario 10: Detail", () => {
  test.setTimeout(90_000);

  for (const locale of LOCALES) {
    test.describe(`in ${locale}`, () => {
      test.use(screenUse(locale));
      test(`conn-detail-stale-${locale}: cut off, the live clock freezes and dims; it ticks again once live`, async ({
        page,
        request,
      }, testInfo) => {
        const { live, clock } = await openLiveDetail(page, request, testInfo, locale);
        await backLive(page, galaxy);
        await cut(page, live, galaxy, 6_000);
        await expect(clock).toHaveAttribute("data-stale", "true");
        const frozen = await clock.textContent();
        await page.waitForTimeout(2_500);
        // TDD §9: never a running clock without the server's word.
        expect(await clock.textContent()).toBe(frozen);
        await expect(clock).toHaveAttribute("data-stale", "true");
        await checkScreen(page, testInfo, { name: "conn-detail-stale", locale });
        await backLive(page, galaxy);
        await expect(clock).not.toHaveAttribute("data-stale", "true");
        await expect.poll(() => clock.textContent(), { timeout: 5_000 }).not.toBe(frozen);
      });
    });
  }

  test("a start during the outage is read fresh on reconnect: Join live comes with the server's word, never before", async ({
    page,
    request,
  }, testInfo) => {
    // The TV, not joined: Detail follows its lifecycle only. It starts 3 s from now.
    await presetLocale(page, "en");
    const scope = scopeFor(testInfo);
    await useLiveScope(page, scope);
    const live = fakeLive(request, scope);
    await live.reset();
    const story = liveStory({ dropId: lgTv, startedAtMs: Date.now() + 3_000 });
    const held = await holdReads(page, [`/drops/${lgTv}`]);
    await page.goto(`/drop/?code=${codeOf(lgTv)}`);
    await held.held();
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
    await cut(page, live, lgTv, 14_000);
    // Meanwhile it starts: the next `sub` gets its lobby, and REST says LIVE.
    await live.reply(lgTv, [story.lobby(0, 6)]);
    await page.evaluate((id) => {
      window.__dropMocks!.db.drops[id]!.status = "LIVE";
    }, lgTv);
    // The start has passed while cut off: nothing says it is running yet.
    await page.waitForTimeout(Math.max(0, story.startedAtMs - Date.now()) + 1_500);
    expect(await connection(page, lgTv)).not.toBe("live");
    await expect(joinLive).toHaveCount(0);
    await backLive(page, lgTv);
    await expect(joinLive).toBeVisible({ timeout: 10_000 });
  });

  test("a pause and an end during the outage are read fresh on reconnect: the bar follows the server", async ({
    page,
    request,
  }, testInfo) => {
    const { live } = await openLiveDetail(page, request, testInfo, "en");
    await backLive(page, galaxy);
    await cut(page, live, galaxy, 6_000);
    // Meanwhile the drop pauses: the socket's lobby and REST both say PAUSED.
    const story = liveStory({ dropId: galaxy, startedAtMs: Date.now() - 2_200_000 });
    await live.reply(galaxy, [
      story.lobby(3413, 2200, { status: "PAUSED", pausedAt: story.at(2200) }),
    ]);
    await page.evaluate((id) => {
      window.__dropMocks!.db.drops[id]!.status = "PAUSED";
    }, galaxy);
    await backLive(page, galaxy);
    await expect(page.getByText(MESSAGES.en.dropDetail.paused)).toBeVisible({ timeout: 10_000 });
    // And then it ends, cut off again: on reconnect the `sub` gets the ended drop's snapshot (the contract: an ended
    // drop's snapshot goes to anyone, isRegistered false) and REST says CLOSED: the bar offers the result, never before.
    await cut(page, live, galaxy, 10_000);
    const close = { deadlineAt: story.at(2300), nextPhaseAt: null, isRegistered: false };
    await live.reply(galaxy, [story.snapshot(3414, 2300, { status: "CLOSED", ...close })]);
    await page.evaluate((id) => {
      window.__dropMocks!.db.drops[id]!.status = "CLOSED";
    }, galaxy);
    // While cut off, the server's last word holds: still paused, no result.
    expect(await connection(page, galaxy)).not.toBe("live");
    await expect(page.getByText(MESSAGES.en.dropDetail.paused)).toBeVisible();
    await expect(page.getByRole("link", { name: MESSAGES.en.dropDetail.seeResult })).toHaveCount(0);
    await backLive(page, galaxy);
    await expect(page.getByRole("link", { name: MESSAGES.en.dropDetail.seeResult })).toBeVisible({
      timeout: 10_000,
    });
  });
});

/** Home with the Galaxy A17 followed live (its lobby): the fake live server scripted before the page loads. */
async function openLiveHome(
  page: Page,
  request: APIRequestContext,
  testInfo: TestInfo,
  locale: Locale,
) {
  await presetLocale(page, locale);
  const scope = scopeFor(testInfo);
  await useLiveScope(page, scope);
  const live = fakeLive(request, scope);
  await live.reset();
  const story = liveStory({ dropId: galaxy, startedAtMs: Date.now() - 2_200_000 });
  await live.reply(galaxy, [story.lobby(3412, 2200)]);
  await page.goto("/");
  return { live };
}

test.describe("scenario 11: Home's live cards", () => {
  test.setTimeout(60_000);

  for (const locale of LOCALES) {
    test.describe(`in ${locale}`, () => {
      test.use(screenUse(locale));
      test(`conn-home-stale-${locale}: cut off, every live clock freezes and dims; they tick again once live`, async ({
        page,
        request,
      }, testInfo) => {
        const { live } = await openLiveHome(page, request, testInfo, locale);
        // The live clocks (the cards' panels, Your drops' mini clock), not an upcoming drop's countdown to its start:
        // that one is the server's time to a fixed start, and keeps running (plan D2).
        const liveDigits = page.locator("[data-digits]:not([data-unit] > [data-digits])");
        await expect(liveDigits.first()).toBeVisible();
        await backLive(page, galaxy);
        await cut(page, live, galaxy, 6_000);
        await expect(page.locator("[data-stale]").first()).toBeVisible();
        const frozen = await liveDigits.allTextContents();
        await page.waitForTimeout(2_500);
        expect(await liveDigits.allTextContents()).toEqual(frozen);
        // Every live clock on Home is the stale one while cut off: none still running.
        await expect(page.locator("[data-stale]")).toHaveCount(await liveDigits.count());
        await checkScreen(page, testInfo, { name: "conn-home-stale", locale });
        await backLive(page, galaxy);
        await expect(page.locator("[data-stale]")).toHaveCount(0, { timeout: 5_000 });
        await expect
          .poll(() => liveDigits.allTextContents(), { timeout: 5_000 })
          .not.toEqual(frozen);
      });
    });
  }
});

test.describe("scenario 12: You're in", () => {
  test.setTimeout(60_000);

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
    const story = liveStory({ dropId: lgTv, startedAtMs: Date.now() + 3_000 });
    await live.reply(lgTv, [story.scheduled(-3), youBefore(story, -3)]);
    // The user's `/me`, the drop's `/drops/{id}/me` and the drop's own read wait: the registration and the start (3 s
    // away) are set before any answers.
    const held = await holdReads(page, ["/me", `/drops/${lgTv}`]);
    await page.goto(`/drop/joined/?code=${codeOf(lgTv)}`);
    await held.held();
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
    await cut(page, live, lgTv, 14_000);
    await live.reply(lgTv, [
      story.snapshot(0, 6, { deadlineAt: story.at(SAMPLE_PHASES[0].resetS) }),
      youBefore(story, 6),
    ]);
    await page.evaluate((id) => {
      window.__dropMocks!.db.drops[id]!.status = "LIVE";
    }, lgTv);
    // The start (3 s after opening) has passed while cut off: still You're in.
    await page.waitForTimeout(Math.max(0, story.startedAtMs - Date.now()) + 1_500);
    expect(await connection(page, lgTv)).not.toBe("live");
    expect(seen).toEqual([]); // never left, not even for a moment
    await expect(page).toHaveURL(BY_CODE("/drop/joined"));
    // On reconnect the server says LIVE: the room.
    await expect(page).toHaveURL(BY_CODE("/drop/live"), { timeout: 25_000 });
  });
});
