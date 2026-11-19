"use client";

import { shouldRetryQuery } from "@drop/api";
import { I18nProvider } from "@drop/i18n";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";

/** Client-side providers: all data is fetched in the browser (static export, CLAUDE.md rule 1). */
export function Providers({ children }: { children: ReactNode }) {
  // One client per app mount, never shared between renders. Queries retry only a network failure or a
  // 5xx; a coded answer (404, 409…) is final. Mutations never retry unless a chargeable action opts in
  // with shouldRetryMutation (same variables → same Idempotency-Key).
  const [queryClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: shouldRetryQuery } } }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <I18nProvider>{children}</I18nProvider>
    </QueryClientProvider>
  );
}
