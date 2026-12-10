// C5, the waiting room V2 (F29b; B1, F07a, before it), on the app's real wiring: the session, the QueryClient, the live store and its refetch
// after snapshots, F05a's in-memory fake live server and the shared mock API. Fake timers drive the socket and the
// ticker. The user (Selam_42) joined the LG 55" TV, which starts 5:14:30 after the test's clock.
import { MOCK_BASE_URL, queryKeys } from "@drop/api";
import { FIXTURE_IDS, createMockApi, type MockApi, dropCode } from "@drop/api/mocks";
import { formatCountdown, remainingMs } from "@drop/core-ts";
import {
  FAKE_LIVE_URL,
  createFakeLive,
  liveStory,
  type FakeLive,
  type LiveStory,
} from "@drop/live/testing";
import { messages as waitCopy } from "@drop/i18n/messages/waitingRoom";
import { createMockTelebirr } from "@drop/telebirr/mock";
import { TAP_LATCH_MS } from "@drop/ui";
import { act, fireEvent, screen, within } from "@testing-library/react";
import { useSyncExternalStore, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LiveRoute } from "../live/room-screen";
import { PAGE_MESSAGES } from "../../lib/page-messages";
import { memoryStorage } from "../../test/app";
import type { TestCopy } from "../../test/copy";
import { renderLiveRoom, serve, type RouteDeps } from "../../test/live-room";
import { createPendingTopups } from "../topup/pending-topup";
// The screen loads the top-up sheet lazily (phase 2 only): loaded here first, so the tap's import resolves at once.
import "../topup/topup-sheet";
import { YOU_WAIT_MS } from "../../lib/live";
import { ANSWER_WAIT_MS } from "../live/use-rest-due";
import { WaitRoute } from "./wait-screen";

const navigation = vi.hoisted(() => {
  let url = new URL("https://app.test/");
  const listeners = new Set<() => void>();
  return {
    push: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
    search: () => url.searchParams,
    path: () => url.pathname,
    setUrl(href: string) {
      url = new URL(href, "https://app.test");
      for (const listener of listeners) listener();
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
});
vi.mock("next/navigation", () => ({
  usePathname: () => navigation.path(),
  useRouter: () => ({
    push: navigation.push,
    replace: navigation.replace,
    prefetch: navigation.prefetch,
  }),
  useSearchParams: () => navigation.search(),
}));
const reload = vi.hoisted(() => vi.fn());
vi.mock("../../lib/reload", () => ({ reloadPage: reload }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => {
    const attributes: Record<string, unknown> = { ...rest };
    delete attributes.prefetch;
    return (
      <a href={href} {...attributes}>
        {children}
      </a>
    );
  },
}));

const TV = FIXTURE_IDS.lgTv;
/** The TV's code: every way out links by it (F29b D2a). */
const CODE = createMockApi({ liveUrl: FAKE_LIVE_URL }).db.drops[TV]!.code!;
/** The fixtures' start: 5:14:30 after the test's clock. */
const TO_START_MS = (5 * 3600 + 14 * 60 + 30) * 1000;

let fake: FakeLive;
let story: LiveStory;
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(Date.UTC(2026, 10, 23, 17, 36, 40));
  navigation.replace.mockReset();
  navigation.setUrl(`/drop/wait/?code=${dropCode(TV)}`);
});
afterEach(() => {
  vi.useRealTimers();
});

