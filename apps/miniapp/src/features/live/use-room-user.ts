"use client";

import { dropMeQuery, meQuery, walletQuery, type ApiClient } from "@drop/api";
import type { LiveDrop } from "@drop/live";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { SOCKET_OWNED_READ } from "../../lib/live";
import type { Session } from "../../lib/session";
import { useSettledSession } from "../../lib/use-settled-session";
import { userStateOf, type LastYou, type RestUserState, type UserState } from "./user-state";

/**
 * The user's state in this drop and their handle (F06 plan D1): the live `you`, else the newer of the last `you` and
 * the REST fallback the app's live store refetches after every snapshot (`GET /drops/{id}/me`, `/wallet`, `/me`;
 * invalidated, never patched). Read only when signed in: a spectator outside telebirr has none. The room remounts on
 * a hand-over (F02e), so the last `you` is never another identity's.
 */
export function useRoomUser(
  dropId: string,
  live: Pick<LiveDrop, "you">,
  {
    api,
    session,
    readRest = true,
  }: {
    api: ApiClient;
    session: Session;
    /**
     * Whether `/drops/{id}/me` and `/wallet` may be read (F57c D4): the waiting room holds them until the socket's `you`
     * didn't come; the room reads them as before.
     */
    readRest?: boolean;
  },
): {
  user: UserState | null;
  myHandle: string | null;
  /** No `you` and a REST read failed: "Checking your bids…" would never end (Q1). */
  failed: boolean;
  /** Read the failed ones again. */
  retry: () => void;
  retrying: boolean;
} {
  const { signedIn } = useSettledSession(session);
  const me = useQuery({ ...meQuery(api), enabled: signedIn });
  // While the room (or the waiting room) follows the drop, the socket's `you` owns the user's state in it (F57, the
  // owner's yes): REST isn't read again on a return; the live store reads it when no `you` comes.
  const dropMe = useQuery({
    ...dropMeQuery(api, dropId),
    enabled: signedIn && readRest,
    ...SOCKET_OWNED_READ,
  });
  const wallet = useQuery({
    ...walletQuery(api),
    enabled: signedIn && readRest,
    ...SOCKET_OWNED_READ,
  });

  // The last `you`, and the newest REST answer it has seen: only answers after it can be newer.
  const [last, setLast] = useState<LastYou | null>(null);
  if (live.you && last?.you !== live.you) {
    setLast({ you: live.you, at: Math.max(dropMe.dataUpdatedAt, wallet.dataUpdatedAt) });
  }

  // The REST answer is as new as the older of its two refetched parts: a fresh drop state with a wallet from before the
  // last `you` mustn't replace that `you`'s balance, tokens and today (M1). `/me` isn't refetched after a snapshot: only
  // its month limit is read from it, never its age.
  const rest: RestUserState | null =
    dropMe.data && wallet.data && me.data
      ? {
          dropMe: dropMe.data,
          wallet: wallet.data,
          limits: me.data.limits,
          at: Math.min(dropMe.dataUpdatedAt, wallet.dataUpdatedAt),
        }
      : null;
  const user = signedIn ? userStateOf({ you: live.you, last, rest }) : null;
  const reads = [me, dropMe, wallet];
  return {
    user,
    myHandle: signedIn ? (me.data?.handle ?? null) : null,
    failed: signedIn && user === null && reads.some((read) => read.isError),
    retry: () => {
      for (const read of reads) if (read.isError) void read.refetch();
    },
    retrying: reads.some((read) => read.isFetching),
  };
}
