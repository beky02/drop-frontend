import { ApiError, queryClientConfig } from "@drop/api";
import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";
import { session as appSession } from "./api";
import type { Session } from "./session";

/**
 * The mini-app's QueryClient: the shared defaults (`queryClientConfig`) plus one app-wide rule — any query or
 * mutation answered `CONSENT_REQUIRED` means the server wants consent again, so the session asks for it and
 * `SessionGate` sends the user to A1 (design-spec §6, F02c). Every other error is the screen's to handle.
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
