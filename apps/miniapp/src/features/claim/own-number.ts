import { maskMsisdn } from "@drop/core-ts";
import { noBreak } from "@drop/ui";

/**
 * The user's own number on their own screen (rule 9, 02-rules §13): `+251 9•• ••• 142`, the contract's
 * `phoneMaskedOwn` form, never the masked-for-others `+251 9•• ••• •42` (F66a, QA3). Anything else: the others' mask.
 */
export function maskedOwn(e164: string): string | null {
  const parts = /^\+251(\d)\d{5}(\d{3})$/.exec(e164);
  return parts ? noBreak(`+251 ${parts[1]}•• ••• ${parts[2]}`) : maskMsisdn(e164);
}
