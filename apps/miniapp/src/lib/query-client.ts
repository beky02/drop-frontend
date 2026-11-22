import { ApiError, isUserScopedKey, queryClientConfig } from "@drop/api";
import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";
import { session as appSession } from "./api";
import type { Session } from "./session";

/**
 * The mini-app's QueryClient: the shared defaults (`queryClientConfig`) plus one app-wide rule — any query or
 * mutation answered `CONSENT_REQUIRED` means the server wants consent again, so the session asks for it and
 * `SessionGate` sends the user to A1 (design-spec §6, F02c). Every other error is the screen's to handle. Providers
 * also has it forget the previous user on a hand-over (`forgetPreviousUser`).
 */
export function createAppQueryClient(session: Session = appSession): QueryClient {
  const onError = (error: unknown) => {
    if (error instanceof ApiError && error.problem.code === "CONSENT_REQUIRED") {
      session.requireConsent();
    }
  };
  return new QueryClient({
    ...queryClientConfig(),
    queryCache: new QueryCache({ onError }),
    mutationCache: new MutationCache({ onError }),
  });
}

/**
 * The previous identity's data leaves the cache when the session's identity changes (F02d): every query answered for
 * its token (`isUserScopedKey`) is removed, its fetch in flight cancelled, and nothing is refetched for it. A mounted
 * reader is gated by `useSettledSession`, so the same publish re-renders it onto an empty query that fetches with the
 * next identity's token once enabled. Subscribed from Providers' effect; returns the stop. The identity can't change
 * before then (it never changes on the first sign-in), so there is nothing to catch up.
 */
export function forgetPreviousUser(
  queryClient: QueryClient,
  session: Pick<Session, "subscribe" | "getSnapshot"> = appSession,
): () => void {
  let identity = session.getSnapshot().identity;
  return session.subscribe(() => {
    const next = session.getSnapshot().identity;
    if (next === identity) return;
    identity = next;
    queryClient.removeQueries({ predicate: (query) => isUserScopedKey(query.queryKey) });
  });
}
