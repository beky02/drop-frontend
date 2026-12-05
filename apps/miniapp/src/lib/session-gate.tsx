"use client";

import { useT } from "@drop/i18n";
import { usePathname, useRouter } from "next/navigation";
import { Fragment, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { ROUTE_PATHS } from "../route-paths";
import { session as appSession } from "./api";
import { SIGN_IN_PAGES, signInSheetOnHome } from "./sign-in-pages";
import type { Session, SessionSnapshot } from "./session";

const IDLE: SessionSnapshot = { status: "idle", consentRequired: false, identity: 0 };

/** The session's state for a component (re-renders when it changes). */
export function useSession(session: Session = appSession): SessionSnapshot {
  return useSyncExternalStore(session.subscribe, session.getSnapshot, () => IDLE);
}

const WELCOME = "/welcome";
const HOME = "/";
const normalise = (path: string | null) => (path ?? "/").replace(/\/+$/, "") || "/";

/** The routes only a signed-in user may open (F33): `/me` and `/claim` with everything under them, and these. */
const PROTECTED_TREES = ["/me", "/claim"];
const PROTECTED = new Set(["/drop/wait", "/drop/joining", "/drop/joined", "/drop/live"]);
/** An encoded character or a `.`/`..` segment: no route has one, and a web server may resolve it to another page. */
const UNRESOLVED = /%|(^|\/)\.\.?(\/|$)/;
export const isProtected = (pathname: string): boolean => {
  // `/practice/..%2Fme/` reaches Me through nginx's decoding, while the router's pathname keeps it as typed: such a
  // path is protected (security review SEC1, F60; F66a).
  if (UNRESOLVED.test(pathname)) return true;
  // A static host serves a page by its exported file too (`/drop/live/index.html`), and nginx merges a doubled slash:
  // read as the page they name (security review SEC1, F66a). An unknown path stays open: not-found (F34b AC 3).
  const path = normalise(pathname.replace(/\/{2,}/g, "/").replace(/\/index\.html$/, "/"));
  return (
    PROTECTED.has(path) ||
    PROTECTED_TREES.some((tree) => path === tree || path.startsWith(`${tree}/`))
  );
};

/**
 * The Terms and Privacy pages (F61): open to anyone, and a signed-in user who owes consent, or whose sign-in failed,
 * reads them in place: the consent view links here, so its reader must be able to read the terms. Exactly these two
 * paths, as typed: nothing else under `/legal/`, and no encoded or `..` path a server may resolve to another page
 * (security review SEC1, F61).
 */
const LEGAL_PAGES = new Set(["/legal/terms", "/legal/privacy"]);
const isLegal = (path: string) => LEGAL_PAGES.has(path);

const BASE = "https://drop.invalid";

/**
 * `next` from the URL, only when it is one of the app's own routes (F33a D6): its path and query, else null. Never
 * another origin (`//host`, `/\host`, a scheme, a control character the URL parser drops), never a path that resolves
 * to `//`, never a sign-in page (no loop), never anything outside routes.ts.
 */
export function safeNext(value: string | null): string | null {
  if (!value?.startsWith("/") || value.startsWith("//") || value.includes("\\")) return null;
  let url: URL;
  try {
    url = new URL(value, BASE);
  } catch {
    return null;
  }
  const path = normalise(url.pathname);
  if (url.origin !== BASE || !ROUTE_PATHS.has(path) || SIGN_IN_PAGES.has(path)) return null;
  // Its dots resolved, `/.//` is `//`: Home by its normalised path, but no route the router can take (F12a SEC1).
  if (url.pathname.startsWith("//")) return null;
  return `${url.pathname}${url.search}`;
}

/** Where the user is now, as `next` for A1: the path and query (never the hash). */
const here = (pathname: string | null) =>
  `${pathname ?? HOME}${typeof window === "undefined" ? "" : window.location.search}`;

/** The way back: where the user is, or from a sign-in page that page's own `next` (never the sign-in page). */
const wayBack = (pathname: string | null) =>
  SIGN_IN_PAGES.has(normalise(pathname)) ? currentNext() : safeNext(here(pathname));

/** The consent view with the way back: `next` only when there is somewhere to come back to. */
const welcomeFor = (pathname: string | null) => {
  const next = wayBack(pathname);
  return next ? `${WELCOME}?next=${encodeURIComponent(next)}` : WELCOME;
};

/** Set by Me's Log out just before it signs out: the gate's next trip to Welcome carries no `next` (F66a, QA1). */
let loggingOut = false;
/**
 * Me's Log out: the user's own sign-out, so the gate's trip to Welcome carries no `next` (F66a, QA1). Marked only when
 * there is a session to end (its sign-out publishes "anonymous" at once): a sign-out that does nothing leaves no mark
 * for a later, unrelated end (review SEC2, Q4).
 */
export const logOut = (session: Session): Promise<void> => {
  loggingOut = session.getSnapshot().status === "signed-in";
  return session.signOut();
};

/** This page's `?next=` when it is safe (D6), else null. Read from the URL only in effects and handlers. */
const currentNext = (): string | null =>
  safeNext(
    typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("next"),
  );

/** The page a sign-in page sends a signed-in user to: `?next=` when it is safe, else Home. */
const leaveSignIn = () => currentNext() ?? HOME;

/**
 * Starts the session and owns the routing around it (F33a; F02c before it):
 * - an anonymous user on a protected route gets the sign-in sheet over Home (`/?sheet=signin&…&next=<that path and
 *   query>`, F79; A1 before it);
 * - a signed-in user who hasn't consented goes to `/welcome`, which shows the consent view, with `next` the same way;
 * - a signed-in user who has consented leaves A1 and the login pages for `next` when it is one of routes.ts's paths
 *   (D6), else Home.
 * Every other route is public: screens before login. The target is read from the URL only through `safeNext`. Shows
 * the sign-in error with a retry in place of the route, except on A1, which shows it itself (its telebirr button). The
 * route is keyed on the session's identity: a hand-over remounts it, so nothing a screen kept for the previous identity
 * (a finished action, a ref, an open sheet) reaches the next one (F02e); a refresh keeps it.
 */
export function SessionGate({
  children,
  session = appSession,
}: {
  children: ReactNode;
  session?: Session;
}) {
  const { status, consentRequired, error, identity } = useSession(session);
  const pathname = usePathname();
  const router = useRouter();
  /** While "Try again" runs: the error it retries, so the screen stays as it was until the answer. */
  const [retrying, setRetrying] = useState<SessionSnapshot["error"] | null>(null);

  useEffect(() => {
    void session.start();
  }, [session]);

  const path = normalise(pathname);
  const onWelcome = path === WELCOME;
  const toWelcome =
    !onWelcome &&
    ((status === "signed-in" && consentRequired && !isLegal(path)) ||
      (status === "anonymous" && isProtected(path)));
  const toNext = SIGN_IN_PAGES.has(path) && status === "signed-in" && !consentRequired;
  const redirect = toWelcome ? "welcome" : toNext ? "next" : null;
  useEffect(() => {
    // The user's own Log out (Me, F66a QA1): plain Welcome, so the next sign-in goes Home (03-flows §1b); a session
    // that ended by itself keeps the way back to the page it was on. The mark is spent on the first anonymous run.
    const ownLogOut = status === "anonymous" && loggingOut;
    if (status === "anonymous") loggingOut = false;
    // Signed out: the sign-in sheet over Home (F79), with the way back unless the user logged out themself.
    if (redirect)
      router.replace(
        redirect === "next"
          ? leaveSignIn()
          : status === "anonymous"
            ? signInSheetOnHome("general", ownLogOut ? null : wayBack(pathname))
            : welcomeFor(pathname),
      );
  }, [redirect, pathname, router, status]);

  const failed = status === "error" ? error : retrying && status === "signing-in" ? retrying : null;
  // A1 and the login pages are where a failed sign-in is recovered from: they stay (A1 shows it itself). The Terms and
  // Privacy need no session: they stay readable (F61, quality review Q1).
  const shown = SIGN_IN_PAGES.has(path) || isLegal(path) ? null : failed;
  if (shown) {
    return (
      <SignInError
        offline={shown === "offline"}
        busy={retrying !== null}
        onRetry={() => {
          if (retrying) return; // one retry at a time
          setRetrying(shown);
          void session.retry().finally(() => setRetrying(null));
        }}
      />
    );
  }
  // On the way to /welcome or Home: the route the user opened never shows (or fetches) meanwhile.
  if (redirect) return null;
  return <Fragment key={identity}>{children}</Fragment>;
}

/**
 * Sign-in failed: G3's copy when offline, else the generic error; "Try again" signs in with a new code. It replaces
 * the route, so focus moves to its heading (screen readers read it), and again when a retry fails. The button stays
 * focusable while busy (`aria-disabled`, taps ignored) rather than `disabled`, which would drop focus.
 */
function SignInError({
  offline,
  busy,
  onRetry,
}: {
  offline: boolean;
  busy: boolean;
  onRetry: () => void;
}) {
  const t = useT();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!busy) heading.current?.focus();
  }, [busy]);
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-3 px-4 py-6">
      <h1 ref={heading} tabIndex={-1} className="text-h1 focus:outline-none">
        {offline ? t("states.offTitle") : t("session.errorTitle")}
      </h1>
      <p className="text-v2-para text-text-2">
        {offline ? t("states.offBody") : t("session.errorBody")}
      </p>
      <button
        type="button"
        onClick={onRetry}
        aria-disabled={busy}
        aria-busy={busy}
        className="mt-2 min-h-12 rounded-v2-btn bg-indigo px-4 text-v2-para font-bold text-white aria-disabled:opacity-60"
      >
        {t("common.tryAgain")}
      </button>
    </main>
  );
}
