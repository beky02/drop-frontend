"use client";

// Back goes where the user came from (F40, the owner's bug of 29 Nov 2026). A page reached from another page of this
// app in this visit goes back to it (the router's back); a page opened first (a deep or shared link, a reload, a
// notification from outside) goes to its fallback, the sensible parent each screen names. The app records its own
// history entries: each one it writes is stamped with its place in this visit, so Back never leaves the app, whatever
// the telebirr host or another site put before it (`history.length` counts those too).
import type { KitLinkProps } from "@drop/ui/kit";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useLayoutEffect, type MouseEvent } from "react";

/** The stamp's field in an entry's `history.state`, beside the router's own (`__NA`, its tree): kept on every write. */
const STAMP = "__dropBack";

/** An entry's place in this visit, or null for one the app didn't write (before it loaded, or another visit's). */
function stampOf(state: unknown): number | null {
  const value =
    state !== null && typeof state === "object" ? (state as Record<string, unknown>)[STAMP] : null;
  return typeof value === "number" && Number.isInteger(value) ? value : null;
}

const stamped = (data: unknown, at: number) => ({
  ...(data !== null && typeof data === "object" ? data : {}),
  [STAMP]: at,
});

export interface BackHistory {
  /** Whether the entry before this one is a page of this app reached in this visit (and not a sign-in page). */
  canGoBack(): boolean;
  /** Counts the page the user is on as the visit's first: nothing behind it counts (tests). */
  restart(): void;
  /** Puts the window's history functions back (tests). */
  dispose(): void;
}

/**
 * The sign-in pages: never a page to go back to. The gate leaves them for `next` by a replace, so the entries behind
 * the page signed in to are Welcome and the phone step; going back to them would bounce straight back (review Q1).
 */
const SIGN_IN = new Set(["/welcome", "/login", "/login/code", "/signup"]);
const pathOf = (pathname: string) => pathname.replace(/\/+$/, "") || "/";

/**
 * Records the app's own history entries on `win`: every `pushState` (the router's, a link's) moves one place on,
 * every `replaceState` keeps the place, and a Back or Forward (`popstate`) lands on the place its entry was stamped
 * with. Each place remembers its page's path. The page the visit started on (a reload included) is the first place:
 * nothing before it counts, so a reload or a deep link goes to the fallback, never to whatever the history held before.
 */
export function createBackHistory(win: Window): BackHistory {
  const history = win.history;
  const push = history.pushState;
  const replace = history.replaceState;
  let start = stampOf(history.state) ?? 0;
  let place = start;
  let highest = start;
  const paths = new Map<number, string>();
  const here = () => paths.set(place, pathOf(win.location.pathname));
  history.pushState = function pushState(data, unused, url) {
    // Counted once the browser took it: a push it refused (a throw) leaves the place as it was (review SEC1), and so
    // does one it dropped without a word (its entry isn't the one we stamped), or a later replace would stamp the first
    // page as if one were behind it (F12f, security N1).
    const result = push.call(history, stamped(data, place + 1), unused, url);
    if (stampOf(history.state) !== place + 1) return result;
    place += 1;
    highest = Math.max(highest, place);
    here();
    return result;
  };
  history.replaceState = function replaceState(data, unused, url) {
    const result = replace.call(history, stamped(data, place), unused, url);
    here();
    return result;
  };
  /** A new visit from the entry the user is on: stamped past every place used, nothing behind it counted. */
  const restartHere = (state: unknown) => {
    place = highest + 1;
    highest = place;
    start = place;
    // No URL: the router isn't asked to follow anything.
    replace.call(history, stamped(state, place), "");
    here();
  };
  // Stamp the entry the visit starts on.
  replace.call(history, stamped(history.state, place), "");
  here();
  const onPop = (event: PopStateEvent) => {
    const stamp = stampOf(event.state);
    // An entry the app didn't write (a fragment, another visit's): a new visit starts there (review Q2).
    if (stamp === null) restartHere(event.state);
    else place = stamp;
  };
  win.addEventListener("popstate", onPop);
  return {
    canGoBack() {
      // The entry as the browser holds it: a push it dropped without a word left no stamp past the start (SEC1).
      const at = stampOf(history.state);
      if (at === null || at <= start) return false;
      const before = paths.get(at - 1);
      return before !== undefined && !SIGN_IN.has(before);
    },
    restart: () => restartHere(history.state),
    dispose() {
      history.pushState = push;
      history.replaceState = replace;
      win.removeEventListener("popstate", onPop);
    },
  };
}

let installed: BackHistory | null = null;

/** The app's one record, installed on first use in the browser (the layout mounts `<BackHistoryRecord />`). */
export function backHistory(): BackHistory | null {
  if (typeof window === "undefined") return null;
  installed ??= createBackHistory(window);
  return installed;
}

/**
 * Mounted once in the root layout, before `<Providers>`: its layout effect runs before any effect of the screens
 * (a later sibling's subtree) and before the router's own history patch (an ancestor's effect), so the first push is
 * counted. The router's first write is a replace, which the install's own stamp covers anyway (review Q3).
 */
export function BackHistoryRecord() {
  useLayoutEffect(() => {
    backHistory();
  }, []);
  return null;
}

/** A path inside this app: one leading slash, never `//host` or a scheme (a fallback is never a URL from data). */
export function isInAppPath(path: string): path is `/${string}` {
  return /^\/(?![/\\])/.test(path) && !/[\s\\]/.test(path);
}

/**
 * A back control's click: back to the previous page when it is this app's from this visit, else to `fallback` in its
 * place (a replace: the page opened first doesn't stay behind its parent). A modified click (a new tab) is the
 * browser's. The control keeps `fallback` as its `href`.
 */
export function useBack(fallback: `/${string}`) {
  if (!isInAppPath(fallback))
    throw new Error(`Back's fallback must be an in-app path: ${fallback}`);
  const router = useRouter();
  return useCallback(
    (event?: MouseEvent<HTMLElement>) => {
      if (
        event &&
        (event.defaultPrevented ||
          event.button !== 0 ||
          event.metaKey ||
          event.ctrlKey ||
          event.shiftKey ||
          event.altKey)
      )
        return;
      event?.preventDefault();
      if (backHistory()?.canGoBack()) router.back();
      else router.replace(fallback);
    },
    [router, fallback],
  );
}

/**
 * Before a push from a URL that carries `?sheet=` (the join → You're in, the live join → the room): the sheet leaves
 * the URL in place first, so Back lands on the page without it. The router's state is left as it is (the entry keeps
 * its tree; on Back it reads the URL, which no longer opens the sheet).
 */
export function dropSheetFromUrl(win: Window = window) {
  const url = new URL(win.location.href);
  if (!url.searchParams.has("sheet")) return;
  url.searchParams.delete("sheet");
  // The whole URL, never a path: a path starting with `//` would read as another host (review SEC2).
  win.history.replaceState(win.history.state, "", url.href);
}

/**
 * A back control's link: `href` is its fallback (and what a long press or a new tab opens); a tap goes back as
 * `useBack` says. Fits the kit's `Link` (BackBar's back link) and the screens' own back links.
 */
export function BackLink({ href, ...props }: KitLinkProps) {
  if (!isInAppPath(href)) throw new Error(`Back's fallback must be an in-app path: ${href}`);
  const back = useBack(href);
  return <Link href={href} prefetch={false} onClick={back} {...props} />;
}
