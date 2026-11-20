# F02b — report

## Tests proven

Each new acceptance test was seen failing against a deliberate break, then the code was restored.

| Test | What was broken |
| --- | --- |
| `check-i18n.test.mjs › fails on an en key missing from am, and names it`, `› fails on arrays that differ…` | the missing-key branch disabled (`if (false)`). First version stayed green (the key was still named, as invalid ICU): assertions now name the reason (`am live.leading: missing`) |
| `check-i18n.test.mjs › fails on a placeholder that differs in type`, `› collects argument names and types…` | arguments compared by name only |
| `check-i18n.test.mjs › passes the real messages and lists their TODO(am) keys`, `› allows TODO(am) but reports it…` | TODO(am) keys not collected |
| `check-i18n.test.mjs › fails on a message that isn't valid ICU` | parse errors swallowed (`args: []`). First version stayed green (reported as differing placeholders): now asserts `not valid ICU` |
| `check-i18n.test.mjs › fails on an am key that en doesn't have…` | the extra-am-key check disabled |
| `provider.test.tsx › maps the contract's locales…` | `toAppLocale` mapped `om` to English |
| `provider.test.tsx › notifies subscribers only when the locale changes` | every `setLocale` notified; then none did (also fails `› follows setLocale…`) |
| `provider.test.tsx › caches the locale and nothing else`, `› follows setLocale…` | the cache write removed |
| `messages.test.tsx › renders in English / Amharic with amounts from formatEtb` | `useFormatEtb` returned `String(santim / 100)` |
| `real.test.ts › pay passes the server's payload through unchanged…` | `pay` sent a copy (`{ ...payload }`) |
| `real.test.ts › an empty code or a failing bridge is a failed sign-in; the code never appears…` | the native error kept as `cause`. First version stayed green (the fake error quoted no code): now the native error quotes a code and a number |
| `real.test.ts › pay reads an unknown answer… as failed` | an unknown outcome passed through |
| `real.test.ts › outside telebirr getAuthCode fails as unavailable, and nothing falls back to a mock` | no native bridge → returned the mock code |
| `mock.test.ts › simulates each pay outcome…`, `› can start with an outcome…` | the mock's `pay` always answered `success` |
| `auth.test.ts › an expired mock access token answers 401…`, `contract.test.ts › answers outside the contract… 401 for an expired session` | the expiry check in `serve()` removed |
| `auth.test.ts › the auth operations never answer 401…`, `› a token issued after the expiry… still pass` | the expiry check applied to `/auth/*` too |
| `auth.test.ts › a refresh token works once; reusing it answers 401 and revokes the whole session family` | reuse not detected; then the family not revoked |
| `auth.test.ts › consent and preference changes reach onUserChange…` | `POST /me/consent` didn't report the change |
| `auth.test.ts › refuses a preset field…`, `browser-support.test.ts › refuses JSON it can't read…` | the preset not checked |
| `session.test.ts › one refresh for any number of parallel 401s…` | no single flight (`refreshing = …` per 401); then the retry sent a new Idempotency-Key |
| `session.test.ts › a 401 that arrives after the refresh finished… without refreshing again` | the "token already rotated" check removed |
| `session.test.ts › a failed refresh clears the stored session and signs in again…` | signed in again before clearing the stored session |
| `session.test.ts › a 401 from /auth/refresh itself never starts another refresh` | `/auth/*` answers went through the refresh path |
| `session.test.ts › a reload reuses the stored session without a new telebirr code` | the stored session ignored |
| `session.test.ts › discards a malformed stored session (…)` | the stored value's shape not checked (3 of the 4 cases fail; "not JSON" is caught by `JSON.parse`) |
| `session.test.ts › a refresh that fails on the network fails the request as NETWORK and keeps the session` | a NETWORK refresh treated as refused (signed in again) |
| `session.test.ts › … on the network is the offline error` | every sign-in failure reported as `failed` |
| `session.test.ts › a first-time user's session says consent is required, and markConsented() clears it` | `markConsented()` didn't persist |
| `session.test.ts › is an error with a retry that asks telebirr for a new code`, `› a failed refresh… signs in again` | a retried sign-in reused the first auth code |
| `session-gate.test.tsx › a consented user is never sent there`, `› after consent… nobody is sent to /welcome again` | redirected whatever `consentRequired` said |
| `session-gate.test.tsx › a first-time user is sent to /welcome` | the redirect removed |
| `session-gate.test.tsx › a first-time user already on /welcome stays there` | redirected from `/welcome` too |
| `session-gate.test.tsx › shows the generic error with a retry that asks telebirr for a new code` | "Try again" called `start()` (the same finished sign-in) instead of `retry()` |
| `session-gate.test.tsx › offline shows G3's copy, in Amharic too` | the offline copy never chosen |
| `session-gate.test.tsx › keeps the error on screen, with the button busy…` | `aria-busy` never set |
| `locale.test.tsx › is sent with PATCH…, and the screen changes only with the server's answer`, `› a failed change keeps the current locale` | the screen switched before the PATCH (optimistic) |
| `locale.test.tsx › each change is a new action with a new key` | one module-level key reused for every change (the mock refuses it with 422) |
| `locale.test.tsx › is sent with PATCH…`, `› survives a reload…`, `› … sent right after consent` | `/me` not invalidated after the PATCH |
| `locale.test.tsx › the server's locale wins over the cache…`, `› a server locale of om reads Amharic` | `/me`'s locale never applied |
| `locale.test.tsx › a change is local only…`, `› after consent nothing is sent when the choice already matches` | PATCHed before consent; then not sent after consent; then sent even when equal |
| `api-mode.test.mjs › finds the marker __dropTelebirrMock__ / __dropTelebirr / test-+251912345142…`, `› --expect live fails on the mock telebirr bridge alone` | (test first) failed before the markers were added to `MOCK_MARKERS` |
| `e2e/session.spec.ts › signs in…; a reload reuses the session…`, `› a first-time user lands on /welcome…`, `› the user's /me locale wins… survives a reload` | one mock build with three breaks: the stored session ignored, the `/welcome` redirect removed, the browser mock not writing the user back — exactly these three failed, the other two passed |
