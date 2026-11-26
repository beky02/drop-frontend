"use client";

import { I18nProvider } from "@drop/i18n";
import { QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import { ConfigGate } from "../src/config/config-gate";
import { LocaleSync } from "../src/features/locale/locale-sync";
import { API_MODE, apiReady, session } from "../src/lib/api";
import { AppLiveProvider, createMiniappLive } from "../src/lib/live";
import { ROOT_MESSAGES } from "../src/lib/root-messages";
import { createAppQueryClient, forgetPreviousUser } from "../src/lib/query-client";
import { SessionGate } from "../src/lib/session-gate";
import { AppShell } from "../src/shell/app-shell";

/** Client-side providers: all data is fetched in the browser (static export, CLAUDE.md rule 1). */
export function Providers({ children }: { children: ReactNode }) {
  // One client per app mount, never shared between renders. Its defaults (packages/api/src/query-client.ts):
  // queries retry only a network failure or a 5xx; offline fails fast into NETWORK (G3) instead of pausing;
  // mutations never retry unless a chargeable action opts in with shouldRetryMutation. A CONSENT_REQUIRED answer
  // anywhere sends the user to A1 (src/lib/query-client.ts, F02c).
  const [queryClient] = useState(() => createAppQueryClient());
  // The live socket (F05b): one client for the app, rebuilt when the session's identity changes; nothing opens until
  // a screen follows a drop with useLiveDrop (F06, F07).
  const [live] = useState(() => createMiniappLive(queryClient));
  // On the same signal, every query answered for the previous identity's token leaves the cache (F02d).
  useEffect(() => forgetPreviousUser(queryClient, session), [queryClient]);

  // Mock mode: start the MSW worker now, so it is ready before the first request (F01d). A live build folds this
  // branch away.
  useEffect(() => {
    if (API_MODE === "mock") {
      apiReady().catch((error: unknown) => console.error("The mock API didn't start:", error));
    }
  }, []);

  // The session signs in through telebirr (or restores the stored one), sends a first-time user to /welcome and
  // shows a failed sign-in with a retry; the locale follows /me once signed in (F02b). The root's copy is what the
  // shell reads on every route; each page adds its own (`WithMessages`, F21d).
  return (
    <QueryClientProvider client={queryClient}>
      <I18nProvider messages={ROOT_MESSAGES}>
        <LocaleSync />
        <AppLiveProvider live={live}>
          <SessionGate>
            {/* The slots (F21c): F25's config gate around F24's shell, around every page. */}
            <ConfigGate>
              <AppShell>{children}</AppShell>
            </ConfigGate>
          </SessionGate>
        </AppLiveProvider>
      </I18nProvider>
    </QueryClientProvider>
  );
}
