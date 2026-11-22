"use client";

// A user's write belongs to the identity whose screen was tapped (F04c K1). A mutation outlives its screen and TanStack
// resends it as a new request, which would speak for whoever holds the session then (F02d's D9 and F02e's E6 check
// each request, not the tap). So the tap's identity travels in the mutation's variables, and each request checks it.
import { ApiError, type ApiClient } from "@drop/api";
import { useMemo } from "react";
import type { Session, SessionSnapshot } from "./session";
import { useSession } from "./session-gate";

/** Whom an action speaks for. Put it in the mutation's variables at the tap, so resends and "Try again" keep it. */
export interface Acting {
  /** That identity still holds the session: check it before anything that follows an await (a sheet, a join). */
  current(): boolean;
  /**
   * Pass to every request of the action. It runs after the client has taken the token: a request that passes carries
   * that identity's token (session.fetch never sends it again as another, F02d D9). Otherwise nothing is sent and the
   * request fails `UNKNOWN`: never retried, and never read as a refusal, since an earlier attempt may have acted.
   */
  middleware: Parameters<ApiClient["use"]>;
}

export function actingAs(
  session: { getSnapshot(): Pick<SessionSnapshot, "identity"> },
  identity: number,
): Acting {
  const current = () => session.getSnapshot().identity === identity;
  return {
    current,
    middleware: [
      {
        onRequest({ request }) {
          if (current()) return request;
          throw new ApiError(
            { code: "UNKNOWN" },
            { cause: new Error("not sent: the session handed over after the tap") },
          );
        },
      },
    ],
  };
}

/**
 * The identity this render shows. A handler made by this render, and whatever it starts after an await, acts as it,
 * however late that runs.
 */
export function useActingAs(session: Session): Acting {
  const { identity } = useSession(session);
  return useMemo(() => actingAs(session, identity), [session, identity]);
}
