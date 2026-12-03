// A1 and the phone login's pages, in one list for the session gate (a signed-in user who has consented leaves them for
// `next`) and lib/back.tsx (never a page to go back to). A plain module: back.tsx imports it without the session.

export const SIGN_IN_PAGES: ReadonlySet<string> = new Set([
  "/welcome",
  "/login",
  "/login/code",
  "/signup",
]);
