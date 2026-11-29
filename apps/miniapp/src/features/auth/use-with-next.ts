"use client";

import { useSyncExternalStore } from "react";
import { withNext } from "../../lib/session-gate";

const noChanges = () => () => {};

/**
 * `path` with this page's safe `?next=` (F33), for a link's `href`: the plain path in the exported HTML and while
 * hydrating, then with `next` (the URL is read only in the browser, never during prerender).
 */
export function useWithNext(path: `/${string}`): `/${string}` {
  return useSyncExternalStore(
    noChanges,
    () => withNext(path) as `/${string}`,
    () => path,
  );
}
