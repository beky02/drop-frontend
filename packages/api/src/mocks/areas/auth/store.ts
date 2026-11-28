// The sessions the mock has handed out, and the handle rule every handle answer applies (F30c).
import type { components } from "../../../schema";
import { ETHIOPIC, LATIN } from "../config/fixtures";

export const createStore = () => ({
  /**
   * Sessions (F02b): access tokens `mock-access-<n>` with `n` below `accessTokensValidFrom` answer 401
   * UNAUTHENTICATED on user operations (any other token passes); each refresh token works once (reuse revokes the
   * family, drop-backend B04). Expire every session so far: `db.auth.accessTokensValidFrom = db.counters.session + 1`.
   */
  auth: { accessTokensValidFrom: 0, usedRefreshTokens: [] as string[] },
});

/** The sessions handed out so far (`mock-access-<n>`, `mock-refresh-<n>`). */
export const createCounters = () => ({ session: 0 });

// The handle rule (O13, contract 0.13.0 `Problem.reason` for HANDLE_INVALID), as drop-backend's `handles.handle_reason`
// applies it: one rule for `GET /handles/check`, `PATCH /me/handle` and (F33) sign-up, so the mock's answers agree.
type TextRule = components["schemas"]["TextRule"];
export type HandleReason =
  "TOO_SHORT" | "TOO_LONG" | "BAD_CHARACTERS" | "MIXED_SCRIPTS" | "NOT_ALLOWED";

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
