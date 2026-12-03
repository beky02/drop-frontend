// The sessions the mock has handed out, and the handle rule every handle answer applies (F30c).
import type { components } from "../../../schema";
import type { HandleRuleReason } from "../../../problem";
import { ETHIOPIC, LATIN } from "../config/fixtures";

export const createStore = () => ({
  /**
   * Sessions (F02b): access tokens `mock-access-<n>` with `n` below `accessTokensValidFrom` answer 401
   * UNAUTHENTICATED on user operations (any other token passes); each refresh token works once (reuse revokes the
   * family, drop-backend B04). Expire every session so far: `db.auth.accessTokensValidFrom = db.counters.session + 1`.
   */
  auth: {
    accessTokensValidFrom: 0,
    usedRefreshTokens: [] as string[],
    /**
     * Each refresh's rotation (0.13.37, B16g): when (ms) and the token it issued, by the token it used. A used token sent
     * again within REFRESH_RETRY_WINDOW_MS, while the token it issued is unused and no retry was taken, is the one
     * lost-answer retry: a fresh pair, the first issued token replaced.
     */
    refreshRotations: {} as Record<string, { atMs: number; issued: string; retried: boolean }>,
    /** How many refreshes rotate and then lose their answer (a network error): the server used the token (F68). */
    loseRefreshAnswers: 0,
    /**
     * The phone login (F33): the live code's number, when it expires (ms), wrong tries left, and whether it was used;
     * the right code is always MOCK_OTP_CODE. Null before any `POST /auth/otp/request`.
     */
    otp: null as {
      phone: string;
      expiresAtMs: number;
      /** Before this, a repeat request answers the same 202 and keeps this code. */
      resendAtMs: number;
      triesLeft: number;
      used: boolean;
    } | null,
    /** A number locked by its last wrong try, until then (ms). */
    lockedUntilMs: {} as Record<string, number>,
    /** Sign-up tokens handed out by PROFILE_REQUIRED and not used yet (`mock-signup-<n>`). */
    signupTokens: [] as string[],
    /**
     * Sessions revoked by a verify's or sign-up's replay (0.13.25: a fresh one is minted, the held one revoked): their
     * access token answers 401, their refresh token 401 (no reuse alarm). The mock keeps no families: only that one.
     */
    revokedSessions: [] as number[],
    /** Each number's verify checks (ms), whatever they answered: 6 in 10 minutes, then 429 (0.13.25). */
    checks: {} as Record<string, number[]>,
  },
});

/** The verify checks one number may have in a window (the contract's 429: 6 per number and network in 10 minutes). */
export const OTP_CHECKS = { max: 6, windowMs: 10 * 60_000 } as const;
/** How long a repeat with the first's key and body may mint again (the contract): verify 2 minutes, sign-up 15. */
export const REPLAY_WINDOW_MS = { verify: 2 * 60_000, signup: 15 * 60_000 } as const;

/** The sessions handed out so far (`mock-access-<n>`, `mock-refresh-<n>`), and the sign-up tokens. */
export const createCounters = () => ({ session: 0, signup: 0 });

/** The mock's one right code (F33): any other 6 digits is a wrong try. */
export const MOCK_OTP_CODE = "123456";

/** `+2519…`/`2519…`/`09…`/`9…` (spaces aside) as `+2519…`, or null when it isn't an Ethiopian mobile number. */
export function mockPhone(value: string): string | null {
  const digits = value.replace(/[\s-]/g, "").replace(/^\+/, "");
  const national = digits.replace(/^251/, "").replace(/^0/, "");
  return /^[79]\d{8}$/.test(national) ? `+251${national}` : null;
}

// The handle rule (O13, contract 0.13.0 `Problem.reason` for HANDLE_INVALID), as drop-backend's `handles.handle_reason`
// applies it: one rule for `GET /handles/check`, `PATCH /me/handle` and (F33) sign-up, so the mock's answers agree.
type TextRule = components["schemas"]["TextRule"];
export type HandleReason = HandleRuleReason;

const ALLOWED = new RegExp(`^[${LATIN}${ETHIOPIC}][${LATIN}${ETHIOPIC}0-9_]*$`, "u");
const HAS_LATIN = new RegExp(`[${LATIN}]`, "u");
const HAS_ETHIOPIC = new RegExp(`[${ETHIOPIC}]`, "u");
/** A 6th digit anywhere is NOT_ALLOWED: a phone number never becomes a name (the owner, 26 Nov 2026). */
const MAX_DIGITS = 5;

/**
 * Null when `handle` follows the rule, else the first reason it breaks, in the contract's order: TOO_SHORT, TOO_LONG
 * (code points, `config.handle`'s lengths), BAD_CHARACTERS (anything but Latin or Ethiopic letters, digits and `_`, or
 * a first character that isn't a letter), MIXED_SCRIPTS, NOT_ALLOWED (6+ digits, or a blocked word: none for the demo,
 * as drop-backend's list). Nothing is trimmed or normalised.
 */
export function handleReason(
  handle: string,
  rule: Pick<TextRule, "minLength" | "maxLength">,
  blocked: readonly string[] = [],
): HandleReason | null {
  const length = [...handle].length;
  if (length < rule.minLength) return "TOO_SHORT";
  if (length > rule.maxLength) return "TOO_LONG";
  if (!ALLOWED.test(handle)) return "BAD_CHARACTERS";
  if (HAS_LATIN.test(handle) && HAS_ETHIOPIC.test(handle)) return "MIXED_SCRIPTS";
  if ([...handle].filter((c) => c >= "0" && c <= "9").length > MAX_DIGITS) return "NOT_ALLOWED";
  const folded = handle.toLowerCase().replaceAll("_", "");
  if (blocked.some((word) => folded.includes(word))) return "NOT_ALLOWED";
  return null;
}

/** Another account holds it, ignoring case (the contract's TAKEN): the sample's other players. */
export function heldByAnother(handle: string, own: string, others: Iterable<string>): boolean {
  const folded = handle.toLowerCase();
  if (folded === own.toLowerCase()) return false;
  for (const other of others) if (other.toLowerCase() === folded) return true;
  return false;
}
