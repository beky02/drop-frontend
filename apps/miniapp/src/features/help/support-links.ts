// I5's ways to reach the team (F34c): the chat only as an `https:` link and the call as a `tel:` URI, both built from
// `/config`'s `support` (security: no other scheme reaches an href, CLAUDE.md rule 9's privacy holds: the support line
// is DROP's own number).

/** Chat with us: `config.support.chatUrl` only when it is an `https:` URL; `null` hides the button. */
export function chatHref(url: string | null): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" ? parsed.href : null;
  } catch {
    return null;
  }
}

/**
 * Call us: `tel:` with the support line's digits and a leading `+` only; `null` (hidden) without a number. The number
 * runs up to an extension (`;`, `,`, `ext`, `x` before a digit), which is never joined onto the line (security review
 * SEC1); a number with anything else in it (a placeholder such as `+2519XXXXXXXX`) is no number at all.
 */
export function telHref(phone: string): string | null {
  const number = phone.split(/[;,]|\s*(?:ext\.?|x)\s*(?=\d)/i)[0]!.trim();
  if (!/^\+?[\d\s().-]+$/.test(number)) return null;
  const digits = number.replace(/\D/g, "");
  if (digits.length < 3) return null;
  return `tel:${number.startsWith("+") ? "+" : ""}${digits}`;
}
