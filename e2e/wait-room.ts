import { codeOf } from "./codes";
import { expect, type APIRequestContext, type Page, type TestInfo } from "@playwright/test";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import type { DropMessage } from "../packages/live/src/drop-state";
import { liveStory, type LiveStory } from "../packages/live/src/testing/index";
import type { Error as ChannelError, You } from "../packages/live/src/ws-types";
import { fakeLive, scopeFor, useLiveScope } from "./live";
import { MESSAGES, presetLocale, type Locale } from "./routes";
import { holdRequests } from "./welcome";

// C5, the waiting room V2 (F29b; B1, F07a, before it), in a mock build: how e2e/wait-room.spec.ts (its states for
// `checkScreen()` and its flow) reaches each state — the plan's Screens and states table. The REST side is the
// browser mock with Selam_42 joined in the LG 55" TV (set while `/me` is held, so the page loads with it); the socket
// is the fake live server, set up per test with `reply`.

export const WAIT_STATES = [
  "ready",
  "short",
  "none",
  "sms-off",
  "postponed",
  "days",
  "checking",
  "ready-error",
  "loading",
  "offline",
  // The room loaded, then the phone lost its network: the offline banner and the countdown dimmed (F66a).
  "went-offline",
  "not-found",
  "error",
  "replaced",
  // A free entry says Free, never "ETB 0" (the owner, 29 Nov 2026; F12c), beside a four-digit balance (F29b D1's guard).
  "free",
] as const;
export type WaitState = (typeof WAIT_STATES)[number];

export const WAIT_DROP = FIXTURE_IDS.lgTv;
const HOUR = 3_600_000;
/** The fixtures' start: 5:14:30 from now. */
const TO_START_MS = (5 * 3600 + 14 * 60 + 30) * 1000;

export interface WaitRoom {
  story: LiveStory;
  live: ReturnType<typeof fakeLive>;
}

/**
 * The user's private state before the start: entry paid, no bids, ETB 75 by default.
 * Today's and the month's spend agree with REST's (the mock's ETB 28 today and ETB 65 this month, plus this entry).
 */
export const youBefore = (story: LiveStory, atS: number, overrides: Partial<You> = {}): You =>
  story.you(0, atS, {
    bidsUsed: 0,
    spentSantim: 1000,
    nextBidNumber: 1,
    nextFeeSantim: 200,
    balanceSantim: 7500,
    isLeader: false,
    todaySpentSantim: 3800,
    monthSpentSantim: 7500,
    ...overrides,
  });

/** The scheduled room the waiting room opens on: the snapshot and, unless `you` is false, the user's `you`. */
const room =
  (startInMs: number, you: Partial<You> | false = {}) =>
  (story: LiveStory): (DropMessage | ChannelError)[] => {
    const atS = -Math.round(startInMs / 1000);
    return you === false
      ? [story.scheduled(atS)]
      : [story.scheduled(atS), youBefore(story, atS, you)];
  };

