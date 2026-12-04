// Phone masking (design-spec §8.4, TDD §0 #6), the same output as drop-backend's app/core/phone.py. Other
// users' numbers are masked by the server (`phoneMask`); screens never mask a full number they were sent.

/** Spaces, dashes, dots and brackets people type in a number. */
const SEPARATORS = /[\s\-.()]/g;

/** An Ethiopian number in any usual form, captured as its 9-digit national number (never starting with 0). */
const FORMS = [/^\+251([1-9]\d{8})$/, /^251([1-9]\d{8})$/, /^0([1-9]\d{8})$/, /^([1-9]\d{8})$/];

/**
 * `+251 9•• ••• •42` from `+251912345142`: the first national digit and the last two, never more. Accepts
 * `+251…`, `251…`, `0…` or the 9-digit national number; `null` for anything else.
 */
export function maskMsisdn(msisdn: string): string | null {
  const compact = msisdn.replace(SEPARATORS, "");
  for (const form of FORMS) {
    const national = form.exec(compact)?.[1];
    if (national) return `+251 ${national[0]}•• ••• •${national.slice(7)}`;
  }
  return null;
}

/**
 * The user's own number on their own screen (rule 9, 02-rules §13): `+251 9•• ••• 142` from `+251912345142`, the
 * contract's `phoneMaskedOwn` form (the first national digit and the last three), never the masked-for-others
 * `+251 9•• ••• •42`. Only the contract's E.164; anything else `null` (the screen then names no number, F66a).
 */
export function maskOwnMsisdn(e164: string): string | null {
  const parts = /^\+251(\d)\d{5}(\d{3})$/.exec(e164);
  return parts ? `+251 ${parts[1]}•• ••• ${parts[2]}` : null;
}

/** What people may type before the national number: `+251`, `00251`, `251` or the trunk `0` (drop-backend's forms). */
const TYPED = /^(?:\+251|00251|251|0)?([79][0-9]{8})$/;

/**
 * A contact phone as typed (E1) → the contract's E.164 form `^\+251[79][0-9]{8}$`, or `null` when it isn't an
 * Ethiopian mobile number. The forms are drop-backend's `normalize_msisdn` (`+251…`, `00251…`, `251…`, `0…`, the bare 9
 * national digits, ASCII digits only), with the spaces, dashes, dots and brackets people type in a number.
 */
export function normalizeMsisdn(typed: string): string | null {
  const national = TYPED.exec(typed.replace(SEPARATORS, ""))?.[1];
  return national ? `+251${national}` : null;
}
