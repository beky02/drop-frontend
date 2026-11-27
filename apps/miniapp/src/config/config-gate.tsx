"use client";

import type { ApiClient } from "@drop/api";
import { useEffect, type ReactNode } from "react";
import { api as appApi } from "../lib/api";
import { reloadPage } from "../lib/reload";
import { APP_BUILD } from "./app-build";
import { useConfig } from "./use-config";

/** The `minAppBuild` this tab last reloaded for: the same value again never reloads (no loop on a stale cache). */
export const RELOADED_FOR_KEY = "drop.config.reloadedFor";

const tabStore = (): Storage | undefined => {
  try {
    return typeof window === "undefined" ? undefined : window.sessionStorage;
  } catch {
    return undefined;
  }
};

/**
 * The app's config slot (F21c, filled by F25): starts the `/config` query for everything below it, and when the
 * server's `minAppBuild` is above this build (`APP_BUILD`) reloads the page once, for a fresh copy. The value it
 * reloaded for is kept in the tab, so a second answer with the same value never reloads again.
 */
export function ConfigGate({
  children,
  api = appApi,
  reload = reloadPage,
  storage = tabStore,
}: {
  children: ReactNode;
  api?: ApiClient;
  reload?: () => void;
  storage?: () => Storage | undefined;
}) {
  const config = useConfig(api);
  const needed = config.fromServer && config.minAppBuild > APP_BUILD ? config.minAppBuild : null;
  useEffect(() => {
    if (needed === null) return;
    const store = storage();
    let last: string | null = null;
    try {
      last = store?.getItem(RELOADED_FOR_KEY) ?? null;
    } catch {
      // A tab that can't store can't remember: it reloads at most once per page load (this effect's own run).
    }
    if (last === String(needed)) return;
    try {
      store?.setItem(RELOADED_FOR_KEY, String(needed));
    } catch {
      return; // can't remember it: never reload, or the next load would reload again
    }
    reload();
  }, [needed, reload, storage]);
  return children;
}
