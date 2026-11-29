/** A link `/config` gives, only if it is `https:` (backlog F10a SEC1); anything else is shown as plain text. */
export function safeHttps(url: string | undefined): string | null {
  if (!url) return null;
  try {
    return new URL(url).protocol === "https:" ? url : null;
  } catch {
    return null;
  }
}