/** The fake live server `serverOffsetMs` ahead of the phone; the drop starts at the fixtures' start (phone clock). */
function world(serverOffsetMs = 0) {
  fake = createFakeLive({ serverOffsetMs });
  story = liveStory({ dropId: TV, startedAtMs: Date.now() + TO_START_MS });
}
/** Now, as seconds from the start on the server's clock (negative: before it). */
const nowS = () => Math.round((fake.serverNow() - story.startedAtMs) / 1000);
/** The user's private state before the start: entry paid, no bids, ETB 75 (as e2e). */
const youBefore = (overrides: Parameters<LiveStory["you"]>[2] = {}) =>
  story.you(0, nowS(), {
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

/** The mock API as the server holds it: Selam_42 registered in the TV (entry paid), ETB 75 left. */
function joinedMock({ registered = true }: { registered?: boolean } = {}): MockApi {
  const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
  if (registered) {
    mock.db.myDrops[TV] = {
      registeredAt: new Date().toISOString(),
      entryPaidSantim: 1000,
      bidsUsed: 0,
      spentSantim: 1000,
    };
  }
  mock.db.wallet.balanceSantim = 7500;
  mock.db.me.limits.todaySpentSantim += 1000;
  mock.db.me.limits.monthSpentSantim += 1000;
  return mock;
}

/** `GET /drops/{id}/me` as the cache held it before the join (the live room's, watching). */
const PRE_JOIN = {
  isRegistered: false,
  entryPaidSantim: 0,
  bidsUsed: 0,
  spentSantim: 0,
  nextBidNumber: 1,
  nextFeeSantim: 200,
  isLeader: false,
};
const MOCK_BASE = `${MOCK_BASE_URL}`;

/** The drop started, `atS` seconds in, at bid `seq`: the first phase's clock from the start (no bid moved it yet). */
const liveRoom = (seq: number, atS: number) =>
  story.snapshot(seq, atS, {
    registeredCount: 2140,
    deadlineAt: story.at(seq === 0 ? 300 : atS + 300),
  });

const run = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
/** A string with the no-break spaces that keep amounts whole read as spaces. */
const text = (node: Element | null | undefined) => node?.textContent?.replaceAll(" ", " ") ?? null;
/** Get ready (F29b D3) and its "covers N of M" line. */
const card = () => document.querySelector("[data-get-ready]");
const cardLine = () => text(card()?.querySelector('[data-row="cover"] > span:nth-child(2)'));
const coverTone = () =>
  card()?.querySelector('[data-row="cover"]')?.getAttribute("data-tone") ?? null;
const rowText = (id: string) =>
  text(card()?.querySelector(`[data-row="${id}"] > span:nth-child(2)`));
/** The boxes' clock (`h:mm:ss` / `m:ss`), or "placeholder" before the server's clock. */
const digits = () =>
  document.querySelector("[data-start-boxes]")?.getAttribute("data-start-boxes") ?? null;
/** "{date} · N people in" under the boxes. */
const whenLine = () => text(document.querySelector("[data-when]"));
/** Phase 2's top-ups on (`flags.topup`): Get ready's "Top up ›" opens the sheet. */
function withTopups(mock: MockApi): MockApi {
  mock.db.config.flags.topup = true;
  return mock;
}

async function open({
  mock = joinedMock(),
  route,
  delay,
  copy,
  bridge,
  locale,
}: {
  locale?: "en" | "am";
  mock?: MockApi;
  bridge?: () => ReturnType<typeof createMockTelebirr>;
  route?: (deps: RouteDeps) => ReactNode;
  delay?: (path: string) => Promise<void> | undefined;
  /** `/drop/wait`'s copy unless the route is a router over several screens ("all"). */
  copy?: TestCopy;
} = {}) {
  const app = await renderLiveRoom(fake, {
    mock,
    delay,
    route: route ?? ((deps) => <WaitRoute api={deps.api} session={deps.session} />),
    copy: copy ?? PAGE_MESSAGES.wait,
    bridge,
    ...(locale ? { locale } : {}),
  });
  await run(50); // the drop, the ticket, the socket, the sub, its reply, the first pong
  return app;
}

describe("C5 — the waiting room from the server's state", () => {
  // F12c D2: "2,140 / ተሳታፊ" split a count from its noun; a no-break space keeps them together.
  it("the people line keeps the count with its noun (am; a no-break space, F12c D2)", async () => {
    world();
    serve(fake, TV, [story.scheduled(nowS()), youBefore()]);
    await open({ locale: "am" });
    const noun = waitCopy.am.when.split("{#}} ")[1] ?? waitCopy.am.when.split("{#}}\u00a0")[1]!;
    const raw = document.querySelector("[data-when]")!.textContent!;
    expect(raw).toMatch(new RegExp(`\\d\u00a0${noun}$`));
  });

  // The owner (29 Nov 2026; F12c AC 3): a free entry says Free, never "ETB 0" (the line read from the messages).
  it.each(["en", "am"] as const)(
    "a free entry (%s): Get ready's entry row is Entry · Free, never ETB 0",
    async (locale) => {
      world();
      // The socket's snapshot is the free drop's too: no entry, the worst case without it.
      const paid = story.scheduled(nowS());
      serve(fake, TV, [
        story.scheduled(nowS(), {
          entryFeeSantim: 0,
          maxSpendSantim: paid.maxSpendSantim - paid.entryFeeSantim,
        }),
        youBefore({ entryPaidSantim: 0, spentSantim: 0 }),
      ]);
      const mock = joinedMock();
      mock.db.drops[TV]!.maxSpendSantim -= mock.db.drops[TV]!.entryFeeSantim;
      mock.db.drops[TV]!.entryFeeSantim = 0;
      mock.db.myDrops[TV]!.entryPaidSantim = 0;
      mock.db.myDrops[TV]!.spentSantim = 0;
      await open({ mock, locale });
      expect(rowText("entry")).toBe(waitCopy[locale].entryFree);
      expect(rowText("max")).toMatch(/ETB 158$/); // the server's worst case, without an entry
      expect(document.body.textContent).not.toMatch(/ETB[\s\u00a0]0(?![\d.,])/);
    },
  );

  it("the product, the countdown on the server's clock, the people in and Get ready (F29b AC 1)", async () => {
    world(-90_000); // the server's clock is 90 s behind this phone's
    serve(fake, TV, [story.scheduled(nowS()), youBefore()]);
    await open();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Waiting room");
    expect(screen.getByText('LG 55" TV')).toBeInTheDocument();
    // 5:14:30 on the phone's clock is 5:16:00 on the server's.
    expect(digits()).toBe("5:16:00");
    expect(digits()).toBe(
      formatCountdown(
        remainingMs({
          deadlineMs: story.startedAtMs,
          clientNowMs: Date.now(),
          serverOffsetMs: -90_000,
        }),
      ),
    );
    expect(screen.getByRole("timer")).toHaveAccessibleName("5 hrs 16 min 0 sec");
    expect(whenLine()).toMatch(/ · 2,140 people in$/);
    // Get ready: the entry paid, ETB 75 against the ladder (2 + 3 + 5 + 8 + 10 + 15 + 20 = 63 ≤ 75 < 88), the fees.
    expect(rowText("entry")).toBe("Entry paid · ETB 10");
    expect(cardLine()).toBe("Your ETB 75 covers 7 of your 10 bids");
    expect(coverTone()).toBe("warn");
    expect(rowText("ladder")).toBe(
      "Your first bid is ETB 2, then a little more each time (up to ETB 40)",
    );
    // Rule 7: the worst case before the first bid (ETB 10 + 158), with the join sheet's own label (review M2, S1).
    expect(rowText("max")).toBe("Most this drop can cost · ETB 168");
    expect(rowText("rule")).toBe("Every bid puts the clock back. The last bid before 0:00 wins.");
    expect(card()?.querySelector('[data-row="sms"]')).toBeNull(); // reminders off (the owner's answer 2)
    // Phase 1: no top-up and, covering some bids, no demo line (the owner's answer 3); nothing here charges.
    expect(within(card() as HTMLElement).queryByRole("button")).toBeNull();
    expect(document.querySelector("[data-demo-low]")).toBeNull();
    expect(screen.queryByRole("button", { name: /ETB/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Starts in 5:16:00" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    expect(
      screen.getByText("The bid button appears here when the drop starts."),
    ).toBeInTheDocument();
    expect(navigation.replace).not.toHaveBeenCalled();
  });

  it("a later you moves the line: ETB 200 covers all 10 bids (ok); ETB 1 covers none, with the demo line", async () => {
    world();
    serve(fake, TV, [story.scheduled(nowS()), youBefore()]);
    await open();
    expect(cardLine()).toBe("Your ETB 75 covers 7 of your 10 bids");
    fake.push(youBefore({ balanceSantim: 20000 }));
    await run(10);
    expect(cardLine()).toBe("Your ETB 200 covers 10 of your 10 bids");
    expect(coverTone()).toBe("ok");
    fake.push(youBefore({ balanceSantim: 100 }));
    await run(10);
    expect(cardLine()).toBe("Your ETB 1 covers 0 of your 10 bids");
    expect(coverTone()).toBe("warn");
    expect(text(document.querySelector("[data-demo-low]"))).toBe(
      "Your demo balance is used up. Ask the DROP team for more.",
    );
  });

  it("a prize without the server's price: no prize line, never ETB 0 (review M1)", async () => {
    world();
    serve(fake, TV, [story.scheduled(nowS()), youBefore()]);
    const mock = joinedMock();
    mock.db.drops[TV]!.product.referencePriceSantim = null;
    await open({ mock });
    expect(screen.queryByText("Prize worth")).toBeNull();
    expect(document.querySelector("[data-waiting]")?.textContent).not.toContain("ETB 0");
    expect(digits()).toBe("5:14:30");
  });

  it("the SMS reminder line only while Preferences.smsReminders is on (the owner's answer 2)", async () => {
    world();
    serve(fake, TV, [story.scheduled(nowS()), youBefore()]);
    const mock = joinedMock();
    mock.db.me.preferences.smsReminders = true;
    await open({ mock });
    expect(rowText("sms")).toBe("Alerts on. We'll text you 15 minutes before it starts.");
  });

  it("no number before the user's state answers; then REST's when no you comes within 1 s of the snapshot (AC 1; F57c D4)", async () => {
    world();
    serve(fake, TV, [story.scheduled(nowS())]);
    let release: () => void = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await open({ delay: (path) => (path === "/wallet" ? held : undefined) });
    await run(YOU_WAIT_MS); // no you: REST goes out
    expect(cardLine()).toBe("Checking your balance…");
    expect(text(card()?.querySelector('[data-row="cover"]'))).not.toContain("ETB");
    release();
    await run(50);
    expect(cardLine()).toBe("Your ETB 75 covers 7 of your 10 bids");
  });

  it("the card's reads failing with no you: We couldn't check your balance; Try again reads them again", async () => {
    world();
    serve(fake, TV, [story.scheduled(nowS())]);
    const mock = joinedMock();
    mock.handlers.unshift(mock.scenario("wallet:NETWORK"));
    await open({ mock });
    await run(10_000); // the query's own two retries
    expect(cardLine()).toBe("We couldn't check your balance.");
    mock.handlers.shift(); // the network is back
    fireEvent.click(within(card() as HTMLElement).getByRole("button", { name: "Try again" }));
    await run(100);
    expect(cardLine()).toBe("Your ETB 75 covers 7 of your 10 bids");
  });

  it("before the user's REST state answers for this page, a cached pre-join one shows no number (money M1)", async () => {
    world();
    // The socket follows the drop but no `you` has come (a spectator's channel, or not yet).
    serve(fake, TV, [story.scheduled(nowS())]);
    navigation.setUrl("/");
    navigation.replace.mockImplementation((href: string) => navigation.setUrl(href));
    function Router(deps: RouteDeps) {
      const path = useSyncExternalStore(navigation.subscribe, navigation.path);
      return path.startsWith("/drop/wait") ? <WaitRoute {...deps} /> : null;
    }
    let release: () => void = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    const app = await open({
      route: (deps) => <Router {...deps} />,
      copy: "all",
      delay: (path) => (path === `/drops/${TV}/me` ? held : undefined),
    });
    // What the cache held from before the join: not registered, nothing spent, the ETB 85 before the entry fee.
    app.client.setQueryData(queryKeys.dropMe(TV), PRE_JOIN);
    app.client.setQueryData(queryKeys.wallet, {
      ...(await app.mock.fetch(new Request(`${MOCK_BASE}/wallet`)).then((r) => r.json())),
      balanceSantim: 8500,
    });
    act(() => navigation.setUrl(`/drop/wait/?code=${dropCode(TV)}`));
    await run(YOU_WAIT_MS + 50); // no you: REST goes out (F57c D4)
    expect(cardLine()).toBe("Checking your balance…");
    expect(rowText("entry")).toBeNull(); // not the cached ETB 0 entry either
    release();
    await run(100);
    expect(cardLine()).toBe("Your ETB 75 covers 7 of your 10 bids");
    expect(rowText("entry")).toBe("Entry paid · ETB 10");
  });

  it("the people in follow registered events", async () => {
    world();
    serve(fake, TV, [story.scheduled(nowS()), youBefore()]);
    await open();
    expect(whenLine()).toMatch(/ · 2,140 people in$/);
    fake.push(story.registered(2141, nowS()));
    await run(10);
    expect(whenLine()).toMatch(/ · 2,141 people in$/);
  });

  it("no socket yet: the page from REST, and no countdown from the phone's clock", async () => {
    world();
    fake.refuse(60_000);
    await open();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Waiting room");
    expect(digits()).toBe("placeholder");
    expect(whenLine()).toMatch(/ · 2,140 people in$/);
    expect(cardLine()).toBe("Your ETB 75 covers 7 of your 10 bids");
  });

  it("before the first pong: a quiet Connecting… in the boxes' place, then the digits on the server's clock (F107b, Answered 5)", async () => {
    world(-90_000); // the server's clock is 90 s behind this phone's
    serve(fake, TV, [story.scheduled(nowS()), youBefore()]);
    fake.refuse(60_000);
    await open();
    const boxes = () => document.querySelector("[data-start-boxes]");
    expect(digits()).toBe("placeholder");
    expect(boxes()).toHaveTextContent(/^Connecting…$/);
    expect(boxes()).toHaveAttribute("role", "status");
    expect(document.querySelector("[data-box]")).toBeNull(); // no empty boxes, no "––"
    // The socket comes in: its first pong gives the server's clock.
    await run(70_000);
    expect(digits()).toBe(
      formatCountdown(
        remainingMs({
          deadlineMs: story.startedAtMs,
          clientNowMs: Date.now(),
          serverOffsetMs: -90_000,
        }),
      ),
    );
    expect(boxes()).not.toHaveTextContent("Connecting…");
    expect(boxes()).toHaveAttribute("role", "timer");
  });

  it("the start has come and the server hasn't said started: 0:00, no leaving", async () => {
    world();
    serve(fake, TV, [story.scheduled(-2), youBefore()]);
    vi.setSystemTime(story.startedAtMs - 2_000); // 0:02 to go (no 5 h of ticks to run through)
    await open();
    expect(digits()).toBe("0:02");
    await run(3_000);
    expect(digits()).toBe("0:00");
    expect(screen.getByRole("button", { name: "Starts in 0:00" })).toBeInTheDocument();
    expect(navigation.replace).not.toHaveBeenCalled();
  });

  it("a day or more to go: the days box, and the days on the button", async () => {
    world();
    serve(fake, TV, [story.scheduled(nowS()), youBefore()]);
    vi.setSystemTime(story.startedAtMs - (2 * 86_400_000 + 3_600_000)); // 2 days 1 hour
    await open();
    expect(document.querySelector('[data-box="unitDays"]')).toHaveTextContent("02");
    expect(screen.getByRole("button", { name: "Starts in 2 days 1:00:00" })).toBeInTheDocument();
  });
});

describe("F07b — Get ready's top-up (phase 2, `flags.topup`)", () => {
  it("Top up opens B2 with what is missing; the server's PAID asks the socket again and the line follows", async () => {
    world();
    fake.play({
      name: "top-up",
      dropId: TV,
      subReplies: [
        { messages: [story.scheduled(nowS()), youBefore()] },
        // The answer to the sub sent again after PAID: the server's balance with the top-up in it.
        { messages: [story.scheduled(nowS()), youBefore({ balanceSantim: 17500 })] },
      ],
      steps: [],
    });
    const mock = withTopups(joinedMock());
    const storage = memoryStorage();
    const bridge = createMockTelebirr();
    await open({
      mock,
      route: (deps) => (
        <WaitRoute
          api={deps.api}
          session={deps.session}
          topup={{
            topups: createPendingTopups(() => storage),
            loadBridge: async () => bridge,
            pollMs: 5,
            pollLimit: 60,
          }}
        />
      ),
    });
    expect(cardLine()).toBe("Your ETB 75 covers 7 of your 10 bids");
    fireEvent.click(within(card() as HTMLElement).getByRole("button", { name: "Top up" }));
    await run(50);
    const sheet = screen.getByRole("dialog", { name: "Top up with telebirr" });
    const pressed = within(sheet)
      .getAllByRole("button", { pressed: true })
      .map((chip) => text(chip));
    expect(pressed).toEqual(["ETB 100"]);
    expect(fake.subs(TV)).toBe(1);
    await run(TAP_LATCH_MS);
    fireEvent.click(within(sheet).getByRole("button", { name: "Pay ETB 100 with telebirr" }));
    await run(500);
    expect(bridge.calls.pay).toHaveLength(1);
    const done = screen.getByRole("dialog", { name: "Top-up done" });
    expect(text(within(done).getByText(/added/))).toBe("ETB 100 added. Balance ETB 175");
    expect(mock.db.wallet.balanceSantim).toBe(17500);
    expect(fake.subs(TV)).toBe(2);
    expect(cardLine()).toBe("Your ETB 175 covers 10 of your 10 bids");
    await run(TAP_LATCH_MS);
    fireEvent.click(within(done).getByRole("button", { name: "Done" }));
    await run(50);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(within(card() as HTMLElement).queryByRole("button")).toBeNull();
    expect(navigation.replace).not.toHaveBeenCalled();
  });
});

describe("F07b — the top-up's answer outlives the waiting room (review L1, A1)", () => {
  /** C5 with a top-up route whose order-status polls wait for `release()`; one sub reply per balance. */
  async function openWithTopup(balances: number[]) {
    world();
    const replies = balances.map((balanceSantim) => ({
      messages: [story.scheduled(nowS()), youBefore({ balanceSantim })],
    }));
    fake.play({ name: "top-up", dropId: TV, subReplies: replies, steps: [] });
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    const storage = memoryStorage();
    const bridge = createMockTelebirr();
    await open({
      mock: withTopups(joinedMock()),
      delay: (path) => (path.startsWith("/wallet/topups/") ? held : undefined),
      route: (deps) => (
        <WaitRoute
          api={deps.api}
          session={deps.session}
          topup={{
            topups: createPendingTopups(() => storage),
            loadBridge: async () => bridge,
            pollMs: 5,
            pollLimit: 60,
          }}
        />
      ),
    });
    return { bridge, release };
  }

  it("L1: the server's PAID after started routed the user on still asks the socket again", async () => {
    const { bridge, release } = await openWithTopup([7500, 17500]);
    fireEvent.click(within(card() as HTMLElement).getByRole("button", { name: "Top up" }));
    await run(50);
    await run(TAP_LATCH_MS);
    const sheet = screen.getByRole("dialog", { name: "Top up with telebirr" });
    fireEvent.click(within(sheet).getByRole("button", { name: "Pay ETB 100 with telebirr" }));
    await run(50);
    expect(bridge.calls.pay).toHaveLength(1);
    // The drop starts while the poll waits: the waiting room (and its sheet) is gone.
    fake.push(story.started());
    await run(50);
    expect(navigation.replace).toHaveBeenCalledWith(`/drop/live/?code=${CODE}`);
    expect(document.querySelector("[data-waiting]")).toBeNull();
    expect(fake.subs(TV)).toBe(1);
    release();
    await run(500);
    // PAID: the live room's `you` must carry the top-up (no live event for it).
    expect(fake.subs(TV)).toBe(2);
  });

  it("A1: after Done, focus goes to the card, whose Top up button the new balance removed", async () => {
    const { release } = await openWithTopup([7500, 17500]);
    release();
    fireEvent.click(within(card() as HTMLElement).getByRole("button", { name: "Top up" }));
    await run(50);
    await run(TAP_LATCH_MS);
    const sheet = screen.getByRole("dialog", { name: "Top up with telebirr" });
    fireEvent.click(within(sheet).getByRole("button", { name: "Pay ETB 100 with telebirr" }));
    await run(500);
    const done = screen.getByRole("dialog", { name: "Top-up done" });
    // The re-sub's `you` covers every bid: the card's Top up button (the sheet's opener) is gone.
    expect(within(card() as HTMLElement).queryByRole("button")).toBeNull();
    await run(TAP_LATCH_MS);
    fireEvent.click(within(done).getByRole("button", { name: "Done" }));
    await run(50);
    const focused = document.activeElement;
    expect(focused === document.body || focused === null).toBe(false);
    expect(card()?.contains(focused)).toBe(true);
  });
});

describe("AC 2 — started routes to the live room once, with no waiting room after it", () => {
  it("started (twice: delivery is at least once) replaces the page once, with the live room", async () => {
    world();
    serve(fake, TV, [story.scheduled(-10), youBefore()]);
    vi.setSystemTime(story.startedAtMs - 10_000);
    await open();
    expect(document.querySelector("[data-waiting]")).not.toBeNull();
    fake.push(story.started());
    await run(10);
    expect(document.querySelector("[data-waiting]")).toBeNull();
    fake.push(story.started());
    await run(5000);
    expect(navigation.replace).toHaveBeenCalledTimes(1);
    expect(navigation.replace).toHaveBeenCalledWith(`/drop/live/?code=${CODE}`);
    expect(document.querySelector("[data-waiting]")).toBeNull();
    // A snapshot nobody asked for that still says SCHEDULED (the server lost its feed): the way out stands.
    fake.push(story.scheduled(nowS()));
    await run(100);
    expect(document.querySelector("[data-waiting]")).toBeNull();
    expect(navigation.replace).toHaveBeenCalledTimes(1);
  });

  it("wait → live on one app: from started on, never the waiting room; the live room doesn't send it back", async () => {
    world();
    serve(fake, TV, [story.scheduled(-10), youBefore()]);
    vi.setSystemTime(story.startedAtMs - 10_000);
    navigation.replace.mockImplementation((href: string) => navigation.setUrl(href));
    function Router(deps: RouteDeps) {
      const path = useSyncExternalStore(navigation.subscribe, navigation.path);
      return path.startsWith("/drop/live") ? <LiveRoute {...deps} /> : <WaitRoute {...deps} />;
    }
    await open({ route: (deps) => <Router {...deps} />, copy: "all" });
    expect(document.querySelector("[data-waiting]")).not.toBeNull();

    // Every node added from the `started` on: none may be (or hold) the waiting room.
    const flashes: string[] = [];
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (
            node instanceof Element &&
            (node.matches("[data-waiting]") || node.querySelector("[data-waiting]"))
          ) {
            flashes.push(navigation.path());
          }
        }
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
    fake.push(story.started());
    await run(3000);
    observer.disconnect();

    expect(navigation.path()).toBe("/drop/live/");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Live drop");
    expect(screen.getByRole("timer")).toBeInTheDocument();
    expect(flashes).toEqual([]);
    expect(navigation.replace.mock.calls).toEqual([[`/drop/live/?code=${CODE}`]]);
  });

  it("a started missed before the snapshot: the first bid asks again; the live snapshot sends the user on once (L1)", async () => {
    world();
    vi.setSystemTime(story.startedAtMs - 1_000);
    fake.play({
      name: "started missed",
      dropId: TV,
      subReplies: [
        // Read just before the start; the `started` never reaches this socket.
        { messages: [story.scheduled(-1), youBefore()] },
        { messages: [liveRoom(1, 2), youBefore()] },
      ],
      steps: [{ afterMs: 2_000, do: "send", messages: [story.bid(1, 2)] }],
    });
    await open();
    expect(document.querySelector("[data-waiting]")).not.toBeNull();
    await run(3_000);
    expect(fake.subs(TV)).toBe(2);
    expect(navigation.replace.mock.calls).toEqual([[`/drop/live/?code=${CODE}`]]);
  });

  it("the socket lost across the start: the reconnect's LIVE snapshot sends the user on once (L4)", async () => {
    world();
    vi.setSystemTime(story.startedAtMs - 1_000);
    fake.play({
      name: "lost across the start",
      dropId: TV,
      subReplies: [
        { messages: [story.scheduled(-1), youBefore()] },
        { messages: [liveRoom(0, 2), youBefore()] },
      ],
      steps: [{ afterMs: 500, do: "drop" }],
    });
    await open();
    expect(document.querySelector("[data-waiting]")).not.toBeNull();
    await run(5_000);
    expect(navigation.replace.mock.calls).toEqual([[`/drop/live/?code=${CODE}`]]);
  });

  it("a postpone (0.13.34: always a new start, no funding gate) never sends the waiting room to the result, and nothing re-reads the wallet for it", async () => {
    world();
    serve(fake, TV, [story.scheduled(nowS()), youBefore()]);
    const app = await open();
    const reads = (op: string) => app.mock.log.filter((entry) => entry.op === op).length;
    const wallet = reads("GET /wallet");
    fake.push(story.postponed(0, nowS(), 2 * 3600)); // two hours later
    await run(3000); // past the live provider's spread re-reads (contract 0.6.0)
    expect(document.querySelector("[data-moved]")).not.toBeNull(); // the move arrived (review Q3)
    expect(navigation.replace).not.toHaveBeenCalledWith(`/drop/result/?code=${CODE}`);
    expect(document.querySelector("[data-waiting]")).not.toBeNull();
    // No money moved: the wallet isn't read again (0.13.34's postponed: entries carry over, nothing refunded).
    expect(reads("GET /wallet")).toBe(wallet);
  });

  it("the socket says LIVE before the drop's read answers: the room by the page's code once, and not again once it does (review L3, F41 L2)", async () => {
    world();
    serve(fake, TV, [liveRoom(0, 1), youBefore()]);
    vi.setSystemTime(story.startedAtMs + 1_000);
    let release: () => void = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await open({ delay: (path) => (path === `/drops/${TV}` ? held : undefined) });
    await run(50);
    expect(navigation.replace.mock.calls).toEqual([[`/drop/live/?code=${dropCode(TV)}`]]); // the page's code, never the id
    release();
    await run(100);
    expect(navigation.replace.mock.calls).toEqual([[`/drop/live/?code=${dropCode(TV)}`]]);
  });

  it("numbers outside the contract cost Get ready only: the countdown and the bar stay, and started still moves on (review Q1)", async () => {
    world();
    serve(fake, TV, [story.scheduled(nowS()), youBefore()]);
    await open();
    // A balance below zero (the contract sets no minimum): readiness refuses the maths (RangeError).
    fake.push(youBefore({ balanceSantim: -100 }));
    await run(10);
    expect(digits()).toBe("5:14:30");
    expect(screen.getByRole("button", { name: "Starts in 5:14:30" })).toBeInTheDocument();
    fake.push(story.started());
    fake.push(liveRoom(0, 1));
    await run(100);
    expect(navigation.replace.mock.calls).toEqual([[`/drop/live/?code=${CODE}`]]);
  });
});

describe("offline (F66a, the QA's 4 s with no sign; Home's pattern)", () => {
  const goOffline = (offline: boolean) => {
    Object.defineProperty(window.navigator, "onLine", { value: !offline, configurable: true });
    act(() => void window.dispatchEvent(new Event(offline ? "offline" : "online")));
  };
  const boxes = () => document.querySelector("[data-start-boxes]");
  const bar = () => screen.getByRole("button", { name: /^Starts in / });

  it("the device goes offline: the offline banner first, the countdown and the bar's dimmed; back online, both go", async () => {
    world();
    serve(fake, TV, [story.scheduled(nowS()), youBefore()]);
    await open();
    expect(document.querySelector("[data-waiting]")).not.toBeNull();
    expect(screen.queryByText("You're offline")).toBeNull();
    try {
      goOffline(true);
      const banner = screen.getByText("You're offline");
      // Under the app bar, before the prize (Home's place, review D1).
      expect(document.querySelector("[data-waiting]")?.firstElementChild).toContainElement(banner);
      expect(boxes()).toHaveAttribute("data-stale");
      expect(bar().querySelector("[data-stale]")).not.toBeNull(); // review D2
    } finally {
      goOffline(false);
    }
    expect(screen.queryByText("You're offline")).toBeNull();
    expect(boxes()).not.toHaveAttribute("data-stale");
    expect(bar().querySelector("[data-stale]")).toBeNull();
  });

  it("the socket goes quiet with the phone online: the digits and the bar dim, still counting, until a socket speaks again (F66b, F66a review L1)", async () => {
    world();
    serve(fake, TV, [story.scheduled(nowS()), youBefore()]);
    await open();
    expect(boxes()).not.toHaveAttribute("data-stale");
    const before = digits();
    fake.silence(); // the network stops delivering; the phone still says it's online
    await run(7_000); // past the stale window at the idle cadence (3 s + 3 s)
    expect(boxes()).toHaveAttribute("data-stale");
    expect(bar().querySelector("[data-stale]")).not.toBeNull();
    expect(digits()).not.toBe(before); // the server's clock goes on
    expect(screen.queryByText("You're offline")).toBeNull(); // the banner is the phone's own offline sign
    await run(12_000); // the quiet socket is replaced; the new one answers
    expect(boxes()).not.toHaveAttribute("data-stale");
  });

  it("offline, the countdown keeps the server's time and claims no start (F43b scenario 9; review L2)", async () => {
    world(1_200);
    serve(fake, TV, [story.scheduled(-3), youBefore()]);
    vi.setSystemTime(story.startedAtMs - 1_200 - 3_000); // 0:03 to go on the server's clock
    await open();
    expect(digits()).toBe("0:03");
    try {
      goOffline(true);
      await run(1_000);
      expect(digits()).toBe("0:02");
      expect(boxes()).toHaveAttribute("data-stale");
      await run(4_000);
      expect(digits()).toBe("0:00");
      expect(navigation.replace).not.toHaveBeenCalled();
    } finally {
      goOffline(false);
    }
  });
});

describe("postponed (F29b AC4)", () => {
  const MOVED =
    /^This drop moved to .+\. Your entry carries over and isn't refunded, even if you can't make the new time\.$/;

  it("a postpone with a new start (B25): the countdown counts to it under the moved line, and a stale drop read doesn't pull it back", async () => {
    world();
    serve(fake, TV, [story.scheduled(nowS()), youBefore()]);
    const app = await open();
    const dropReads = () =>
      app.mock.log.filter((entry) => entry.op === "GET /drops/{dropId}").length;
    const readsBefore = dropReads();
    expect(digits()).toBe("5:14:30");
    expect(document.querySelector("[data-moved]")).toBeNull();
    fake.push(story.postponed(0, nowS(), 2 * 3600)); // two hours later
    await run(10);
    expect(digits()).toBe("7:14:30");
    expect(screen.getByRole("button", { name: "Starts in 7:14:30" })).toBeInTheDocument();
    // The approved line word for word: no promise of a refund anywhere (it says the entry isn't refunded).
    expect(text(document.querySelector("[data-moved]"))).toMatch(MOVED);
    expect(document.body.textContent).not.toMatch(/back in your balance|will be refunded/);
    // The cached drop still has the first start: not read here (F29b Q2's move half, F12a Q7: no GET /drops/{dropId}
    // goes out for the move), but marked stale, so Detail reads it fresh after Back (review C2).
    expect(dropReads()).toBe(readsBefore);
    expect(app.client.getQueryState(queryKeys.drop(TV))?.isInvalidated).toBe(true);
    // REST still has the first start: reading the drop again must not pull the countdown back.
    await act(() => app.client.invalidateQueries());
    await run(50);
    expect(digits()).toBe("7:14:30");
    expect(navigation.replace).not.toHaveBeenCalled();
  });

  it("moved twice, the second move in a fresh snapshot: the snapshot wins, never the first move (review L1)", async () => {
    world();
    serve(fake, TV, [story.scheduled(nowS()), youBefore()]);
    await open();
    fake.push(story.postponed(0, nowS(), 2 * 3600)); // two hours later
    await run(10);
    expect(digits()).toBe("7:14:30");
    // The admin moves it again (one hour later than the first start); the socket's snapshot says so.
    fake.push(story.scheduled(nowS(), { startAt: story.at(3600) }));
    await run(10);
    expect(digits()).toBe("6:14:30");
    expect(screen.getByRole("button", { name: "Starts in 6:14:30" })).toBeInTheDocument();
  });

  it("a move only a fresh snapshot carries (made while cut off, no `postponed` heard): the drop is read again once, then the banner (F43b)", async () => {
    world();
    serve(fake, TV, [story.scheduled(nowS()), youBefore()]);
    const app = await open();
    const dropReads = () =>
      app.mock.log.filter((entry) => entry.op === "GET /drops/{dropId}").length;
    await run(10);
    const readsBefore = dropReads();
    // The server moved it an hour later meanwhile: REST has the move, the socket's next snapshot the new start only.
    const db = app.mock.db.drops[TV]!;
    db.postponedFromStartAt = db.startAt;
    db.startAt = story.at(3600);
    fake.push(story.scheduled(nowS(), { startAt: story.at(3600) }));
    await run(10);
    // The snapshot's start at once (never REST's old one), the banner once REST's read answers.
    expect(digits()).toBe("6:14:30");
    await run(50);
    expect(dropReads()).toBe(readsBefore + 1);
    expect(text(document.querySelector("[data-moved]"))).toMatch(MOVED);
    expect(digits()).toBe("6:14:30");
    await run(50);
    expect(dropReads()).toBe(readsBefore + 1); // once per change
  });

  it("a drop read with postponedFromStartAt (moved before this visit, B25): the same banner", async () => {
    world();
    serve(fake, TV, [story.scheduled(nowS()), youBefore()]);
    const mock = joinedMock();
    mock.db.drops[TV]!.postponedFromStartAt = new Date(Date.now() - 3_600_000).toISOString();
    await open({ mock });
    expect(text(document.querySelector("[data-moved]"))).toMatch(MOVED);
    expect(digits()).toBe("5:14:30");
  });
});

describe("registration (plan D4, D5)", () => {
  it("not registered on the socket and in REST: the drop's page, where the join is", async () => {
    world();
    serve(fake, TV, [story.scheduled(nowS(), { isRegistered: false })]);
    await open({ mock: joinedMock({ registered: false }) });
    await run(100); // a non-player's snapshot: REST at once (no you follows it; F57c D4, review C2)
    expect(navigation.replace.mock.calls).toEqual([[`/drop/?code=${CODE}`]]);
  });

  it("a cached not-registered answer from before the join doesn't send a joined user away", async () => {
    world();
    serve(fake, TV, [story.scheduled(nowS()), youBefore()]);
    navigation.setUrl("/");
    navigation.replace.mockImplementation((href: string) => navigation.setUrl(href));
    function Router(deps: RouteDeps) {
      const path = useSyncExternalStore(navigation.subscribe, navigation.path);
      return path.startsWith("/drop/wait") ? <WaitRoute {...deps} /> : null;
    }
    let release: () => void = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    const app = await open({
      route: (deps) => <Router {...deps} />,
      copy: "all",
      delay: (path) => (path === `/drops/${TV}/me` ? held : undefined),
    });
    // What the live room (watching, before the join) left in the cache; the join's refetch is still on its way.
    app.client.setQueryData(queryKeys.dropMe(TV), PRE_JOIN);
    act(() => navigation.setUrl(`/drop/wait/?code=${dropCode(TV)}`));
    await run(50);
    release();
    await run(100);
    expect(navigation.replace).not.toHaveBeenCalled();
    expect(document.querySelector("[data-waiting]")).not.toBeNull();
  });

  it("a cached not-registered answer whose refetch fails, offline after the join: no way out (quality Q1)", async () => {
    world();
    fake.refuse(60_000); // offline: no ticket, no snapshot
    navigation.setUrl("/");
    navigation.replace.mockImplementation((href: string) => navigation.setUrl(href));
    function Router(deps: RouteDeps) {
      const path = useSyncExternalStore(navigation.subscribe, navigation.path);
      return path.startsWith("/drop/wait") ? <WaitRoute {...deps} /> : null;
    }
    const mock = joinedMock();
    const app = await open({ mock, route: (deps) => <Router {...deps} />, copy: "all" });
    app.client.setQueryData(queryKeys.dropMe(TV), PRE_JOIN);
    mock.handlers.unshift(mock.scenario("myDrop:NETWORK"));
    act(() => navigation.setUrl(`/drop/wait/?code=${dropCode(TV)}`));
    await run(10_000); // the refetch and its retries all fail
    expect(navigation.replace).not.toHaveBeenCalled();
    expect(document.querySelector("[data-waiting]")).not.toBeNull();
  });

  it("the socket says spectator, REST says joined: one more sub, and the fresh you fills the card", async () => {
    world();
    fake.play({
      name: "joined while watching",
      dropId: TV,
      subReplies: [
        { messages: [story.scheduled(nowS(), { isRegistered: false })] },
        { messages: [story.scheduled(nowS()), youBefore({ balanceSantim: 5000 })] },
      ],
      steps: [],
    });
    await open();
    await run(500); // a non-player's snapshot: REST at once (review C2)
    expect(fake.subs(TV)).toBe(2);
    // ETB 50 (the fresh you, not REST's ETB 75): 6 bids, ETB 108 more.
    expect(cardLine()).toBe("Your ETB 50 covers 6 of your 10 bids");
    await run(10_000);
    expect(fake.subs(TV)).toBe(2);
    expect(navigation.replace).not.toHaveBeenCalled();
  });

  it("asks once per visit, even when the disagreement comes back", async () => {
    world();
    fake.play({
      name: "spectator, joined, spectator again",
      dropId: TV,
      subReplies: [
        { messages: [story.scheduled(nowS(), { isRegistered: false })] },
        { messages: [story.scheduled(nowS()), youBefore()] },
      ],
      // A snapshot nobody asked for (the server lost its feed) that says spectator again.
      steps: [
        {
          afterMs: 3000,
          do: "send",
          messages: [story.scheduled(nowS() + 3, { isRegistered: false })],
        },
      ],
    });
    await open();
    await run(1000); // a non-player's snapshot: REST at once (review C2)
    expect(fake.subs(TV)).toBe(2);
    await run(15_000);
    expect(fake.subs(TV)).toBe(2);
    // REST says joined: the page stays.
    expect(navigation.replace).not.toHaveBeenCalled();
  });
});

// F23a (0.13.0, B21): no snapshot for a SCHEDULED drop the user hasn't joined; no ticket without a session.
describe("0.13's socket rules in the waiting room (F23a)", () => {
  it("REST says SCHEDULED and not joined: a lifecycle-only sub, no snapshot wait looping the socket; off to the drop's page", async () => {
    world();
    fake.play({ name: "lifecycle only", dropId: TV, subReplies: [{ messages: [] }], steps: [] });
    await open({ mock: joinedMock({ registered: false }) });
    await run(12_000);
    expect(fake.connections).toHaveLength(1);
    expect(navigation.replace.mock.calls).toEqual([[`/drop/?code=${CODE}`]]);
  });

  // Outside telebirr nobody is registered (plan D4): the drop's page comes first, and no ticket goes (no session).
  it("no session (outside telebirr): no ticket, and the sign-in sheet with the way back — the waiting room is a protected route (F23 Q2, F33a)", async () => {
    world();
    serve(fake, TV, [story.scheduled(nowS()), youBefore()]);
    await open({
      bridge: () => Object.assign(createMockTelebirr(), { isInTelebirr: () => false }),
    });
    await run(500);
    expect(navigation.replace.mock.calls).toEqual([
      [expect.stringMatching(/^\/\?sheet=signin&step=start&reason=general&next=%2Fdrop%2Fwait%2F/)],
    ]);
    expect(fake.connections).toHaveLength(0);
  });
});

describe("round 1 fixes", () => {
  it("a started drop's room comes before the not-registered way out (live-clock L2)", async () => {
    world();
    fake.refuse(60_000); // no socket: REST alone
    const mock = joinedMock({ registered: false });
    mock.db.drops[TV]!.status = "LIVE";
    // F57b: the drop's status comes with its id (by-code seeds the drop's read), so the race this guarded (registration
    // "no" before the status) can't happen on opening; what stays is the order: the started drop's room first.
    await open({ mock });
    await run(200);
    expect(navigation.replace.mock.calls).toEqual([[`/drop/live/?code=${CODE}`]]);
  });

  it("the live room's page is prefetched while the user waits (perf P1)", async () => {
    world();
    serve(fake, TV, [story.scheduled(nowS()), youBefore()]);
    await open();
    expect(navigation.prefetch).toHaveBeenCalledWith(`/drop/live/?code=${CODE}`);
  });

  it("the wallet is read alongside the drop, not after it (perf P3): when no you comes, while the drop's read is out", async () => {
    world();
    serve(fake, TV, [story.scheduled(nowS())]);
    let release: () => void = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    const app = await open({ delay: (path) => (path === `/drops/${TV}` ? held : undefined) });
    await run(YOU_WAIT_MS); // the you's wait (F57c D4), not the drop's read
    expect(app.sent.some((request) => request.path === "/wallet")).toBe(true);
    release();
    await run(50);
  });

  it("the card's Try again: the wait is read out by the card's status line, then the numbers (a11y A3)", async () => {
    world();
    serve(fake, TV, [story.scheduled(nowS())]);
    const mock = joinedMock();
    mock.handlers.unshift(mock.scenario("wallet:NETWORK"));
    let hold = false;
    let release: () => void = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await open({ mock, delay: (path) => (hold && path === "/wallet" ? held : undefined) });
    await run(10_000);
    mock.handlers.shift();
    hold = true;
    const line = card()!.querySelector('[role="status"]');
    fireEvent.click(within(card() as HTMLElement).getByRole("button", { name: "Try again" }));
    await run(10);
    // The same polite region says it is checking again (a wallet that never answered is pending again).
    expect(card()!.querySelector('[role="status"]')).toBe(line);
    expect(cardLine()).toBe("Checking your balance…");
    release();
    await run(50);
    expect(cardLine()).toBe("Your ETB 75 covers 7 of your 10 bids");
  });
});

describe("no SMS switch here (F29b D8: the board has none; the setting is in Settings)", () => {
  it("the waiting room has no switch, and asks nothing of /me/preferences", async () => {
    world();
    serve(fake, TV, [story.scheduled(nowS()), youBefore()]);
    const app = await open();
    expect(screen.queryByRole("switch")).toBeNull();
    expect(app.sent.some((request) => request.path === "/me/preferences")).toBe(false);
  });
});

describe("edge states", () => {
  it("an id that isn't a drop's: not available, with the way to other drops", async () => {
    world();
    navigation.setUrl("/drop/wait/?id=demo-drop");
    await open();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Waiting room");
    expect(screen.getByText("This drop isn't available")).toBeInTheDocument();
    expect(fake.connections).toHaveLength(0);
  });

  it("the socket's NOT_FOUND: not available, its title focused", async () => {
    world();
    serve(fake, TV, [
      { type: "error", code: "NOT_FOUND", dropId: TV, serverTime: story.at(nowS()) },
    ]);
    await open();
    await run(100);
    const title = screen.getByRole("heading", { level: 2, name: "This drop isn't available" });
    expect(title).toHaveFocus();
    expect(document.querySelector("[data-waiting]")).toBeNull();
  });

  it("the drop can't be read: G3 offline", async () => {
    world();
    const mock = joinedMock();
    mock.handlers.unshift(mock.scenario("dropByCode:NETWORK")); // F57b: the drop's one read, by its code
    await open({ mock });
    await run(10_000);
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("You're offline");
  });

  it("the socket replaced (4409): the generic error, and Try again reloads", async () => {
    world();
    serve(fake, TV, [story.scheduled(nowS()), youBefore()]);
    await open();
    fake.drop(4409);
    await run(100);
    expect(document.querySelector("[data-waiting]")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("4409, Try again while offline: busy, never a reconnect by itself; back online, one reload (F43c AC 1, the room's hook)", async () => {
    world();
    serve(fake, TV, [story.scheduled(nowS()), youBefore()]);
    let online = true;
    Object.defineProperty(navigator, "onLine", { configurable: true, get: () => online });
    try {
      await open();
      await run(100);
      const sockets = fake.connections.length;
      fake.drop(4409);
      await run(100);
      const retry = () => screen.getByRole("button", { name: /try again|please wait/i });
      expect(retry()).not.toHaveAttribute("aria-busy", "true");
      online = false;
      reload.mockReset();
      fireEvent.click(retry());
      expect(retry()).toHaveAttribute("aria-busy", "true"); // the tap is heard
      await run(10_000);
      expect(reload).not.toHaveBeenCalled(); // offline: nothing yet
      expect(fake.connections).toHaveLength(sockets); // and never a reconnect by itself (the contract)
      online = true;
      await act(async () => {
        window.dispatchEvent(new Event("online"));
      });
      await run(2000);
      expect(reload).toHaveBeenCalledTimes(1); // the user's tap, carried out once
    } finally {
      delete (navigator as { onLine?: boolean }).onLine;
    }
  });
});

describe("the socket's you stands in for REST (F57c D4)", () => {
  const restReads = (app: { sent: { path: string }[] }) =>
    app.sent
      .map((request) => request.path)
      .filter((path) => path === `/drops/${TV}/me` || path === "/wallet");

  it("a you within 1 s of the sub: no REST read, the card from the you", async () => {
    world();
    serve(fake, TV, [story.scheduled(nowS()), youBefore()]);
    const app = await open();
    await run(5000);
    expect(restReads(app)).toEqual([]);
    expect(cardLine()).toBe("Your ETB 75 covers 7 of your 10 bids");
  });

  it("no you within 1 s of the snapshot: both read, then the card from REST", async () => {
    world();
    serve(fake, TV, [story.scheduled(nowS())]);
    const app = await open();
    expect(restReads(app)).toEqual([]); // still waiting for the you
    await run(YOU_WAIT_MS + 500);
    expect(restReads(app).sort()).toEqual([`/drops/${TV}/me`, "/wallet"]);
    expect(cardLine()).toBe("Your ETB 75 covers 7 of your 10 bids");
  });

  it("a resubscribe keeps the old snapshot: the 1 s counts from the fresh one, so a you at 1.1 s after the sub reads no REST (review L1)", async () => {
    world();
    fake.play({
      name: "a reconnect answered slowly",
      dropId: TV,
      subReplies: [
        { messages: [story.scheduled(nowS()), youBefore()] },
        { delayMs: 900, messages: [story.scheduled(nowS())] },
      ],
      steps: [],
    });
    const app = await open();
    await run(500);
    expect(cardLine()).toBe("Your ETB 75 covers 7 of your 10 bids");
    act(() => fake.drop()); // the socket cut: the client reconnects and subs again
    for (let i = 0; i < 60 && fake.subs(TV) < 2; i++) await run(100);
    expect(fake.subs(TV)).toBe(2);
    await run(1100); // the fresh snapshot came at 900 ms; its you comes now
    expect(rowText("entry")).toBe("Entry paid · ETB 10"); // kept while the you is cleared (review L3)
    act(() => fake.push(youBefore()));
    await run(2000);
    expect(restReads(app)).toEqual([]);
  });

  it("no answer to the sub at all: REST only after ANSWER_WAIT_MS, then both (review Q3)", async () => {
    world();
    serve(fake, TV, []);
    const app = await open();
    await run(ANSWER_WAIT_MS - 700);
    expect(restReads(app)).toEqual([]);
    await run(1000);
    expect(restReads(app).sort()).toEqual([`/drops/${TV}/me`, "/wallet"]);
  });

  it("the lobby (not in the room): REST at once (review Q3)", async () => {
    world();
    serve(fake, TV, [story.lobby(0, nowS())]);
    const app = await open();
    await run(100);
    expect(restReads(app).sort()).toEqual([`/drops/${TV}/me`, "/wallet"]);
  });
});
