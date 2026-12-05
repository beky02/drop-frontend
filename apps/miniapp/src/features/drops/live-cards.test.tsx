// F26a AC4: the cards' live clocks on the one connection — at most 10 drops followed (the server's per-connection
// cap, room subs included), opened near the screen, closed when a card leaves it or the page hides; the panel red only
// in FINAL and LAST. The app's live client on the in-memory fake server (renderLiveRoom), IntersectionObserver faked.
import { LIVE_TIMING } from "@drop/live";
import { createFakeLive, liveStory, type FakeLive } from "@drop/live/testing";
import { queryKeys } from "@drop/api";
import { useQueryClient } from "@tanstack/react-query";
import { act } from "@testing-library/react";
import { useState, useSyncExternalStore, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderLiveRoom, serve } from "../../test/live-room";
import { useEndedInCache } from "./ended-drop";
import { LiveCardClock, useFollowedDrop } from "./live-clock";
import { useNow } from "@drop/ui";
import { LIVE_SLOTS, LiveSlotsProvider, useLiveSlots } from "./live-slots";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

/** The screen as IntersectionObserver reports it: which cards are near it, by drop id. */
const screenArea = vi.hoisted(() => {
  const near = new Set<string>();
  const observed = new Map<Element, (entries: { isIntersecting: boolean }[]) => void>();
  const report = (element: Element) =>
    observed.get(element)?.([{ isIntersecting: near.has((element as HTMLElement).dataset.drop!) }]);
  return {
    near,
    observed,
    /** Scroll: these drops' cards are near the screen now, the rest aren't. */
    show(ids: string[]) {
      near.clear();
      for (const id of ids) near.add(id);
      for (const element of observed.keys()) report(element);
    },
    report,
  };
});
class FakeIntersectionObserver {
  constructor(private readonly callback: (entries: { isIntersecting: boolean }[]) => void) {}
  observe(element: Element) {
    screenArea.observed.set(element, this.callback);
    screenArea.report(element);
  }
  disconnect() {
    for (const [element, callback] of screenArea.observed) {
      if (callback === this.callback) screenArea.observed.delete(element);
    }
  }
}

const IDS = Array.from(
  { length: 14 },
  (_, i) => `e0000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`,
);
const AT = 2200;
let fake: FakeLive;

/** A live card as Home's and Drops' are: its drop's ended-in-cache passed in (drop-card.tsx). */
function Card({ id }: { id: string }) {
  const ended = useEndedInCache(id);
  const { ref, live, followed } = useFollowedDrop(id, { ended });
  return (
    <div ref={ref} data-drop={id}>
      <LiveCardClock dropId={id} live={live} followed={followed} />
    </div>
  );
}

const run = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

/** The drops with a `sub` and no `unsub` after it on the fake server: what the connection follows. */
function followed() {
  const open = new Map<string, number>();
  for (const message of fake.received) {
    if (message.type === "sub") open.set(message.dropId, (open.get(message.dropId) ?? 0) + 1);
    if (message.type === "unsub") open.set(message.dropId, (open.get(message.dropId) ?? 0) - 1);
  }
  return [...open].filter(([, count]) => count > 0).map(([id]) => id);
}

const panel = (id: string) =>
  document.querySelector(`[data-drop="${id}"] [data-panel]`)?.getAttribute("data-panel");

