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
 * Call us: `tel:` with the support line's digits and a leading `+` only; `null` (hidden) without a number. Only the
 * leading number counts (digits, spaces, `-`, `.`, brackets): an extension or anything after it is never joined onto
 * the line (security review SEC1).
 */
export function telHref(phone: string): string | null {
  const number = /^\s*(\+?[\d\s().-]*)/.exec(phone)?.[1] ?? "";
  const digits = number.replace(/\D/g, "");
  if (digits.length < 3) return null;
  return `tel:${number.startsWith("+") ? "+" : ""}${digits}`;
}
