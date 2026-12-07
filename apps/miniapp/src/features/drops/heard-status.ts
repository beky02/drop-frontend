"use client";

// What the Drops tab's followed cards heard from the socket (F92 plan D4): a big card reports its drop's status as the
// live store gives it, or that it ended (week.ts `ENDED`), when that moves the drop on from its row, and the page
// sections the week with it (week.ts `weekOf`'s `heard`). The live store already writes a lifecycle event's status into the cached
// rows (`patchRows`); this covers the one case it can't see: a card that opened its sub after the drop started, whose
// first message (LIVE) is no change to the store. One map per screen, never a read.
import { createContext, useContext, useSyncExternalStore } from "react";
import type { HeardWord } from "./week";

export interface Heard {
  snapshot(): ReadonlyMap<string, HeardWord>;
  report(dropId: string, word: HeardWord): void;
  subscribe(listener: () => void): () => void;
}

export function createHeard(): Heard {
  let map: ReadonlyMap<string, HeardWord> = new Map();
  const listeners = new Set<() => void>();
  return {
    snapshot: () => map,
    report(dropId, word) {
      if (map.get(dropId) === word) return;
      map = new Map(map).set(dropId, word);
      for (const listener of listeners) listener();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

const HeardContext = createContext<Heard | null>(null);
export const HeardProvider = HeardContext.Provider;

/** The screen's heard statuses, re-rendering the caller when one changes. */
export function useHeardMap(heard: Heard): ReadonlyMap<string, HeardWord> {
  return useSyncExternalStore(heard.subscribe, heard.snapshot, heard.snapshot);
}

/** A card's way to report what it heard (nothing outside the Drops tab's provider). */
export function useReportHeard(): Heard["report"] {
  return useContext(HeardContext)?.report ?? ignore;
}

const ignore: Heard["report"] = () => undefined;