async function openCards(ids = IDS, devTools = true) {
  const room = await renderLiveRoom(fake, {
    devTools,
    copy: "all",
    route: () => (
      <LiveSlotsProvider>
        {ids.map((id) => (
          <Card key={id} id={id} />
        ))}
      </LiveSlotsProvider>
    ),
  });
  await run(100);
  return room;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(Date.UTC(2026, 10, 23, 17, 36, 40));
  vi.stubGlobal("IntersectionObserver", FakeIntersectionObserver);
  Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
  screenArea.near.clear();
  screenArea.observed.clear();
  fake = createFakeLive();
  for (const id of IDS) {
    const story = liveStory({ dropId: id, startedAtMs: fake.serverNow() - AT * 1000 });
    serve(fake, id, [story.lobby(100, AT)]);
  }
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("live cards on one connection (F26a AC4)", () => {
  it("14 live cards near the screen: 10 followed, never an 11th, and no TOO_MANY_SUBSCRIPTIONS", async () => {
    const refused = vi.spyOn(console, "error");
    screenArea.show(IDS);
    await openCards();
    expect(LIVE_SLOTS).toBe(10);
    expect(followed()).toEqual(IDS.slice(0, 10));
    for (const id of IDS.slice(10)) expect(fake.subs(id)).toBe(0);
    expect(refused.mock.calls.flat().join(" ")).not.toContain("TOO_MANY_SUBSCRIPTIONS");
    // A followed card ticks; one waiting for a slot shows the clock's shape.
    expect(document.querySelector(`[data-drop="${IDS[0]}"] [data-digits]`)).not.toBeNull();
    expect(document.querySelector(`[data-drop="${IDS[13]}"] [data-digits]`)).toBeNull();
  });

  it("a card scrolled away gives its slot back (unsub), and the next card waiting takes it", async () => {
    screenArea.show(IDS);
    await openCards();
    act(() => screenArea.show(IDS.slice(1)));
    // Never 11 on the connection: the waiting card subscribes only after the old drop's unsub (review Q1/L1).
    for (let ms = 0; ms < 1500; ms += 100) {
      await run(100);
      expect(followed().length).toBeLessThanOrEqual(LIVE_SLOTS);
    }
    expect(fake.received.some((m) => m.type === "unsub" && m.dropId === IDS[0])).toBe(true);
    expect(followed()).toEqual(IDS.slice(1, 11));
    // Its clock keeps the last value, frozen and marked stale (dimmed), never a live-looking clock (review L2).
    expect(document.querySelector(`[data-drop="${IDS[0]}"] [data-digits]`)).not.toBeNull();
    expect(document.querySelector(`[data-drop="${IDS[0]}"] [role="timer"]`)).toHaveAttribute(
      "data-stale",
    );
    expect(document.querySelector(`[data-drop="${IDS[1]}"] [role="timer"]`)).not.toHaveAttribute(
      "data-stale",
    );
  });

  it("a followed card whose socket goes silent: the last value, frozen and dimmed; the server's fresh lobby ticks again (F43b)", async () => {
    screenArea.show(IDS.slice(0, 1));
    await openCards(IDS.slice(0, 1));
    const timer = () => document.querySelector(`[data-drop="${IDS[0]}"] [role="timer"]`);
    const digits = () => timer()?.textContent;
    await run(1000);
    expect(timer()).not.toHaveAttribute("data-stale");
    // Silent, and every new socket refused until the server's fresh answer is ready.
    fake.refuse(60_000);
    fake.silence();
    await run(4000); // past the 3 s silence rule
    expect(timer()).toHaveAttribute("data-stale");
    const frozen = digits();
    expect(frozen).toMatch(/^0:\d\d$/);
    await run(2000);
    expect(digits()).toBe(frozen);
    // The next socket's `sub` gets a fresh lobby whose deadline moved on (bids meanwhile), never the held one.
    const story = liveStory({ dropId: IDS[0]!, startedAtMs: fake.serverNow() - (AT + 10) * 1000 });
    serve(fake, IDS[0]!, [story.lobby(140, AT + 10, { deadlineAt: story.at(AT + 10 + 300) })]);
    fake.refuse(0);
    await run(15_000);
    expect(timer()).not.toHaveAttribute("data-stale");
    expect(digits()).toMatch(/^4:\d\d$/);
  });

  it("only cards near the screen are followed", async () => {
    screenArea.show(IDS.slice(4, 7));
    await openCards();
    expect(followed()).toEqual(IDS.slice(4, 7));
  });

  it("F76: a hidden page keeps its cards' slots and the client's own rules hold: a glance away sends nothing; hidden 2 min (live drops), their lobbies unsubscribed after 10 s and the socket held; back, each one subscribed again on the same socket", async () => {
    screenArea.show(IDS.slice(0, 3));
    await openCards();
    const subs = () => fake.received.filter((message) => message.type === "sub").length;
    const unsubs = () => fake.received.filter((message) => message.type === "unsub").length;
    const visibility = (state: "hidden" | "visible") => {
      Object.defineProperty(document, "visibilityState", { value: state, configurable: true });
      act(() => void document.dispatchEvent(new Event("visibilitychange")));
    };
    const before = subs();
    visibility("hidden");
    await run(LIVE_TIMING.parkAfterMs - 1000);
    expect(unsubs()).toBe(0); // a glance away: still followed
    visibility("visible");
    await run(1500);
    expect(subs()).toBe(before); // nothing sent again

    visibility("hidden");
    await run(120_000);
    expect(unsubs()).toBe(3); // no lobby ticks to a hidden page
    expect(followed()).toEqual([]);
    expect(fake.connections).toHaveLength(1); // held: a followed drop is live
    visibility("visible");
    await run(1500);
    expect(subs()).toBe(before + 3); // each card near the screen, on the same socket: no ticket
    expect(followed()).toEqual(IDS.slice(0, 3));
    expect(fake.connections).toHaveLength(1);
  });

  it("the slots keep the server's offset a followed drop saw: the upcoming countdowns use it (review L3)", async () => {
    fake = createFakeLive({ serverOffsetMs: 300_000 });
    const story = liveStory({ dropId: IDS[0]!, startedAtMs: fake.serverNow() - AT * 1000 });
    serve(fake, IDS[0]!, [story.lobby(100, AT)]);
    screenArea.show(IDS.slice(0, 1));
    function OffsetProbe() {
      const slots = useLiveSlots();
      useNow();
      return <p data-offset={String(slots.offsetMs())} />;
    }
    await renderLiveRoom(fake, {
      copy: "all",
      route: () => (
        <LiveSlotsProvider>
          <Card id={IDS[0]!} />
          <OffsetProbe />
        </LiveSlotsProvider>
      ),
    });
    await run(500);
    const offset = Number(document.querySelector("[data-offset]")!.getAttribute("data-offset"));
    expect(Math.abs(offset - 300_000)).toBeLessThan(1000);
  });

  it("the panel turns red in FINAL and LAST only (keyed on the kind)", async () => {
    const kinds = ["HOT", "FINAL", "LAST", "WARMUP"] as const;
    fake = createFakeLive();
    kinds.forEach((kind, i) => {
      const story = liveStory({ dropId: IDS[i]!, startedAtMs: fake.serverNow() - AT * 1000 });
      serve(fake, IDS[i]!, [
        story.lobby(100, AT, { phase: { index: i, kind, resetS: kind === "LAST" ? 10 : 30 } }),
      ]);
    });
    screenArea.show(IDS.slice(0, 4));
    await openCards(IDS.slice(0, 4));
    expect(kinds.map((_, i) => panel(IDS[i]!))).toEqual(["normal", "final", "final", "normal"]);
  });

  it("a null kind (a 6–8-phase drop, 0.13.28): no phase word and no red, never a name from the index (F46 AC 2)", async () => {
    fake = createFakeLive();
    const story = liveStory({ dropId: IDS[0]!, startedAtMs: fake.serverNow() - AT * 1000 });
    // The sixth phase: index 5, whose index would say LAST (or nothing) in V1's names.
    serve(fake, IDS[0]!, [story.lobby(100, AT, { phase: { index: 2, kind: null, resetS: 60 } })]);
    screenArea.show([IDS[0]!]);
    await openCards([IDS[0]!]);
    const card = document.querySelector(`[data-drop="${IDS[0]}"]`)!;
    expect(panel(IDS[0]!)).toBe("normal");
    expect(card.querySelector("[data-digits]")).not.toBeNull(); // the clock still runs
    expect(card.textContent).not.toMatch(/Warm-up|Heating|Hot|Final|Last call/);
  });

  it("a word, then a tick with no kind: the word goes; the last one seen is never kept on a live clock (F46, lead's fold 6)", async () => {
    fake = createFakeLive();
    const story = liveStory({ dropId: IDS[0]!, startedAtMs: fake.serverNow() - AT * 1000 });
    serve(fake, IDS[0]!, [story.lobby(100, AT, { phase: { index: 2, kind: "HOT", resetS: 60 } })]);
    screenArea.show([IDS[0]!]);
    // A production build (no contract validator) takes the tick as it comes, kind missing.
    await openCards([IDS[0]!], false);
    const card = () => document.querySelector(`[data-drop="${IDS[0]}"]`)!;
    expect(card().textContent).toMatch(/Hot/);
    // During a deploy a tick may come without its phase's kind (review C2: null is only a 6–8-phase drop's).
    const missing = { index: 3, resetS: 30 } as unknown as {
      index: number;
      kind: null;
      resetS: number;
    };
    act(() => fake.push(story.lobbyTick(101, AT + 1, { phase: missing })));
    await run(500);
    expect(card().textContent).not.toMatch(/Hot/);
    expect(card().querySelector("[data-digits]")).not.toBeNull();
  });

  it("a drop whose own cache says it ended (a close's facts, the result's read) gets no slot: no sub, so no ticket (F75b: staging's card for a drop closed 50 s before)", async () => {
    function Seeded() {
      const client = useQueryClient();
      useState(() => {
        client.setQueryData(queryKeys.drop(IDS[0]!), { id: IDS[0], status: "AWARDED" });
        client.setQueryData(queryKeys.drop(IDS[1]!), { id: IDS[1], status: "LIVE" });
      });
      return (
        <>
          <Card id={IDS[0]!} />
          <Card id={IDS[1]!} />
        </>
      );
    }
    screenArea.show(IDS.slice(0, 2));
    await renderLiveRoom(fake, {
      copy: "all",
      route: () => (
        <LiveSlotsProvider>
          <Seeded />
        </LiveSlotsProvider>
      ),
    });
    await run(100);
    expect(fake.subs(IDS[0]!)).toBe(0);
    expect(followed()).toEqual([IDS[1]]);
  });

  it("a card waits while its list is read again because it was out of date, follows on its answer, and keeps following through a later re-read (F75b)", async () => {
    // The list's state as a store the test sets (the card reads `listSettled` from its list's query).
    const list = (() => {
      let settled = false;
      const listeners = new Set<() => void>();
      return {
        get: () => settled,
        set(next: boolean) {
          settled = next;
          for (const listener of listeners) listener();
        },
        subscribe(listener: () => void) {
          listeners.add(listener);
          return () => void listeners.delete(listener);
        },
      };
    })();
    function Gated() {
      const settled = useSyncExternalStore(list.subscribe, list.get);
      const { ref, live, followed: on } = useFollowedDrop(IDS[0]!, { listSettled: settled });
      return (
        <div ref={ref} data-drop={IDS[0]}>
          <LiveCardClock dropId={IDS[0]!} live={live} followed={on} />
        </div>
      );
    }
    screenArea.show([IDS[0]!]);
    await renderLiveRoom(fake, {
      copy: "all",
      route: () => (
        <LiveSlotsProvider>
          <Gated />
        </LiveSlotsProvider>
      ),
    });
    await run(100);
    expect(fake.subs(IDS[0]!)).toBe(0); // no ticket and no sub before the list's word
    act(() => list.set(true));
    await run(100);
    expect(followed()).toEqual([IDS[0]]);
    act(() => list.set(false)); // a return reads the list again: the card keeps its slot (no unsub, no sub again)
    await run(LIVE_TIMING.lingerMs + 500);
    expect(followed()).toEqual([IDS[0]]);
    expect(fake.subs(IDS[0]!)).toBe(1);
  });
});
