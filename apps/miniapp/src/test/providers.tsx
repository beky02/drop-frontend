// Test helpers (never imported by app code): the parts of app/providers.tsx a screen test needs around its tree.
import type { QueryClient } from "@tanstack/react-query";
import { useEffect, type ReactNode } from "react";
import { forgetPreviousUser } from "../lib/query-client";
import type { Session } from "../lib/session";

/**
 * Providers' hand-over rule (F02d): the previous identity's queries leave the cache when the session's identity
 * changes. An effect of a parent, as in Providers, so it subscribes after everything below it.
 */
export function ForgetPreviousUser({
  client,
  session,
  children,
}: {
  client: QueryClient;
  session: Session;
  children: ReactNode;
}) {
  useEffect(() => forgetPreviousUser(client, session), [client, session]);
  return children;
}
