"use client";

// The live clocks on Home and Drops (F26a AC4): how many drops the cards follow on the one live connection. The
// server allows 10 subscriptions per connection and refuses the 11th (`TOO_MANY_SUBSCRIPTIONS`), which the live client
// only logs (F05g); so the cards ask for a slot and at most LIVE_SLOTS are granted: first come, first served, a drop
// counted once however many cards show it (Your drops' row and its DropCard share a channel). A card asks while it is
// near the screen (one screen above and below) and gives its slot back when it leaves or unmounts. A hidden page keeps
// its slots: the live client's own rules hold and let go of the socket (F76: unsubscribed after 10 s hidden, the socket
// kept 5 min while a followed drop runs, else 30 s), the same for the cards as for the room.
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { LIVE_TIMING } from "@drop/live";
import type { PhaseKind } from "@drop/ui/kit";

/** The server's subscriptions per connection (ws-events: "10 by default"). */
export const LIVE_SLOTS = 10;

/** Past the client's linger, so the old drop's `unsub` has gone out before the next card's `sub`. */
export const SLOT_MARGIN_MS = 250;

/** What a card last showed of a drop's clock: kept when its slot goes, so the card shows it frozen. */
export type LastShown = {
  remainingMs: number;
  phase: { phaseKind: PhaseKind; resetS: number } | null;
};

export interface LiveSlots {
  /** Ask for `dropId`'s slot; the returned function gives it back. Several holders of one drop count once. */
  want(dropId: string): () => void;
  /** Whether `dropId` may be followed now: among the first `limit` asked. */
  granted(dropId: string): boolean;
  subscribe(listener: () => void): () => void;
  /**
   * The server's clock offset a followed drop last saw (the pong's), for the countdowns that follow no drop. A change
   * reaches subscribers (`useServerOffset`), so "Today" moves with it, not on the next minute's tick (review L2).
   */
  rememberOffset(offsetMs: number): void;
  offsetMs(): number | null;
  /** Keep what a card shows of `dropId` now (after each render while it is followed). */
  remember(dropId: string, shown: LastShown): void;
  recall(dropId: string): LastShown | undefined;
}

export function createLiveSlots(limit = LIVE_SLOTS): LiveSlots {
  const holders = new Map<string, number>();
  /** The drops asked for, oldest first: the first `limit` are granted. */
  const order: string[] = [];
  const listeners = new Set<() => void>();
  const last = new Map<string, LastShown>();
  /** A released drop's slot stays taken while the client lingers before its `unsub` (review Q1/L1). */
  const lingering = new Map<string, ReturnType<typeof setTimeout>>();
  let offset: number | null = null;
  const emit = () => {
    for (const listener of listeners) listener();
  };
  return {
    want(dropId) {
      const count = holders.get(dropId) ?? 0;
      holders.set(dropId, count + 1);
      const linger = lingering.get(dropId);
      if (linger !== undefined) {
        // Asked again before its unsub went out: the same slot, never a second sub.
        clearTimeout(linger);
        lingering.delete(dropId);
      } else if (count === 0) {
        order.push(dropId);
        emit();
      }
      let released = false;
      return () => {
        if (released) return;
        released = true;
        const left = (holders.get(dropId) ?? 1) - 1;
        if (left > 0) {
          holders.set(dropId, left);
          return;
        }
        holders.delete(dropId);
        // The client sends this drop's `unsub` only after its linger: until then the slot stays counted, so no
        // waiting card subscribes an 11th drop on the connection.
        lingering.set(
          dropId,
          setTimeout(() => {
            lingering.delete(dropId);
            order.splice(order.indexOf(dropId), 1);
            emit();
          }, LIVE_TIMING.lingerMs + SLOT_MARGIN_MS),
        );
      };
    },
    granted(dropId) {
      // A lingering drop keeps its place (no one else takes it) but isn't followed: its card stops listening at
      // once, so the client's linger starts and its `unsub` goes out before the slot is free.
      if ((holders.get(dropId) ?? 0) === 0) return false;
      const at = order.indexOf(dropId);
      return at !== -1 && at < limit;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    rememberOffset(offsetMs) {
      if (offsetMs === offset) return;
      offset = offsetMs;
      emit();
    },
    offsetMs() {
      return offset;
    },
    remember(dropId, shown) {
      last.set(dropId, shown);
    },
    recall(dropId) {
      return last.get(dropId);
    },
  };
}

const SlotsContext = createContext<LiveSlots | null>(null);

/** One set of slots for a screen's cards (a hidden page keeps them: the live client's rules hold, F76). */
export function LiveSlotsProvider({
  children,
  limit = LIVE_SLOTS,
}: {
  children: ReactNode;
  limit?: number;
}) {
  const slots = useMemo(() => createLiveSlots(limit), [limit]);
  return <SlotsContext.Provider value={slots}>{children}</SlotsContext.Provider>;
}

/** The screen's slots (a card's clock keeps its last value there). */
export function useLiveSlots(): LiveSlots {
  const slots = useContext(SlotsContext);
  if (slots === null) throw new Error("the live cards need a <LiveSlotsProvider> above them");
  return slots;
}

/** The offset a followed drop last saw (`null` before any), re-rendering when it changes. */
export function useServerOffset(): number | null {
  const slots = useLiveSlots();
  return useSyncExternalStore(slots.subscribe, slots.offsetMs, () => null);
}

/** How far outside the screen a card still counts as near it: one screen above and below. */
const NEAR = "100% 0px";

/**
 * A card's slot: `ref` goes on the card; `granted` says whether to follow `dropId` now (`useLiveDrop(granted ? id :
 * null)`). Without IntersectionObserver (tests, old WebViews) a mounted card counts as near the screen.
 */
export function useLiveSlot(dropId: string | null) {
  const slots = useLiveSlots();
  const [element, setElement] = useState<Element | null>(null);
  // Without IntersectionObserver every mounted card counts as near the screen.
  const [near, setNear] = useState(() => typeof IntersectionObserver === "undefined");
  useEffect(() => {
    if (element === null || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries.at(-1);
        if (entry) setNear(entry.isIntersecting);
      },
      { rootMargin: NEAR },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);
  useEffect(() => {
    if (dropId === null || !near) return;
    return slots.want(dropId);
  }, [slots, dropId, near]);
  const granted = useSyncExternalStore(
    slots.subscribe,
    () => dropId !== null && slots.granted(dropId),
    () => false,
  );
  const ref = useCallback((node: Element | null) => setElement(node), []);
  return { ref, granted };
}
