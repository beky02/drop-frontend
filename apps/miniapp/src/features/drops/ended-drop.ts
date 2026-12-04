"use client";

// A drop's card against what the app already knows of its end (F75b, 10,000 players): a card never takes a slot (a ticket
// and a `sub`) for a drop its own cache says has ended, and the lists a card's end makes out of date are read again after
// a random wait, not in the second the drop closes for every player.
import { queryKeys, type Schemas } from "@drop/api";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useCallback, useSyncExternalStore } from "react";

/** The statuses past the live phase: none goes back to LIVE or PAUSED (the contract's DropStatus). */
export const ENDED_STATUSES: ReadonlySet<Schemas["DropStatus"]> = new Set([
  "CLOSED",
  "AWARDED",
  "NO_WINNER",
  "FULFILLED",
  "FORFEITED",
  "CANCELLED",
  "POSTPONED",
]);

/** Whether the drop's own cached read (`GET /drops/{id}`, or the facts a socket event wrote into it, F71) says it ended. */
export function endedInCache(client: QueryClient, dropId: string): boolean {
  const status = client.getQueryData<{ status?: Schemas["DropStatus"] }>(
    queryKeys.drop(dropId),
  )?.status;
  return status !== undefined && ENDED_STATUSES.has(status);
}

/**
 * `endedInCache`, following the cache: true once the result, the room's `closed` or a read says so (a list may still
 * show the drop as live: staging, 4 Dec, Home's card took a ticket for a drop that had closed 50 s before).
 */
export function useEndedInCache(dropId: string): boolean {
  const client = useQueryClient();
  const subscribe = useCallback(
    (onChange: () => void) => client.getQueryCache().subscribe(onChange),
    [client],
  );
  return useSyncExternalStore(
    subscribe,
    () => endedInCache(client, dropId),
    () => false,
  );
}

/** The longest wait before the lists are read again after a drop ended (as F75's close: a random 0–10 s). */
export const LISTS_AGAIN_SPREAD_MS = 10_000;

const scheduled = new WeakMap<QueryClient, Set<string>>();

/**
 * A card's drop ended (its socket said so, or its cache): the drop lists showing it live are out of date. They are
 * marked stale at once (the next screen that shows them reads them), and the ones on screen are read after a random wait
 * under `LISTS_AGAIN_SPREAD_MS`, if nothing read them meanwhile; once per drop, however many cards show it. A close is a
 * shared moment: every player's Home would read both lists in the same second.
 */
export function listsAgainAfterEnd(
  client: QueryClient,
  dropId: string,
  random: () => number = Math.random,
) {
  let drops = scheduled.get(client);
  if (!drops) scheduled.set(client, (drops = new Set()));
  if (drops.has(dropId)) return;
  drops.add(dropId);
  void client.invalidateQueries({ queryKey: queryKeys.allDrops, refetchType: "none" });
  setTimeout(
    () => void client.refetchQueries({ queryKey: queryKeys.allDrops, type: "active", stale: true }),
    Math.floor(random() * LISTS_AGAIN_SPREAD_MS),
  );
}
