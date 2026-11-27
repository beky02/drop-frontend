// B1, the waiting room (F07a), on the app's real wiring: the session, the QueryClient, the live store and its refetch
// after snapshots, F05a's in-memory fake live server and the shared mock API. Fake timers drive the socket and the
// ticker. The user (Selam_42) joined the LG 55" TV, which starts 5:14:30 after the test's clock.
import { MOCK_BASE_URL, queryKeys } from "@drop/api";
import { FIXTURE_IDS, createMockApi, type MockApi } from "@drop/api/mocks";
import { formatCountdown, remainingMs } from "@drop/core-ts";
import {
  FAKE_LIVE_URL,
  createFakeLive,
  liveStory,
  type FakeLive,
  type LiveStory,
} from "@drop/live/testing";
import { createMockTelebirr } from "@drop/telebirr/mock";
import { TAP_LATCH_MS } from "@drop/ui";
import { act, fireEvent, screen, within } from "@testing-library/react";
import { useSyncExternalStore, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LiveRoute } from "../live/live-room-screen";
import { PAGE_MESSAGES } from "../../lib/page-messages";
import { memoryStorage } from "../../test/app";
import type { TestCopy } from "../../test/copy";
import { renderLiveRoom, serve, type RouteDeps } from "../../test/live-room";
import { createPendingTopups } from "../topup/pending-topup";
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
/** The fixtures' start: 5:14:30 after the test's clock. */
const TO_START_MS = (5 * 3600 + 14 * 60 + 30) * 1000;

let fake: FakeLive;
let story: LiveStory;
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(Date.UTC(2026, 10, 23, 17, 36, 40));
  navigation.replace.mockReset();
  navigation.setUrl(`/drop/wait/?id=${TV}`);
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
const card = () => document.querySelector("[data-readiness]");
const cardLine = () => text(card()?.querySelector('[role="status"]'));
const rows = () =>
  [...(card()?.querySelectorAll("dl > div") ?? [])].map((row) =>
    [...row.children].map((cell) => text(cell)).join(" "),
  );
const digits = () => document.querySelector("[data-digits]")?.textContent ?? null;

async function open({
  mock = joinedMock(),
  route,
  delay,
  copy,
  bridge,
}: {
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
  });
  await run(50); // the drop, the ticket, the socket, the sub, its reply, the first pong
  return app;
}

