"use client";

import { dropMeQuery, meQuery, walletQuery, type ApiClient } from "@drop/api";
import type { LiveDrop } from "@drop/live";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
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
  { api, session }: { api: ApiClient; session: Session },
): { user: UserState | null; myHandle: string | null } {
  const { signedIn } = useSettledSession(session);
  const me = useQuery({ ...meQuery(api), enabled: signedIn });
  const dropMe = useQuery({ ...dropMeQuery(api, dropId), enabled: signedIn });
  const wallet = useQuery({ ...walletQuery(api), enabled: signedIn });

  // The last `you` and how old the drop's REST answer was when it came: an answer after it is newer.
  const [last, setLast] = useState<LastYou | null>(null);
  if (live.you && last?.you !== live.you) setLast({ you: live.you, at: dropMe.dataUpdatedAt });

  const rest: RestUserState | null =
    dropMe.data && wallet.data && me.data
      ? {
          dropMe: dropMe.data,
          wallet: wallet.data,
          limits: me.data.limits,
          at: dropMe.dataUpdatedAt,
        }
      : null;
  return {
    user: signedIn ? userStateOf({ you: live.you, last, rest }) : null,
    myHandle: signedIn ? (me.data?.handle ?? null) : null,
  };
}
