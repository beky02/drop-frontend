"use client";

// `useLiveDrop(dropId)`: the one way components read the live socket (frontend-patterns, Live room). The app makes
// one client (`createLiveClient`) and provides it; every component on a drop shares its channel and socket.
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import type { FollowOptions, LiveClient } from "./client";
import { emptyState } from "./drop-state";
import { toView, type LiveDrop } from "./view";

const LiveContext = createContext<LiveClient | null>(null);

export function LiveProvider({ client, children }: { client: LiveClient; children: ReactNode }) {
  return <LiveContext value={client}>{children}</LiveContext>;
}

/** No drop to follow (`?id=` missing): nothing opens. */
const NO_DROP: LiveDrop = toView(emptyState(""), "connecting", null);
const noop = () => {};

/**
 * The drop's live state (packages/live README). Re-renders when the server's state, `you`, the connection or the
 * server offset change — never on a clock tick: a countdown reads `remainingMs(now)` with `useNow(250)`. During the
 * static export's prerender nothing opens and the view is `connecting`.
 */
export function useLiveDrop(dropId: string | null, options: FollowOptions = {}): LiveDrop {
  const client = useContext(LiveContext);
  if (client === null) throw new Error("useLiveDrop needs a <LiveProvider client={…}> above it");
  // 0.13.0: from REST, a SCHEDULED drop the user hasn't joined: its `sub` gets lifecycle messages only.
  const lifecycleOnly = options.lifecycleOnly === true;
  const subscribe = useCallback(
    (listener: () => void) =>
      dropId === null ? noop : client.subscribe(dropId, listener, { lifecycleOnly }),
    [client, dropId, lifecycleOnly],
  );
  const view = useCallback(
    () => (dropId === null ? NO_DROP : client.view(dropId)),
    [client, dropId],
  );
  // What the static export prerendered, so hydration matches it even when the channel already has data.
  const prerendered = useMemo(
    () => (dropId === null ? NO_DROP : toView(emptyState(dropId), "connecting", null)),
    [dropId],
  );
  const serverView = useCallback(() => prerendered, [prerendered]);
  return useSyncExternalStore(subscribe, view, serverView);
}

/**
 * Ask the server for the drop's state again (`LiveClient.resync`): a fresh snapshot and the user's `you`, e.g. after
 * joining while the channel was the lobby's (0.13.0: `sub` again for the room; F07a). The same function while the client and drop are; nothing for
 * no drop. The caller bounds how often it asks.
 */
export function useLiveResync(dropId: string | null): () => void {
  const client = useContext(LiveContext);
  if (client === null) throw new Error("useLiveResync needs a <LiveProvider client={…}> above it");
  return useCallback(() => {
    if (dropId !== null) client.resync(dropId);
  }, [client, dropId]);
}
