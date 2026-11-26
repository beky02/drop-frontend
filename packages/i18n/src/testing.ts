// Test-only (`@drop/i18n/testing`): every namespace, for the mounts that render any screen (F21d). Never imported by
// app code: the apps load the root's namespaces and each page its own (`WithMessages`).
export { ALL_NAMESPACES } from "./all-messages";

/** A test mount's `onError`: a missing message throws, so a page's namespace set that leaves one out fails the test. */
export function throwOnMissing(error: Error & { code?: string }): void {
  if (error.code === "MISSING_MESSAGE") throw error;
  console.error(error);
}
