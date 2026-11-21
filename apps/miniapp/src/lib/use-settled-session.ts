"use client";

import { session as appSession } from "./api";
import type { Session } from "./session";
import { useSession } from "./session-gate";

/**
 * Where the session stands for a screen's reads: `settled` once it is signed in or there is none (a browser outside
 * telebirr); `signedIn` only with a token. Nothing is fetched before it settles, so an anonymous answer (no
 * `isRegistered`) is never fetched for a user who is about to be signed in (F04a Home, F04b Detail).
 */
export function useSettledSession(session: Session = appSession) {
  const { status } = useSession(session);
  return {
    settled: status === "signed-in" || status === "anonymous",
    signedIn: status === "signed-in",
  };
}
