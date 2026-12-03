import { ApiError, isUserScopedKey, queryClientConfig, queryKeys } from "@drop/api";
import {
  MutationCache,
  QueryCache,
  QueryClient,
  focusManager,
  notifyManager,
} from "@tanstack/react-query";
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
  focusManager.setEventListener(returnRule(Date.now, () => resumePaused(self.client)));
  /** The client the caches' handlers and the return rule act on, set once it exists. */
  const self: { client?: QueryClient } = {};
  const onError = (error: unknown) => {
    if (!(error instanceof ApiError)) return;
    const { code } = error.problem;
    if (code === "CONSENT_REQUIRED") session.requireConsent();
    // The server says the app's view is out of date (a flag turned off, a new consent version): `/config` is read
    // again by its next reader, not on a timer (F57b, the owner's "Decided").
    if (code === "CONSENT_REQUIRED" || code === "FLAG_OFF") {
      void self.client?.invalidateQueries({ queryKey: queryKeys.config, refetchType: "none" });
    }
  };
  const client = new QueryClient({
    ...queryClientConfig(),
    queryCache: new QueryCache({ onError }),
    mutationCache: new MutationCache({
      onError: (error, variables) => {
        if ((variables as { as?: Acting } | undefined)?.as?.current() === false) return;
        onError(error);
      },
    }),
  });
  self.client = client;
  return client;
}

/**
 * How long the page must have been hidden for its return to count (F57b, the owner's stance): a glance at an SMS or a
 * notification costs nothing. The live client closes its socket after the same 30 s.
 */
export const RETURN_AFTER_MS = 30_000;

/**
 * TanStack's focus listener with the return rule (F57b): a return to the app refetches what is past its lifetime only
 * after the page was hidden `RETURN_AFTER_MS` or more. While hidden, intervals pause as before (TanStack reads the
 * page's visibility itself). A shorter absence refetches nothing, but `onShortReturn` resumes what paused while hidden
 * (a retry falls due while the page is hidden waits for it to show, review L1). Installed by `createAppQueryClient`.
 */
export function returnRule(now: () => number = Date.now, onShortReturn: () => void = () => {}) {
  return (onFocus: (focused?: boolean) => void) => {
    if (typeof window === "undefined" || typeof document === "undefined") return undefined;
    let hiddenAt: number | null = null;
    const listener = () => {
      if (document.visibilityState === "hidden") {
        hiddenAt ??= now();
        return;
      }
      if (hiddenAt === null) return; // shown without having been hidden: not a return
      const away = now() - hiddenAt;
      hiddenAt = null;
      if (away >= RETURN_AFTER_MS) onFocus();
      else onShortReturn();
    };
    window.addEventListener("visibilitychange", listener, false);
    return () => window.removeEventListener("visibilitychange", listener);
  };
}

/**
 * What paused while the page was hidden goes on, as TanStack's own focus signal would resume it, but without its
 * refetches (F57b review L1): a bid's or a join's resend (same key), a read's retry. A query's `onOnline` continues its
 * paused retry; its refetch-on-reconnect only joins that fetch.
 */
function resumePaused(client: QueryClient | undefined) {
  if (!client) return;
  void client.resumePausedMutations();
  for (const query of client.getQueryCache().getAll()) {
    if (query.state.fetchStatus === "paused") query.onOnline();
  }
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
