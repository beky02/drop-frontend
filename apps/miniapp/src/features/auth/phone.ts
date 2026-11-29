// A2's number (F33 AC 1): whatever the user types or pastes — `911234142`, `0911234142`, `+251911234142`,
// `251911234142`, with spaces or dashes — read as the 9 national digits, shown `### ### ###`, and sent as
// `+251#########` only when it is 9 digits starting with one of `/config`'s `phone.leadingDigits`.

/** The national digits, at most 9: a leading `+251`/`251` or `0` is the user's prefix, not the number. */
function nationalDigits(typed: string): string {
  let digits = typed.replace(/\D/g, "");
  if (typed.trim().startsWith("+") || (digits.startsWith("251") && digits.length > 9)) {
    digits = digits.replace(/^251/, "");
  }
  return digits.replace(/^0/, "").slice(0, 9);
}

export interface ReadPhone {
  /** The digits as the field shows them: `911 234 142`. */
  shown: string;
  /** What `POST /auth/otp/request` gets, or null while it can't be sent. */
  phone: string | null;
  /** The digits can't become a valid number (a wrong first digit, or 9 that aren't one): the red help line. */
  wrong: boolean;
}

export function readPhone(typed: string, leadingDigits: readonly string[]): ReadPhone {
  const digits = nationalDigits(typed);
  const shown = [digits.slice(0, 3), digits.slice(3, 6), digits.slice(6)].filter(Boolean).join(" ");
  const leads = digits === "" || leadingDigits.includes(digits[0]!);
  const phone = digits.length === 9 && leads ? `+251${digits}` : null;
  return { shown, phone, wrong: !leads || (digits.length === 9 && !phone) };
}
