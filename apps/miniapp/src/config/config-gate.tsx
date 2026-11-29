"use client";

import type { ApiClient } from "@drop/api";
import { useEffect, useRef, type ReactNode } from "react";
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

/** The live room: a reload there could drop a bid on its way (its answer would never be shown). */
const inLiveRoomNow = () =>
  typeof window !== "undefined" && window.location.pathname.startsWith("/drop/live");

/**
 * The app's config slot (F21c, filled by F25): starts the `/config` query for everything below it, and when the
 * server's `minAppBuild` is above this build (`APP_BUILD`) reloads the page once, for a fresh copy. The value it
 * reloaded for is kept in the tab, so a second answer with the same value never reloads again.
 *
 * It decides once per page load, on the first answer from the server: a later refetch (a WebView resume, a minute
 * later) never reloads mid-drop. In the live room it doesn't reload at all; the next page load checks again.
 */
export function ConfigGate({
  children,
  api = appApi,
  reload = reloadPage,
  storage = tabStore,
  inLiveRoom = inLiveRoomNow,
}: {
  children: ReactNode;
  api?: ApiClient;
  reload?: () => void;
  storage?: () => Storage | undefined;
  inLiveRoom?: () => boolean;
}) {
  const config = useConfig(api);
  const decided = useRef(false);
  const answered = config.fromServer ? config.minAppBuild : null;
  useEffect(() => {
    if (answered === null || decided.current) return;
    decided.current = true;
    if (answered <= APP_BUILD || inLiveRoom()) return;
    const needed = answered;
    // A tab that can't remember what it reloaded for never reloads: the next load would reload again, forever (a
    // WebView with storage off or blocked, or a write that fails or is dropped silently: read back, F12a Q1).
    const store = storage();
    if (!store) return;
    let last: string | null;
    try {
      last = store.getItem(RELOADED_FOR_KEY);
      if (last === String(needed)) return;
      store.setItem(RELOADED_FOR_KEY, String(needed));
      if (store.getItem(RELOADED_FOR_KEY) !== String(needed)) return;
    } catch {
      return;
    }
    reload();
  }, [answered, reload, storage, inLiveRoom]);
  return children;
}
