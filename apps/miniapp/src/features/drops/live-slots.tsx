"use client";

// The live clocks on Home and Drops (F26a AC4): how many drops the cards follow on the one live connection. The
// server allows 10 subscriptions per connection and refuses the 11th (`TOO_MANY_SUBSCRIPTIONS`), which the live client
// only logs (F05g); so the cards ask for a slot and at most LIVE_SLOTS are granted: first come, first served, a drop
// counted once however many cards show it (Your drops' row and its DropCard share a channel). A card asks while it is
// near the screen (one screen above and below) and gives its slot back when it leaves, unmounts, or the page hides.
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
import type { PhaseKind } from "@drop/ui/kit";

/** The server's subscriptions per connection (ws-events: "10 by default"). */
export const LIVE_SLOTS = 10;

/** What a card last showed of a drop's clock: kept when its slot goes, so the card shows it frozen. */
export type LastShown = {
  remainingMs: number;
  phase: { phaseKind: PhaseKind; resetS: number } | null;
};

export interface LiveSlots {
  /** Ask for `dropId`'s slot; the returned function gives it back. Several holders of one drop count once. */
  want(dropId: string): () => void;
  /** Whether `dropId` may be followed now: among the first `limit` asked, and the page is visible. */
  granted(dropId: string): boolean;
  setHidden(hidden: boolean): void;
  subscribe(listener: () => void): () => void;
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
  let hidden = false;
  const emit = () => {
    for (const listener of listeners) listener();
  };
  return {
    want(dropId) {
      const count = holders.get(dropId) ?? 0;
      holders.set(dropId, count + 1);
      if (count === 0) {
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
        order.splice(order.indexOf(dropId), 1);
        emit();
      };
    },
    granted(dropId) {
      if (hidden) return false;
      const at = order.indexOf(dropId);
      return at !== -1 && at < limit;
    },
    setHidden(next) {
      if (next === hidden) return;
      hidden = next;
      emit();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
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

/** One set of slots for a screen's cards; hidden while the page is (`visibilitychange`). */
export function LiveSlotsProvider({
  children,
  limit = LIVE_SLOTS,
}: {
  children: ReactNode;
  limit?: number;
}) {
  const slots = useMemo(() => createLiveSlots(limit), [limit]);
  useEffect(() => {
    const sync = () => slots.setHidden(document.visibilityState === "hidden");
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, [slots]);
  return <SlotsContext.Provider value={slots}>{children}</SlotsContext.Provider>;
}

/** The screen's slots (a card's clock keeps its last value there). */
export function useLiveSlots(): LiveSlots {
  const slots = useContext(SlotsContext);
  if (slots === null) throw new Error("the live cards need a <LiveSlotsProvider> above them");
  return slots;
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
