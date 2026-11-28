"use client";

// The nickname check as you type (F30c's rename; F33's sign-up adds the Signup-Token's mode): 400 ms after the last key,
// what `config.handle` and the contract already rule out is said without a request (D5: a typed phone number never
// reaches a query string), and anything else is `GET /handles/check`'s answer. Your own nickname exactly is never sent:
// the server would call it TAKEN (D6).
import { checkHandleQuery, type ApiClient, type HandleRuleReason, type Schemas } from "@drop/api";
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
  | { kind: "unknown" };

/** What the contract states and `/config` gives, checked here: the lengths (code points) and 6+ digits. */
export function precheck(handle: string, rule: Pick<TextRule, "minLength" | "maxLength">) {
  const length = [...handle].length;
  if (length < rule.minLength) return "TOO_SHORT" as const;
  if (length > rule.maxLength) return "TOO_LONG" as const;
  if ([...handle].filter((c) => c >= "0" && c <= "9").length > MAX_DIGITS)
    return "NOT_ALLOWED" as const;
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
  { own, rule }: { own: string; rule: Pick<TextRule, "minLength" | "maxLength"> },
): HandleCheck {
  const settled = useSettled(value, CHECK_DEBOUNCE_MS);
  const early = precheck(settled, rule);
  const ask = settled === value && value !== "" && value !== own && early === null;
  const check = useQuery({ ...checkHandleQuery(api, settled), enabled: ask });
  if (value === "") return { kind: "empty" };
  if (value === own) return { kind: "same" };
  if (settled !== value) return { kind: "typing" };
  if (early !== null) return { kind: "invalid", reason: early };
  if (check.isPending) return { kind: "checking" };
  if (check.isError) return { kind: "unknown" };
  const { available, reason } = check.data;
  if (available) return { kind: "free" };
  return reason === "TAKEN" || reason === null ? { kind: "taken" } : { kind: "invalid", reason };
}
