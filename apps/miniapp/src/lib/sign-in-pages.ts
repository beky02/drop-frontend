// A1 and the phone login's pages, in one list for the session gate (a signed-in user who has consented leaves them for
// `next`) and lib/back.tsx (never a page to go back to). A plain module: back.tsx imports it without the session.

export const SIGN_IN_PAGES: ReadonlySet<string> = new Set([
  "/welcome",
  "/login",
  "/login/code",
  "/signup",
]);

/** The sign-in sheet's name in the URL (F79): `?sheet=signin`, over any page. */
export const SIGN_IN_SHEET = "signin";

/** Why the sign-in sheet opened (F79): to join a drop (its heading names the drop), or anything else. */
export type SignInReason = "join" | "general";

/**
 * The sign-in sheet over Home (F79): where the old sign-in pages and the session gate send a guest, with why and where
 * to go once signed in. `next` must be safe already (the caller's `safeNext`): it goes into the URL as given.
 */
export const signInSheetOnHome = (reason: SignInReason, next: string | null): `/${string}` =>
  `/?sheet=${SIGN_IN_SHEET}&step=start&reason=${reason}${next === null ? "" : `&next=${encodeURIComponent(next)}`}`;
