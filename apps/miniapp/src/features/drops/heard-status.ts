"use client";

// What the Drops tab's followed cards heard from the socket (F92 plan D4): each big card reports its drop's status as the
// live store gives it, and the page sections the week with it (week.ts `weekOf`'s `heard`, which keeps whichever of the
// row's and the heard status is further on). The live store already writes a lifecycle event's status into the cached
// rows (`patchRows`); this covers the one case it can't see: a card that opened its sub after the drop started, whose
// first message (LIVE) is no change to the store. One map per screen, never a read.
import type { Schemas } from "@drop/api";
import { createContext, useContext, useSyncExternalStore } from "react";

type Status = Schemas["DropStatus"];

export interface Heard {
  snapshot(): ReadonlyMap<string, Status>;
  report(dropId: string, status: Status): void;
  subscribe(listener: () => void): () => void;
}

export function createHeard(): Heard {
  let map: ReadonlyMap<string, Status> = new Map();
  const listeners = new Set<() => void>();
  return {
    snapshot: () => map,
    report(dropId, status) {
      if (map.get(dropId) === status) return;
      map = new Map(map).set(dropId, status);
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
export function useHeardMap(heard: Heard): ReadonlyMap<string, Status> {
  return useSyncExternalStore(heard.subscribe, heard.snapshot, heard.snapshot);
}

/** A card's way to report what it heard (nothing outside the Drops tab's provider). */
export function useReportHeard(): Heard["report"] {
  return useContext(HeardContext)?.report ?? ignore;
}

const ignore: Heard["report"] = () => undefined;
