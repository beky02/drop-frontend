"use client";

// The nickname check as you type (F30c's rename; F33's sign-up adds the Signup-Token's mode): 400 ms after the last key,
// what `config.handle` and the contract already rule out is said without a request (D5: a typed phone number never
// reaches a query string), and anything else is `GET /handles/check`'s answer. Your own nickname exactly is never sent:
// the server would call it TAKEN (D6).
import {
  checkHandleQuery,
  toProblem,
  type ApiClient,
  type HandleRuleReason,
  type Schemas,
} from "@drop/api";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";

type TextRule = Schemas["TextRule"];

/** 400 ms after the last key (F33's A4 and this sheet: one debounce). */
export const CHECK_DEBOUNCE_MS = 400;
/** The contract's NOT_ALLOWED: "6 or more digits anywhere in the handle" (0.13.4, the owner 26 Nov 2026). */
const MAX_DIGITS = 5;

export type HandleCheck =
  /** Nothing typed. */
  | { kind: "empty" }
  /** Exactly your own nickname: nothing to change. */
  | { kind: "same" }
  /** Keys still coming (under 400 ms since the last), or the server's answer on its way. */
  | { kind: "typing" }
  | { kind: "checking" }
  | { kind: "free" }
  | { kind: "taken" }
  | { kind: "invalid"; reason: HandleRuleReason }
  /** The check didn't answer (offline, busy): no line; the rename decides. */
  | { kind: "unknown" }
  /** During sign-up (F33): the Signup-Token was refused (401: past its 15 minutes, used or voided). Start again. */
  | { kind: "signupExpired" };

/** Only letters, the digits 0–9 and `_` can be in a handle, and a letter first (the contract's BAD_CHARACTERS). */
const NOT_A_LETTER_FIRST = /^[^\p{L}]/u;
const OUTSIDE_THE_RULE = /[^\p{L}0-9_]/u;
const LATIN = /[A-Za-z]/;
const ETHIOPIC = /\p{Script=Ethiopic}/u;

/**
 * What the contract states and `/config` gives, checked here in the contract's order, so a typed phone number never
 * reaches a query string (security SEC1): the lengths (code points), then a character no handle can have (not a letter,
 * 0–9 or `_`, or no letter first: a digit-led string, `+`, another digit set), then 6+ digits (MIXED_SCRIPTS first when
 * a name has Latin and Ethiopic letters too). Letters the client can't place (é) go to the server, which decides.
 */
export function precheck(handle: string, rule: Pick<TextRule, "minLength" | "maxLength">) {
  const length = [...handle].length;
  if (length < rule.minLength) return "TOO_SHORT" as const;
  if (length > rule.maxLength) return "TOO_LONG" as const;
  if (NOT_A_LETTER_FIRST.test(handle) || OUTSIDE_THE_RULE.test(handle))
    return "BAD_CHARACTERS" as const;
  if ([...handle].filter((c) => c >= "0" && c <= "9").length > MAX_DIGITS)
    return LATIN.test(handle) && ETHIOPIC.test(handle)
      ? ("MIXED_SCRIPTS" as const)
      : ("NOT_ALLOWED" as const);
  return null;
}

/** `value` once it has stood for `ms`. */
function useSettled(value: string, ms: number): string {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return settled;
}

export function useHandleCheck(
  api: ApiClient,
  value: string,
  {
    own,
    rule,
    signupToken,
  }: {
    own: string;
    rule: Pick<TextRule, "minLength" | "maxLength">;
    /** During sign-up (F33's A4): asked with this token instead of the session. */
    signupToken?: string;
  },
): HandleCheck {
  const settled = useSettled(value, CHECK_DEBOUNCE_MS);
  const early = precheck(settled, rule);
  const ask = settled === value && value !== "" && value !== own && early === null;
  const check = useQuery({ ...checkHandleQuery(api, settled, signupToken), enabled: ask });
  if (value === "") return { kind: "empty" };
  if (value === own) return { kind: "same" };
  if (settled !== value) return { kind: "typing" };
  if (early !== null) return { kind: "invalid", reason: early };
  if (check.isPending) return { kind: "checking" };
  if (check.isError) {
    return signupToken && toProblem(check.error).code === "UNAUTHENTICATED"
      ? { kind: "signupExpired" }
      : { kind: "unknown" };
  }
  const { available, reason } = check.data;
  if (available) return { kind: "free" };
  return reason === "TAKEN" || reason === null ? { kind: "taken" } : { kind: "invalid", reason };
}
