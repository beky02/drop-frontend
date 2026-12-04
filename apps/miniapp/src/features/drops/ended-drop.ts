"use client";

// A drop's card against what the app already knows of its end (F75b, 10,000 players): a card never takes a slot (a ticket
// and a `sub`) for a drop its own cache says has ended.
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