/** Opens `/drop/wait?code=` for the TV as Selam_42 (joined, ETB 75 left) in `locale`. */
export async function openWait(
  page: Page,
  request: APIRequestContext,
  testInfo: TestInfo,
  locale: Locale,
  {
    startInMs = TO_START_MS,
    messages = room(startInMs),
    scenarios = [],
    smsOn = false,
    hold = "/me",
    stall,
    waitingTopupSantim = 0,
    topups = false,
    free = false,
  }: {
    startInMs?: number;
    messages?: (story: LiveStory) => (DropMessage | ChannelError)[];
    scenarios?: string[];
    smsOn?: boolean;
    /** The request held while the mock is set up (`/me`: the session's and the drop's); another leaves it as is. */
    hold?: string;
    /** Requests to this path never get an answer (the screen's wait for it). */
    stall?: string;
    /** Paid top-ups waiting for room (F07b): they shrink the wallet's `topupRoomSantim` without moving the balance. */
    waitingTopupSantim?: number;
    /** Phase 2's top-ups on (`flags.topup`, hidden in phase 1): Get ready's "Top up ›" opens the sheet (F07b's states). */
    topups?: boolean;
    /** The TV free to enter (F12c): its fee 0, nothing paid. */
    free?: boolean;
  } = {},
): Promise<WaitRoom> {
  await presetLocale(page, locale);
  // As users see it: without the mock build's demo panel (F06e) once the live room opens.
  await page.addInitScript(() => window.sessionStorage.setItem("drop.mocks.demo", "off"));
  if (scenarios.length > 0) {
    await page.addInitScript(
      (value) => window.sessionStorage.setItem("drop.mocks", JSON.stringify(value)),
      scenarios,
    );
  }
  if (topups) {
    // Every `/config` answer says top-ups are on, for the page's life (the page's fetch, as e2e/live-demo's safer play).
    await page.addInitScript(() => {
      const send = window.fetch.bind(window);
      window.fetch = async (input, init) => {
        const request = new Request(input, init);
        const response = await send(request);
        if (!new URL(request.url).pathname.endsWith("/config") || !response.ok) return response;
        const config = (await response.json()) as { flags: Record<string, boolean> };
        config.flags.topup = true;
        return new Response(JSON.stringify(config), {
          status: response.status,
          headers: response.headers,
        });
      };
    });
  }
  const scope = scopeFor(testInfo);
  await useLiveScope(page, scope);
  const live = fakeLive(request, scope);
  await live.reset();
  const story = liveStory({ dropId: WAIT_DROP, startedAtMs: Date.now() + startInMs });
  await live.reply(WAIT_DROP, messages(story));
  if (stall) {
    await page.addInitScript((path) => {
      const send = window.fetch.bind(window);
      window.fetch = (input, init) => {
        const request = new Request(input, init);
        if (new URL(request.url).pathname.endsWith(path)) return new Promise<Response>(() => {});
        return send(request);
      };
    }, stall);
  }
  const held = await holdRequests(page, hold);
  await page.goto(`/drop/wait/?code=${codeOf(WAIT_DROP)}`);
  if (hold !== "/me") return { story, live };
  await held.held();
  await page.waitForFunction(() => window.__dropMocks?.ready === true);
  await page.evaluate(
    ({ id, startAt, smsOn, waitingTopupSantim, free }) => {
      const db = window.__dropMocks!.db;
      const entry = free ? 0 : 1000;
      db.wallet.waitingTopupSantim = waitingTopupSantim;
      db.myDrops[id] = {
        registeredAt: new Date().toISOString(),
        entryPaidSantim: entry,
        bidsUsed: 0,
        spentSantim: entry,
      };
      db.wallet.balanceSantim = 7500;
      // The entry counts toward today's and the month's spend, as `youBefore` says.
      db.me.limits.todaySpentSantim += entry;
      db.me.limits.monthSpentSantim += entry;
      db.me.preferences.smsReminders = smsOn;
      const tv = db.drops[id]!;
      if (free) {
        tv.maxSpendSantim -= tv.entryFeeSantim;
        tv.entryFeeSantim = 0;
      }
      tv.startAt = startAt;
      tv.registrationClosesAt = startAt;
    },
    {
      id: WAIT_DROP,
      startAt: new Date(story.startedAtMs).toISOString(),
      smsOn,
      waitingTopupSantim,
      free,
    },
  );
  await held.release();
  return { story, live };
}

/** Every photo in the viewport has loaded (they come from the mock worker). */
async function photosLoaded(page: Page) {
  await page.waitForFunction(() =>
    [...document.images]
      .filter((image) => image.getBoundingClientRect().top < window.innerHeight)
      .every((image) => image.complete && image.naturalWidth > 0),
  );
}

/** Get ready's "covers N of M" line (F29b D3). */
const cardLine = (page: Page) => page.locator('[data-get-ready] [data-row="cover"] > span').nth(1);

