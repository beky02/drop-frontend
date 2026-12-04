// The session's storage keys, in a module of their own with no imports, so the real-backend smoke and the e2e seed and
// read exactly what the app does (F72, F12h review Q3: a renamed key must never silently seed nothing).

/**
 * This tab's copy of the session (sessionStorage, for a reload): `{ accessToken, refreshToken, consentRequired }`, or,
 * when the refresh token is kept between launches (F63), `{ accessToken, consentRequired, login }` without it.
 */
export const SESSION_STORAGE_KEY = "drop.session";
/**
 * The refresh token kept between launches (F63, the owner's "Stay signed in"; localStorage, outside telebirr only):
 * `{ refreshToken, login }`, nothing else — never an access token, a phone or anything from `/me`.
 */
export const KEPT_STORAGE_KEY = "drop.refresh";