describe("B1 — the waiting room from the server's state", () => {
  it("the product, the countdown on the server's clock, 2,140 joined and the card (AC 1)", async () => {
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
    expect(screen.getByRole("timer")).toHaveAccessibleName("Starts in");
    expect(screen.getByText("2,140 joined")).toBeInTheDocument();
    expect(cardLine()).toBe(
      "Your balance covers 7 of 10 bids. You need ETB 83 more to be ready for all 10.",
    );
    expect(rows()).toEqual(["Your balance ETB 75", "All 10 bids ETB 158"]);
    expect(screen.getByText("We'll take you to the live room when it starts.")).toBeInTheDocument();
    // F07b: the card opens the top-up sheet; nothing on this screen charges, so no button carries a price.
    expect(
      within(card() as HTMLElement).getByRole("button", { name: "Top up with telebirr" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /ETB/ })).toBeNull();
    expect(navigation.replace).not.toHaveBeenCalled();
  });

  it("a later you moves the card: ETB 200 covers all 10 bids; ETB 1 covers none", async () => {
    world();
    serve(fake, TV, [story.scheduled(nowS()), youBefore()]);
    await open();
    expect(cardLine()).toContain("covers 7 of 10 bids");
    fake.push(youBefore({ balanceSantim: 20000 }));
    await run(10);
    expect(cardLine()).toBe("Your balance covers all 10 bids.");
    expect(rows()).toEqual(["Your balance ETB 200", "All 10 bids ETB 158"]);
    fake.push(youBefore({ balanceSantim: 100 }));
    await run(10);
    expect(cardLine()).toBe(
      "Your balance doesn't cover a bid yet. You need ETB 157 more to be ready for all 10.",
    );
  });

  it("no number before the user's state answers; then REST's when no you comes (AC 1)", async () => {
    world();
    serve(fake, TV, [story.scheduled(nowS())]);
    let release: () => void = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await open({ delay: (path) => (path === "/wallet" ? held : undefined) });
    expect(cardLine()).toBe("Checking your balance…");
    expect(text(card())).not.toContain("ETB");
    release();
    await run(50);
    expect(cardLine()).toBe(
      "Your balance covers 7 of 10 bids. You need ETB 83 more to be ready for all 10.",
    );
  });

  it("the card's reads failing with no you: We couldn't check your balance; Try again reads them again", async () => {
    world();
    serve(fake, TV, [story.scheduled(nowS())]);
    const mock = joinedMock();
    mock.handlers.unshift(mock.scenario("wallet:NETWORK"));
    await open({ mock });
    await run(10_000); // the query's own two retries
    expect(cardLine()).toBe("We couldn't check your balance.");
    expect(text(card())).not.toContain("ETB");
    mock.handlers.shift(); // the network is back
    fireEvent.click(within(card() as HTMLElement).getByRole("button", { name: "Try again" }));
    await run(100);
    expect(cardLine()).toBe(
      "Your balance covers 7 of 10 bids. You need ETB 83 more to be ready for all 10.",
    );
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
    act(() => navigation.setUrl(`/drop/wait/?id=${TV}`));
    await run(50);
    expect(cardLine()).toBe("Checking your balance…");
    expect(text(card())).not.toContain("ETB");
    release();
    await run(100);
    expect(cardLine()).toBe(
      "Your balance covers 7 of 10 bids. You need ETB 83 more to be ready for all 10.",
    );
    expect(rows()).toEqual(["Your balance ETB 75", "All 10 bids ETB 158"]);
  });

  it("the joined count follows registered events", async () => {
    world();
    serve(fake, TV, [story.scheduled(nowS()), youBefore()]);
    await open();
    expect(screen.getByText("2,140 joined")).toBeInTheDocument();
    fake.push(story.registered(2141, nowS()));
    await run(10);
    expect(screen.getByText("2,141 joined")).toBeInTheDocument();
  });

  it("no socket yet: the page from REST, the start's date once, and no countdown from the phone's clock", async () => {
    world();
    fake.refuse(60_000);
    await open();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Waiting room");
    // The product line has the date; the countdown waits for the server's clock without repeating it (a11y A6).
    expect(screen.getAllByText("Starts Nov 24, 1:51 AM")).toHaveLength(1);
    expect(document.querySelector("[data-digits]")).toBeNull();
    expect(screen.getByText("2,140 joined")).toBeInTheDocument();
    expect(cardLine()).toContain("covers 7 of 10 bids");
  });

  it("the start has come and the server hasn't said started: 0:00, Starting now…, no leaving", async () => {
    world();
    serve(fake, TV, [story.scheduled(-2), youBefore()]);
    vi.setSystemTime(story.startedAtMs - 2_000); // 0:02 to go (no 5 h of ticks to run through)
    await open();
    expect(digits()).toBe("0:02");
    await run(3_000);
    expect(digits()).toBe("0:00");
    expect(screen.getByRole("timer")).toHaveAccessibleName("Starting now…");
    expect(navigation.replace).not.toHaveBeenCalled();
  });
});

describe("F07b — the card's top-up", () => {
  it("Top up opens B2 with what is missing; the server's PAID asks the socket again and the card follows", async () => {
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
    const mock = joinedMock();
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
    expect(cardLine()).toContain("You need ETB 83 more");
    fireEvent.click(
      within(card() as HTMLElement).getByRole("button", { name: "Top up with telebirr" }),
    );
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
    expect(cardLine()).toBe("Your balance covers all 10 bids.");
    await run(TAP_LATCH_MS);
    fireEvent.click(within(done).getByRole("button", { name: "Done" }));
    await run(50);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(within(card() as HTMLElement).queryByRole("button")).toBeNull();
    expect(navigation.replace).not.toHaveBeenCalled();
  });
});

describe("F07b — the top-up's answer outlives the waiting room (review L1, A1)", () => {
  /** B1 with a top-up route whose order-status polls wait for `release()`. */
  /** B1 with a top-up route whose order-status polls wait for `release()`; one sub reply per balance. */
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
    fireEvent.click(
      within(card() as HTMLElement).getByRole("button", { name: "Top up with telebirr" }),
    );
    await run(50);
    await run(TAP_LATCH_MS);
    const sheet = screen.getByRole("dialog", { name: "Top up with telebirr" });
    fireEvent.click(within(sheet).getByRole("button", { name: "Pay ETB 100 with telebirr" }));
    await run(50);
    expect(bridge.calls.pay).toHaveLength(1);
    // The drop starts while the poll waits: the waiting room (and its sheet) is gone.
    fake.push(story.started());
    await run(50);
    expect(navigation.replace).toHaveBeenCalledWith(`/drop/live/?id=${TV}`);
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
    fireEvent.click(
      within(card() as HTMLElement).getByRole("button", { name: "Top up with telebirr" }),
    );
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
    expect(navigation.replace).toHaveBeenCalledWith(`/drop/live/?id=${TV}`);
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
    expect(navigation.replace.mock.calls).toEqual([[`/drop/live/?id=${TV}`]]);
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
    expect(navigation.replace.mock.calls).toEqual([[`/drop/live/?id=${TV}`]]);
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
    expect(navigation.replace.mock.calls).toEqual([[`/drop/live/?id=${TV}`]]);
  });

  it("an end before the start: postponed → the drop's page, once", async () => {
    world();
    serve(fake, TV, [story.scheduled(nowS()), youBefore()]);
    await open();
    fake.push(story.postponed(0, nowS()));
    await run(3000);
    expect(navigation.replace.mock.calls).toEqual([[`/drop/?id=${TV}`]]);
    expect(document.querySelector("[data-waiting]")).toBeNull();
  });
});

