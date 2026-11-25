"use client";

import { useT } from "@drop/i18n";
import { usePathname, useRouter } from "next/navigation";
import { Fragment, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { session as appSession } from "./api";
import type { Session, SessionSnapshot } from "./session";

const IDLE: SessionSnapshot = { status: "idle", consentRequired: false, identity: 0 };

/** The session's state for a component (re-renders when it changes). */
export function useSession(session: Session = appSession): SessionSnapshot {
  return useSyncExternalStore(session.subscribe, session.getSnapshot, () => IDLE);
}

const WELCOME = "/welcome";
const HOME = "/";
const normalise = (path: string | null) => (path ?? "/").replace(/\/+$/, "") || "/";

/**
 * Starts the session and owns consent routing: a user who hasn't consented is sent to `/welcome` (A1) from any other
 * route; anyone else on `/welcome` — a consented user, the user whose consent was just recorded, or someone without a
 * session (outside telebirr: nothing to consent with) — is sent Home (F02c). The target is fixed, never taken from the
 * URL. Shows the sign-in error with a retry in place of the route. The route is keyed on the session's identity: a
 * hand-over remounts it, so nothing a screen kept for the previous identity (a finished action, a ref, an open sheet)
 * reaches the next one (F02e); a refresh keeps it.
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

  const onWelcome = normalise(pathname) === WELCOME;
  const toWelcome = status === "signed-in" && consentRequired && !onWelcome;
  const toHome =
    onWelcome && (status === "anonymous" || (status === "signed-in" && !consentRequired));
  const redirect = toWelcome ? WELCOME : toHome ? HOME : null;
  useEffect(() => {
    if (redirect) router.replace(redirect);
  }, [redirect, router]);

  const shown = status === "error" ? error : retrying && status === "signing-in" ? retrying : null;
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
      <h1 ref={heading} tabIndex={-1} className="text-display focus:outline-none">
        {offline ? t("states.offTitle") : t("session.errorTitle")}
      </h1>
      <p className="text-body text-v1-body">
        {offline ? t("states.offBody") : t("session.errorBody")}
      </p>
      <button
        type="button"
        onClick={onRetry}
        aria-disabled={busy}
        aria-busy={busy}
        className="mt-2 min-h-12 rounded-btn bg-indigo px-4 text-body font-bold text-white aria-disabled:opacity-60"
      >
        {t("common.tryAgain")}
      </button>
    </main>
  );
}
