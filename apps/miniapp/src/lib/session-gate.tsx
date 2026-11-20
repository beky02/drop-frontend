"use client";

import { useT } from "@drop/i18n";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { session as appSession } from "./api";
import type { Session, SessionSnapshot } from "./session";

const IDLE: SessionSnapshot = { status: "idle", consentRequired: false };

/** The session's state for a component (re-renders when it changes). */
export function useSession(session: Session = appSession): SessionSnapshot {
  return useSyncExternalStore(session.subscribe, session.getSnapshot, () => IDLE);
}

const WELCOME = "/welcome";
const normalise = (path: string | null) => (path ?? "/").replace(/\/+$/, "") || "/";

/**
 * Starts the session, sends a user who hasn't consented to `/welcome` (A1, F02c) from any other route, and shows
 * the sign-in error with a retry in place of the route. A consented user is never redirected.
 */
export function SessionGate({
  children,
  session = appSession,
}: {
  children: ReactNode;
  session?: Session;
}) {
  const { status, consentRequired, error } = useSession(session);
  const pathname = usePathname();
  const router = useRouter();
  /** While "Try again" runs: the error it retries, so the screen stays as it was until the answer. */
  const [retrying, setRetrying] = useState<SessionSnapshot["error"] | null>(null);

  useEffect(() => {
    void session.start();
  }, [session]);

  const onWelcome = normalise(pathname) === WELCOME;
  const redirecting = status === "signed-in" && consentRequired && !onWelcome;
  useEffect(() => {
    if (redirecting) router.replace(WELCOME);
  }, [redirecting, router]);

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
  // A first-time user is on the way to /welcome: the route they opened never shows (or fetches) meanwhile.
  if (redirecting) return null;
  return children;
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
      <h1 ref={heading} tabIndex={-1} className="text-2xl font-bold focus:outline-none">
        {offline ? t("states.offTitle") : t("session.errorTitle")}
      </h1>
      <p className="text-base leading-6 text-slate-700">
        {offline ? t("states.offBody") : t("session.errorBody")}
      </p>
      <button
        type="button"
        onClick={onRetry}
        aria-disabled={busy}
        aria-busy={busy}
        className="mt-2 min-h-12 rounded-2xl bg-slate-900 px-4 text-base font-semibold text-white aria-disabled:opacity-60"
      >
        {t("common.tryAgain")}
      </button>
    </main>
  );
}
