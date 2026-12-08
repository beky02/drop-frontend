"use client";

import { myDropsQuery, readOnMountWhenMarked, type ApiClient, type Schemas } from "@drop/api";
import { useQuery } from "@tanstack/react-query";
import { useCallback, useMemo } from "react";
import type { Session } from "../../lib/session";
import { useSettledSession } from "../../lib/use-settled-session";

/** The drops the user is in, as their own read says. */
export interface Joined {
  /** Their ids; null when unknown: signed out, or the read hasn't answered or failed. */
  readonly ids: ReadonlySet<string> | null;
  /**
   * The read listed every drop the user is in (its one page had no `nextCursor`): a drop not in `ids` is one they are
   * not in. Otherwise only the listed ones are known (a 21st active drop is unknown, never "not joined").
   */
  readonly complete: boolean;
  /**
   * Every drop's "joined" is known: signed out (in none), or the read answered with all of them (`complete`). A failed
   * or partial read is not: what must never count a joined drop as open (the cheapest open fee) shows nothing then.
   */
  readonly known: boolean;
  /**
   * The session hasn't settled, or a signed-in user's first read is still out: what "joined" decides waits (a card's
   * Join, the cheapest open fee), so nothing shows a drop the user is in as one to join.
   */
  readonly pending: boolean;
}

/**
 * The user's own `GET /me/drops?tab=active` as every reader of it observes it (Joined here, Your drops on the desktop
 * sidebar, F94): read on mount only without an answer or once marked (a join, a bid, a close), never because its lifetime
 * ran out on a navigation (F75b); a return to the app reads it past them. One factory, so the observers can't drift.
 */
export const myActiveDropsOptions = (api: ApiClient, enabled: boolean) => ({
  ...myDropsQuery(api, "active"),
  refetchOnMount: readOnMountWhenMarked,
  enabled,
});

/**
 * "Joined" from the user's own `GET /me/drops?tab=active` (SCHEDULED, LIVE and PAUSED: every drop one can join or
 * play). The public reads go without the token since 0.13.35 (B31's shared answers), so they carry no `isRegistered`
 * (F64). Home's Your drops reads the same key: no call more there. `read: false` takes only what is cached (the shell's
 * WalletChip sends no request for it).
 */
export function useJoined(
  { api, session }: { api: ApiClient; session: Session },
  { read = true }: { read?: boolean } = {},
): Joined {
  const { settled, signedIn } = useSettledSession(session);
  const mine = useQuery(myActiveDropsOptions(api, read && signedIn));
  const data = signedIn ? mine.data : undefined;
  const ids = useMemo(() => (data ? new Set(data.items.map((row) => row.dropId)) : null), [data]);
  const complete = data !== undefined && data.nextCursor === null;
  return {
    ids,
    complete,
    known: settled && (!signedIn || complete),
    pending: !settled || (signedIn && mine.isPending),
  };
}

/** Whether the user is in `drop` by their own read: true or false when it says, else the drop's own (unknown). */
export function joinedOf<D extends { id: string; isRegistered?: boolean }>(
  drop: D,
  { ids, complete }: Pick<Joined, "ids" | "complete">,
): boolean | undefined {
  if (ids === null) return drop.isRegistered;
  if (ids.has(drop.id)) return true;
  return complete ? false : drop.isRegistered;
}

/** A public list with each drop's `isRegistered` put back from the user's own read (unchanged while unknown). */
export function withJoined<P extends { items: Schemas["DropSummary"][] }>(
  page: P,
  joined: Pick<Joined, "ids" | "complete">,
): P {
  if (joined.ids === null) return page;
  return {
    ...page,
    items: page.items.map((drop) => ({ ...drop, isRegistered: joinedOf(drop, joined) })),
  };
}

/** One drop (Detail's) with its `isRegistered` from the user's own read (unchanged while unknown). */
export function withJoinedDrop<D extends { id: string; isRegistered?: boolean }>(
  drop: D,
  joined: Pick<Joined, "ids" | "complete">,
): D {
  return joined.ids === null ? drop : { ...drop, isRegistered: joinedOf(drop, joined) };
}

/** `withJoined` as a list query's `select`: the cards, chips and actions read `isRegistered` as before. */
export function useSelectJoined({ ids, complete }: Joined) {
  return useCallback(
    <P extends { items: Schemas["DropSummary"][] }>(page: P) => withJoined(page, { ids, complete }),
    [ids, complete],
  );
}
