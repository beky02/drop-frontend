// The mini-app's QueryClient defaults (apps/miniapp/app/providers.tsx).
import type { QueryClientConfig } from "@tanstack/react-query";
import { shouldRetryQuery } from "./retry";

/**
 * - Queries retry only a network failure or a 5xx (shouldRetryQuery); a coded answer is final.
 * - `networkMode: "always"`: TanStack's default ("online") pauses queries and mutations while the browser
 *   says it is offline, so a screen would sit on its skeleton instead of G3, and a locked bid or join would
 *   fire on its own when the signal returns. Here fetch fails fast into NETWORK and the policies decide.
 *   This doesn't stop every late send: a retry still pauses while the page is hidden, whatever the network mode, and
 *   resumes when it shows. So an action that retries must check at send time that it still may (the mini-app's
 *   `actingAs`, F04c).
 * - Mutations never retry by default; a chargeable action opts in with shouldRetryMutation.
 */
export function queryClientConfig(): QueryClientConfig {
  return {
    defaultOptions: {
      queries: { retry: shouldRetryQuery, networkMode: "always" },
      mutations: { networkMode: "always" },
    },
  };
}
