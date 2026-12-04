const SAME_ORIGIN = "https://drop.invalid";

/**
 * A link `/config` gives, only if it is `https:` (backlog F10a SEC1), or a path on this origin (F70: the fallback's own
 * `/legal` pages), resolved first, so `//host`, `/\host` or a stripped tab can't lead elsewhere. Anything else is shown
 * as plain text.
 */
export function safeHttps(url: string | undefined): string | null {
  if (!url) return null;
  if (url.startsWith("/")) {
    try {
      const resolved = new URL(url, SAME_ORIGIN);
      return resolved.origin === SAME_ORIGIN
        ? `${resolved.pathname}${resolved.search}${resolved.hash}`
        : null;
    } catch {
      return null;
    }
  }
  try {
    return new URL(url).protocol === "https:" ? url : null;
  } catch {
    return null;
  }
}
