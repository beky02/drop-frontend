// The winner's delivery photo (F31 AC 6): shown only from the API's `deliveryPhotoUrl` and only over `https:`. The kit's
// `safePhoto` also takes `data:` (a product image placeholder); a delivery photo is a real person's: https or nothing.
export function httpsPhoto(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    return new URL(url).protocol === "https:" ? url : null;
  } catch {
    return null;
  }
}
