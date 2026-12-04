const SAME_ORIGIN = "https://drop.invalid";

/**
 * The `href` for a link `/config` gives, or null (shown as plain text): an `https:` URL (backlog F10a SEC1), or a path on
 * this origin (F70: the fallback's own `/legal` pages). A path is resolved first, and refused unless it stays here:
 * `//host`, `/\host`, a stripped tab, and dot segments that resolve to `//host` (review SEC1) all lead elsewhere.
 */
export function safeLinkHref(url: string | undefined): string | null {
  if (!url) return null;
  if (url.startsWith("/")) {
    try {
      const resolved = new URL(url, SAME_ORIGIN);
      if (resolved.origin !== SAME_ORIGIN || resolved.pathname.startsWith("//")) return null;
      return `${resolved.pathname}${resolved.search}${resolved.hash}`;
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
