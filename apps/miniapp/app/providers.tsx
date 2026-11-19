"use client";

import { I18nProvider } from "@drop/i18n";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";

/** Client-side providers: all data is fetched in the browser (static export, CLAUDE.md rule 1). */
export function Providers({ children }: { children: ReactNode }) {
  // One client per app mount, never shared between renders.
  const [queryClient] = useState(() => new QueryClient());

  return (
    <QueryClientProvider client={queryClient}>
      <I18nProvider>{children}</I18nProvider>
    </QueryClientProvider>
  );
}
