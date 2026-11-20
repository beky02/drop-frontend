"use client";

import { queryClientConfig } from "@drop/api";
import { I18nProvider } from "@drop/i18n";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import { API_MODE, apiReady } from "../src/lib/api";

/** Client-side providers: all data is fetched in the browser (static export, CLAUDE.md rule 1). */
export function Providers({ children }: { children: ReactNode }) {
  // One client per app mount, never shared between renders. Its defaults (packages/api/src/query-client.ts):
  // queries retry only a network failure or a 5xx; offline fails fast into NETWORK (G3) instead of pausing;
  // mutations never retry unless a chargeable action opts in with shouldRetryMutation.
  const [queryClient] = useState(() => new QueryClient(queryClientConfig()));

  // Mock mode: start the MSW worker now, so it is ready before the first request (F01d). A live build folds this
  // branch away.
  useEffect(() => {
    if (API_MODE === "mock") {
      apiReady().catch((error: unknown) => console.error("The mock API didn't start:", error));
    }
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <I18nProvider>{children}</I18nProvider>
    </QueryClientProvider>
  );
}
