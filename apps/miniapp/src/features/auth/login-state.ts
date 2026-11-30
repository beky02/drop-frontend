// The phone login's state between its screens (F33): the number and its code's times in this tab's sessionStorage
// (the tab store: never the URL, cleared once signed in), the sign-up token in memory only (a reload on /signup starts
// again at /login). Times are the server's: each wait is kept as an instant on the server's clock with the offset
// taken from the same answer (`X-Server-Time`), so a device clock set wrong changes nothing (rule 4).
import { formatCountdown } from "@drop/core-ts";
import { useT } from "@drop/i18n";
import { useMemo, useSyncExternalStore } from "react";
import { createTabStore, tabStorage } from "../../lib/tab-store";

const KEY = "drop.login";
const store = createTabStore(tabStorage);

/** An instant on the server's clock (ms), and the server's lead over this device's when it was read. */
export interface ServerInstant {
  atMs: number;
  offsetMs: number;
}

export interface LoginState {
  /** `+2519…`: the user's own number, shown only on A2/A3 (rule 9). */
  phone: string;
  expires: ServerInstant;
  resend: ServerInstant;
}

const isInstant = (value: unknown): value is ServerInstant =>
  !!value &&
  Number.isSafeInteger((value as ServerInstant).atMs) &&
  Number.isSafeInteger((value as ServerInstant).offsetMs);

/** The stored value if it has the shape this module writes, else null. */
function parse(raw: string | null | undefined): LoginState | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as LoginState;
    return typeof value.phone === "string" &&
      /^\+251[79]\d{8}$/.test(value.phone) &&
      isInstant(value.expires) &&
      isInstant(value.resend)
      ? value
      : null;
  } catch {
    return null;
  }
}

export const loginState = {
  read: (): LoginState | null => parse(store.get(KEY)),
  write(state: LoginState): void {
    store.set(KEY, JSON.stringify(state));
  },
  clear(): void {
    store.set(KEY, null);
  },
};

/**
 * The login state for a screen: `undefined` in the exported HTML and while hydrating (the tab is read only in the
 * browser), then the tab's value, kept current as it is written or cleared.
 */
export function useLoginState(): LoginState | null | undefined {
  const raw = useSyncExternalStore(
    store.subscribe,
    () => store.get(KEY) ?? null,
    () => undefined,
  );
  return useMemo(() => (raw === undefined ? undefined : parse(raw)), [raw]);
}

/**
 * The server's clock minus this device's, from an answer's `X-Server-Time`: the server's clock in epoch ms (the
 * contract), taken at the round trip's middle, `serverTime − (sentAt + rtt/2)`, as the live socket's time sync does.
 * 0 without one, or with anything but whole epoch ms.
 */
export function serverOffsetMs(response: Response, sentAtMs: number, receivedAtMs: number): number {
  const header = response.headers.get("X-Server-Time")?.trim() ?? "";
  if (!/^\d{1,16}$/.test(header)) return 0;
  return Math.round(Number(header) - (sentAtMs + (receivedAtMs - sentAtMs) / 2));
}

/** `iso` (a time the server gave) as an instant on its clock, with the offset of the answer that gave it. */
export function instantOf(iso: string, offsetMs: number): ServerInstant {
  const atMs = Date.parse(iso);
  return { atMs: Number.isNaN(atMs) ? 0 : atMs, offsetMs };
}

/**
 * How a sign-in wait reads (F48b; the owner, 30 Nov 2026: "Yes, use minutes"): a minute or more in whole minutes, rounded
 * up ("Try again in 40 minutes": "በ1:00:00" reads as a time of day in Amharic), under a minute the countdown ("0:45").
 * On whole seconds, as `formatCountdown` rounds them up, so the countdown never shows "1:00".
 */
export function signInWait(ms: number): { minutes: number } | { time: string } {
  const seconds = ms <= 0 ? 0 : Math.ceil(ms / 1000);
  return seconds >= 60 ? { minutes: Math.ceil(seconds / 60) } : { time: formatCountdown(ms) };
}

/**
 * A sign-in wait's line on A2 and A3 (the limit, the lock, the resend; F48b): the approved key in minutes from a minute
 * up, else its `…Seconds` twin with the countdown, both from `signInWait` (review Q1, Q3: one rule, one place).
 */
export function useSignInWaitLine() {
  const t = useT("auth");
  return (key: "phRateLimited" | "otpLocked" | "resendIn", ms: number | null): string => {
    const reads = signInWait(ms ?? 0);
    return "minutes" in reads
      ? t(key, { minutes: reads.minutes })
      : // reads "auth.phRateLimitedSeconds", "auth.otpLockedSeconds", "auth.resendInSeconds"
        t(`${key}Seconds`, { time: reads.time });
  };
}

/** A wait of `seconds` from now (a `Retry-After`), as an instant on the server's clock. */
export function afterSeconds(
  seconds: number,
  offsetMs: number,
  clientNowMs = Date.now(),
): ServerInstant {
  return { atMs: clientNowMs + offsetMs + seconds * 1000, offsetMs };
}

let signupToken: string | null = null;
const tokenListeners = new Set<() => void>();

/** PROFILE_REQUIRED's token, for A4 only: in memory, never stored. */
export const signupTokenHolder = {
  get: () => signupToken,
  set: (token: string | null) => {
    signupToken = token;
    for (const listener of tokenListeners) listener();
  },
};

/** The sign-up token for A4: `undefined` in the exported HTML and while hydrating, then this page's memory. */
export function useSignupToken(): string | null | undefined {
  return useSyncExternalStore(
    (listener) => {
      tokenListeners.add(listener);
      return () => void tokenListeners.delete(listener);
    },
    () => signupToken,
    () => undefined,
  );
}

let notice: "signupExpired" | null = null;

/** A line A2 shows once on arrival (A4's token was refused: start again). In memory: a reload drops it. */
export const loginNotice = {
  peek: () => notice,
  take: () => {
    const shown = notice;
    notice = null;
    return shown;
  },
  set: (value: "signupExpired") => {
    notice = value;
  },
};