describe("registration (plan D4, D5)", () => {
  it("not registered on the socket and in REST: the drop's page, where the join is", async () => {
    world();
    serve(fake, TV, [story.scheduled(nowS(), { isRegistered: false })]);
    await open({ mock: joinedMock({ registered: false }) });
    await run(100);
    expect(navigation.replace.mock.calls).toEqual([[`/drop/?id=${TV}`]]);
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
    act(() => navigation.setUrl(`/drop/wait/?id=${TV}`));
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
    act(() => navigation.setUrl(`/drop/wait/?id=${TV}`));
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
    await run(500);
    expect(fake.subs(TV)).toBe(2);
    // ETB 50 (the fresh you, not REST's ETB 75): 6 bids, ETB 108 more.
    expect(cardLine()).toBe(
      "Your balance covers 6 of 10 bids. You need ETB 108 more to be ready for all 10.",
    );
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
    await run(1000);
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
    expect(navigation.replace.mock.calls).toEqual([[`/drop/?id=${TV}`]]);
  });

  // Outside telebirr nobody is registered (plan D4): the drop's page comes first, and no ticket goes (no session).
  it("no session (outside telebirr): no ticket, and the way out to the drop's page (F23 Q2)", async () => {
    world();
    serve(fake, TV, [story.scheduled(nowS()), youBefore()]);
    await open({
      bridge: () => Object.assign(createMockTelebirr(), { isInTelebirr: () => false }),
    });
    await run(500);
    expect(navigation.replace.mock.calls).toEqual([[`/drop/?id=${TV}`]]);
    expect(fake.connections).toHaveLength(0);
  });
});

describe("round 1 fixes", () => {
  it("a started drop's room comes before the not-registered way out (live-clock L2)", async () => {
    world();
    fake.refuse(60_000); // no socket: REST alone
    const mock = joinedMock({ registered: false });
    mock.db.drops[TV]!.status = "LIVE";
    let release: () => void = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await open({ mock, delay: (path) => (path === `/drops/${TV}` ? held : undefined) });
    await run(100); // `/drops/{id}/me` said not registered; the drop's status isn't known yet
    expect(navigation.replace).not.toHaveBeenCalled();
    release();
    await run(100);
    expect(navigation.replace.mock.calls).toEqual([[`/drop/live/?id=${TV}`]]);
  });

  it("the live room's page is prefetched while the user waits (perf P1)", async () => {
    world();
    serve(fake, TV, [story.scheduled(nowS()), youBefore()]);
    await open();
    expect(navigation.prefetch).toHaveBeenCalledWith(`/drop/live/?id=${TV}`);
  });

  it("the wallet is read alongside the drop, not after it (perf P3)", async () => {
    world();
    serve(fake, TV, [story.scheduled(nowS())]);
    let release: () => void = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    const app = await open({ delay: (path) => (path === `/drops/${TV}` ? held : undefined) });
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
    expect(cardLine()).toContain("covers 7 of 10 bids");
  });
});

describe("the SMS reminder switch", () => {
  it("shows /me's value and asks the server, with a new key per tap", async () => {
    world();
    serve(fake, TV, [story.scheduled(nowS()), youBefore()]);
    const app = await open();
    const sms = screen.getByRole("switch", { name: "Also remind me by SMS" });
    expect(sms).toHaveAttribute("aria-checked", "false");
    fireEvent.click(sms);
    await run(600); // the answer, and the tap latch
    expect(sms).toHaveAttribute("aria-checked", "true");
    fireEvent.click(sms);
    await run(600);
    expect(sms).toHaveAttribute("aria-checked", "false");
    const keys = app.sent
      .filter((request) => request.path === "/me/preferences")
      .map((request) => request.idempotencyKey);
    expect(keys).toHaveLength(2);
    expect(keys[0]).toMatch(/^[0-9a-f-]{36}$/);
    expect(keys[1]).toMatch(/^[0-9a-f-]{36}$/);
    expect(keys[0]).not.toBe(keys[1]);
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
    mock.handlers.unshift(mock.scenario("drop:NETWORK"));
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
});