export async function reachWaitState(
  page: Page,
  request: APIRequestContext,
  testInfo: TestInfo,
  locale: Locale,
  state: WaitState,
): Promise<WaitRoom | null> {
  const copy = MESSAGES[locale];
  const open = (options: Parameters<typeof openWait>[4] = {}) =>
    openWait(page, request, testInfo, locale, options);
  // The visible title: the way out's sr-only heading doesn't count (review D1).
  const heading = () =>
    expect(page.getByRole("heading", { level: 1, name: copy.waitingRoom.title })).toBeVisible();
  /** The room whole: the countdown on the server's clock, the people in, Get ready with its numbers. */
  const ready = async () => {
    await heading();
    await expect(
      page.locator('[data-start-boxes]:not([data-start-boxes="placeholder"])'),
    ).toBeVisible();
    await expect(page.locator("[data-when]")).toBeVisible();
    await expect(page.locator('[data-get-ready] [data-row="entry"]')).toBeVisible();
    await expect(page.locator('[data-get-ready] [data-row="cover"]')).toBeVisible();
    await photosLoaded(page);
  };
  switch (state) {
    case "ready":
      // Every bid covered (ETB 200), the SMS reminder on.
      return open({ smsOn: true, messages: room(TO_START_MS, { balanceSantim: 20000 }) }).then(
        async (o) => {
          await ready();
          await expect(page.locator('[data-get-ready] [data-row="sms"]')).toBeVisible();
          return o;
        },
      );
    case "free": {
      const opened = await open({
        free: true,
        smsOn: true,
        // The socket's snapshot is the free drop's too: no entry, the worst case without it.
        messages: (story) => {
          const atS = -Math.round(TO_START_MS / 1000);
          const paid = story.scheduled(atS);
          return [
            story.scheduled(atS, {
              entryFeeSantim: 0,
              maxSpendSantim: paid.maxSpendSantim - paid.entryFeeSantim,
            }),
            youBefore(story, atS, { balanceSantim: 125000, entryPaidSantim: 0, spentSantim: 0 }),
          ];
        },
      });
      await ready();
      await expect(page.locator('[data-get-ready] [data-row="entry"]')).toContainText(
        copy.waitingRoom.entryFree,
      );
      return opened;
    }
    case "short": {
      // ETB 75 covers 7 of 10: the amber line alone (phase 1: no Top up, and some bids covered: no demo line).
      const opened = await open({ smsOn: true });
      await ready();
      await expect(page.locator('[data-row="cover"][data-tone="warn"]')).toBeVisible();
      await expect(page.locator("[data-demo-low]")).toHaveCount(0);
      // Phase 1: no top-up link (`flags.topup` off; review S4).
      await expect(page.getByRole("button", { name: copy.waitingRoom.topup })).toHaveCount(0);
      return opened;
    }
    case "none": {
      // ETB 1 covers no bid: the amber line and the demo line (the owner's answer 3).
      const opened = await open({
        smsOn: true,
        messages: room(TO_START_MS, { balanceSantim: 100 }),
      });
      await ready();
      await expect(page.getByText(copy.waitingRoom.demoLow)).toBeVisible();
      return opened;
    }
    case "sms-off": {
      const opened = await open({ messages: room(TO_START_MS, { balanceSantim: 20000 }) });
      await ready();
      await expect(page.locator('[data-get-ready] [data-row="sms"]')).toHaveCount(0);
      return opened;
    }
    case "postponed": {
      // B25's postpone: two hours later, the entry carried over; the countdown counts to the new start.
      const opened = await open({ smsOn: true });
      await ready();
      await opened.live.push(opened.story.postponed(0, -Math.round(TO_START_MS / 1000), 2 * 3600));
      await expect(page.locator("[data-moved]")).toBeVisible();
      await expect(page.locator("[data-start-boxes]")).toHaveAttribute(
        "data-start-boxes",
        /^7:1[34]:/,
      );
      return opened;
    }
    case "days": {
      const opened = await open({ smsOn: true, startInMs: 2 * 24 * HOUR + 5 * HOUR });
      await ready();
      await expect(page.locator('[data-box="unitDays"]')).toBeVisible();
      return opened;
    }
    case "checking": {
      // No `you`, and the wallet's answer held: the line says it is checking, with no number.
      const opened = await open({ messages: room(TO_START_MS, false), stall: "/wallet" });
      await heading();
      await expect(cardLine(page)).toHaveText(copy.wait.readyChecking);
      await photosLoaded(page);
      return opened;
    }
    case "ready-error": {
      const opened = await open({
        messages: room(TO_START_MS, false),
        scenarios: ["wallet:NETWORK"],
      });
      await heading();
      await expect(cardLine(page)).toHaveText(copy.wait.readyError);
      await photosLoaded(page);
      return opened;
    }
    case "loading": {
      // The user joined (set while `/me` is held); the drop's own read never answers: the loading state (review D1).
      const opened = await open({ stall: `/drops/by-code/${codeOf(WAIT_DROP)}` });
      await heading();
      await expect(page.getByRole("link", { name: copy.common.back })).toBeVisible();
      await expect(page.locator("[data-waiting]")).toHaveCount(0);
      return opened;
    }
    case "went-offline": {
      const opened = await open({
        smsOn: true,
        messages: room(TO_START_MS, { balanceSantim: 20000 }),
      });
      await expect(page.locator("[data-waiting]")).toBeVisible();
      // As the network would: no new socket, and the open one closed (offline emulation may leave it be; review Q8).
      await opened.live.refuse(60_000);
      await page.context().setOffline(true);
      await opened.live.drop();
      await expect(page.getByText(copy.states.offTitle)).toBeVisible();
      await expect(page.locator("[data-start-boxes]")).toHaveAttribute("data-stale", "");
      return opened;
    }
    case "offline": {
      const opened = await open({ scenarios: ["dropByCode:NETWORK"] });
      await expect(page.getByRole("heading", { name: copy.states.offTitle })).toBeVisible();
      return opened;
    }
    case "error": {
      const opened = await open({ scenarios: ["dropByCode:FORBIDDEN"] });
      await expect(page.getByRole("heading", { name: copy.common.errorTitle })).toBeVisible();
      return opened;
    }
    case "not-found":
      await presetLocale(page, locale);
      await page.goto("/drop/wait/?code=DR-ZZZZZ");
      await heading();
      await expect(page.getByRole("heading", { name: copy.detail.notFound })).toBeVisible();
      // The way out is a 48 px target (review D2).
      expect(
        (await page.getByRole("link", { name: copy.states.nextDrops }).boundingBox())!.height,
      ).toBeGreaterThanOrEqual(48);
      return null;
    case "replaced": {
      const opened = await open();
      await ready();
      await opened.live.drop(4409);
      await expect(page.getByRole("heading", { name: copy.common.errorTitle })).toBeVisible();
      return opened;
    }
  }
}
