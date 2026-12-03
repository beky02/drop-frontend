"use client";

import { myDropsQuery, type ApiClient, type Schemas } from "@drop/api";
import { useQuery } from "@tanstack/react-query";
import { useCallback, useMemo } from "react";
import type { Session } from "../../lib/session";
import { useSettledSession } from "../../lib/use-settled-session";

/** The drops the user is in, as their own read says. */
export interface Joined {
  /** Their ids; null when unknown: signed out, or the read hasn't answered or failed. */
  readonly ids: ReadonlySet<string> | null;
  /**
   * The session hasn't settled, or a signed-in user's first read is still out: what "joined" decides waits (a card's
   * Join, the cheapest open fee), so nothing shows a drop the user is in as one to join.
   */
  readonly pending: boolean;
}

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
  const mine = useQuery({ ...myDropsQuery(api, "active"), enabled: read && signedIn });
  const data = signedIn ? mine.data : undefined;
  const ids = useMemo(
    () => (data ? new Set(data.items.map((row) => row.dropId)) : null),
    [data],
  );
  return { ids, pending: !settled || (signedIn && mine.isPending) };
}

/** A public list with each drop's `isRegistered` put back from the user's own read (unchanged while unknown). */
export function withJoined<P extends { items: Schemas["DropSummary"][] }>(
  page: P,
  ids: ReadonlySet<string> | null,
): P {
  if (ids === null) return page;
  return { ...page, items: page.items.map((drop) => ({ ...drop, isRegistered: ids.has(drop.id) })) };
}

/** `withJoined` as a list query's `select`: the cards, chips and actions read `isRegistered` as before. */
export function useSelectJoined({ ids }: Joined) {
  return useCallback(
    <P extends { items: Schemas["DropSummary"][] }>(page: P) => withJoined(page, ids),
    [ids],
  );
}
