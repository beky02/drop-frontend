import { expect, type APIRequestContext, type Page, type TestInfo } from "@playwright/test";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import type { DropMessage } from "../packages/live/src/drop-state";
import { liveStory, type LiveStory } from "../packages/live/src/testing/index";
import type { Error as ChannelError, You } from "../packages/live/src/ws-types";
import { fakeLive, scopeFor, useLiveScope } from "./live";
import { MESSAGES, presetLocale, type Locale } from "./routes";
import { holdRequests } from "./welcome";

// B1, the waiting room (F07a), in a mock build: how screens (e2e/screens.spec.ts), axe (e2e/a11y.spec.ts) and the
// flow spec (e2e/wait-room.spec.ts) reach each state — the plan's Screens and states table. The REST side is the
// browser mock with Selam_42 joined in the LG 55" TV (set while `/me` is held, so the page loads with it); the socket
// is the fake live server, set up per test with `reply`.

export const WAIT_STATES = [
  "ready-some",
  "ready-all",
  "ready-none",
  "days",
  "starting",
  "checking",
  "ready-error",
  "sms-on",
  "sms-error",
  "loading",
  "offline",
  "not-found",
  "error",
  "replaced",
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

/** Opens `/drop/wait?id=` for the TV as Selam_42 (joined, ETB 75 left) in `locale`. */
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
  await page.goto(`/drop/wait/?id=${WAIT_DROP}`);
  if (hold !== "/me") return { story, live };
  await held.held();
  await page.waitForFunction(() => window.__dropMocks?.ready === true);
  await page.evaluate(
    ({ id, startAt, smsOn, waitingTopupSantim }) => {
      const db = window.__dropMocks!.db;
      db.wallet.waitingTopupSantim = waitingTopupSantim;
      db.myDrops[id] = {
        registeredAt: new Date().toISOString(),
        entryPaidSantim: 1000,
        bidsUsed: 0,
        spentSantim: 1000,
      };
      db.wallet.balanceSantim = 7500;
      // The entry counts toward today's and the month's spend, as `youBefore` says.
      db.me.limits.todaySpentSantim += 1000;
      db.me.limits.monthSpentSantim += 1000;
      db.me.preferences.smsReminders = smsOn;
      const tv = db.drops[id]!;
      tv.startAt = startAt;
      tv.registrationClosesAt = startAt;
    },
    {
      id: WAIT_DROP,
      startAt: new Date(story.startedAtMs).toISOString(),
      smsOn,
      waitingTopupSantim,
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

const cardLine = (page: Page) => page.locator("[data-readiness] [role='status']");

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
    expect(page.getByRole("heading", { level: 1, name: copy.wait.title })).toBeVisible();
  const ready = async () => {
    await heading();
    await expect(page.locator("[data-readiness] dl")).toBeVisible();
    await expect(page.locator("[data-digits]")).toBeVisible();
    await photosLoaded(page);
  };
  switch (state) {
    case "ready-some":
    case "sms-on": {
      const opened = await open({ smsOn: state === "sms-on" });
      await ready();
      if (state === "sms-on") {
        await expect(page.getByRole("switch", { name: copy.join.sms })).toHaveAttribute(
          "aria-checked",
          "true",
        );
      }
      return opened;
    }
    case "ready-all":
      return open({ messages: room(TO_START_MS, { balanceSantim: 20000 }) }).then(async (o) => {
        await ready();
        return o;
      });
    case "ready-none":
      return open({ messages: room(TO_START_MS, { balanceSantim: 100 }) }).then(async (o) => {
        await ready();
        return o;
      });
    case "days": {
      const opened = await open({ startInMs: 2 * 24 * HOUR + 5 * HOUR });
      await ready();
      await expect(page.locator("[data-days]")).toBeVisible();
      return opened;
    }
    case "starting": {
      const opened = await open({ startInMs: -5_000 });
      await ready();
      await expect(page.locator("[data-digits]")).toHaveText("0:00");
      return opened;
    }
    case "checking": {
      // No `you`, and the wallet's answer held: the card says it is checking, with no number.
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
    case "sms-error": {
      const opened = await open({ scenarios: ["preferences:NETWORK"] });
      await ready();
      await page.getByRole("switch", { name: copy.join.sms }).click();
      await expect(page.getByText(copy.join.smsError)).toBeVisible();
      return opened;
    }
    case "loading": {
      // The user joined (set while `/me` is held); the drop's own read never answers: B1's loading state (review D1).
      const opened = await open({ stall: `/drops/${WAIT_DROP}` });
      await heading();
      await expect(page.getByRole("link", { name: copy.common.back })).toBeVisible();
      await expect(page.locator("[data-waiting]")).toHaveCount(0);
      return opened;
    }
    case "offline": {
      const opened = await open({ scenarios: ["drop:NETWORK"] });
      await expect(page.getByRole("heading", { name: copy.states.offTitle })).toBeVisible();
      return opened;
    }
    case "error": {
      const opened = await open({ scenarios: ["drop:FORBIDDEN"] });
      await expect(page.getByRole("heading", { name: copy.common.errorTitle })).toBeVisible();
      return opened;
    }
    case "not-found":
      await presetLocale(page, locale);
      await page.goto("/drop/wait/?id=demo-drop");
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
