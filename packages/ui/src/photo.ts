/**
 * Only an https photo (or an inline `data:` one) loads: an `http:` URL would go out in clear text on the mobile
 * network (or be blocked as mixed content), and any other scheme is not a photo. Otherwise the well stays empty.
 */
export function safePhoto(url: string): string | null {
  try {
    const { protocol } = new URL(url);
    return protocol === "https:" || protocol === "data:" ? url : null;
  } catch {
    return null;
  }
}
