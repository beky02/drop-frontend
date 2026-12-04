/**
 * Where the mock bridge is, for this tab (sessionStorage, set by e2e before the page loads): `outside` — outside
 * telebirr, so the session starts signed out as a live phase-1 build does (F33a); `refusing` — inside one that refuses
 * to sign in; anything else: inside telebirr, signing in the sample user. Its own module, with no mock code, so the live
 * build's `api.ts` can read the same key `mocks.ts` does (F70, F63 review Q7).
 */
export const MOCK_TELEBIRR_KEY = "drop.mocks.telebirr";
