import { ApiError, isUserScopedKey, queryClientConfig } from "@drop/api";
import { MutationCache, QueryCache, QueryClient, notifyManager } from "@tanstack/react-query";
import type { Acting } from "./acting-as";
import { session as appSession } from "./api";
import type { Session } from "./session";

/**
 * The mini-app's QueryClient: the shared defaults (`queryClientConfig`) plus one app-wide rule — any query or
 * mutation answered `CONSENT_REQUIRED` means the server wants consent again, so the session asks for it and
 * `SessionGate` sends the user to A1 (design-spec §6, F02c). Every other error is the screen's to handle. Providers
 * also has it forget the previous user on a hand-over (`forgetPreviousUser`). A write's answer that lands after a
 * hand-over is the previous identity's: it doesn't ask the next one for consent (F04c K6).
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
    mutationCache: new MutationCache({
      onError: (error, variables) => {
        if ((variables as { as?: Acting } | undefined)?.as?.current() === false) return;
        onError(error);
      },
    }),
  });
}

/**
 * The previous identity's data leaves the cache when the session's identity changes (F02d). Every query answered for
 * its token (`isUserScopedKey`) is reset, then removed:
 * - the reset cancels its fetch in flight and tells every mounted reader at once, even one the session publish
 *   doesn't re-render (review Q2); nothing is refetched for the previous identity;
 * - the removal means each reader's next render builds an empty query that fetches with the next identity's token.
 * Subscribed from Providers' effect; returns the stop. The identity can't change before then (it never changes on the
 * first sign-in), so there is nothing to catch up.
 */
export function forgetPreviousUser(
  queryClient: QueryClient,
  session: Pick<Session, "subscribe" | "getSnapshot"> = appSession,
): () => void {
  let identity = session.getSnapshot().identity;
  return session.subscribe(() => {
    const next = session.getSnapshot().identity;
    if (next === identity) return;
    const predicate = (query: { queryKey: readonly unknown[] }) => isUserScopedKey(query.queryKey);
    notifyManager.batch(() => {
      for (const query of queryClient.getQueryCache().findAll({ predicate })) query.reset();
      queryClient.removeQueries({ predicate });
    });
    // Only once the previous identity's data is gone: a throw above leaves it to the next change to try again (SEC3).
    identity = next;
  });
}
