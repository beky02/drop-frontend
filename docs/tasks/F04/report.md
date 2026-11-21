# F04 — report (F04a: Home)

## Review brief

- **Diff:** `git diff 6dbd5f1...HEAD` (F04a on top of the `contracts: sync 0.4.0` commit `6dbd5f1`, its own PR, not yet on main).
- **Home** (`apps/miniapp/src/features/home/*`, `app/page.tsx`): three `GET /drops` tabs keyed by tab and session, fetched only once the session settles; `GET /wallet` chips with a session only; cards whose action is a link (`card-action.ts`); badges as Addis dates, no countdown; recent winners from the results answer; G1/G2/G3 and a generic error.
- **Money/API risk:** no charge on Home; the only write is G2's `PATCH /me/preferences {newDropAlerts:true}` (`use-home.ts` `useDropAlerts`): one key per tap, busy until answered, `/me` invalidated, a 429 resent once with the same key after `Retry-After` (`packages/api/src/problem.ts` `retryAfterS`, `retry.ts` `shouldRetryRateLimited`).
- **UI kit:** `DropCard` link mode (internal paths only) + `result` action, `WinnerRow`, `buttonClass`, `safePhoto` moved to `photo.ts`, `BOTTOM_NAV_SPACE` exported; `useFormatDate` in `@drop/i18n`; new copy with Amharic drafts.
- **User's decisions (plan gate):** contract synced to 0.4.0 first; Q1 dates/times instead of countdowns (no server clock off the socket; contract request 010); Q2 winners derived from Results (contract request 011); split F04a (this) / F04b (Detail, Join, G5).
- **Not done here:** Detail, A4/A4b/Joined sheets, G5 (F04b); paging; delivery photos.

## Tests proven

Each acceptance test was made to fail once by breaking what it guards, then restored (Phase 2, step 3).

| Test | What was broken |
| --- | --- |
| `queries.test.ts` › dropsQuery … keyed by the tab and whether a session sent it | the drops key without `signedIn` |
| `DropCard.test.tsx` › a plain `<a>` without the app's Link; only an internal path is linked | the href guard reduced to `startsWith("/")` (lets `//evil.test` through) |
| `retry.test.ts` › toProblem reads Retry-After … onto RATE_LIMITED only | `retryAfterS` never read from the header |
| `home.test.tsx` › a drop the user joined reads Joined and links to its waiting room | `isRegistered` ignored in `cardAction` |
| `home.test.tsx` › opens on Live now: the live drop's card links to the live room | the live card linked to the result |
| `home.test.tsx` › a drop with entryFeeSantim 0 reads Join · Free | a 0 fee replaced by 1000 |
| `home.test.tsx` › a 429 waits Retry-After and sends the same key once more | (1) a new key on the resend; (2) no resend (`retry: false`) |
| `home.test.tsx` › Turn on drop alerts sends one PATCH … then is gone | (1) `/me` not invalidated after the answer (the first version of the test stayed green — it counted a `GET /me` that happens anyway; rewritten to count the reads after the answer); (2) "alerts are on" shown while the PATCH is pending |
| `home.test.tsx` › a network failure shows G3; Try again refetches the tab | `NETWORK` mapped to the generic error |
| `home.test.tsx` › outside telebirr: the public lists only | the wallet query enabled without a session |
| `home.test.tsx` › signed in, the lists are fetched with the session … never before it | the lists enabled before the session settled |
| `home.test.tsx` › lists the Results tab's drops that have a winner | every result counted as a winner |
| `home.test.tsx` › an empty Live now tab opens Home on Upcoming | the default tab fixed to Live now |
| `home.test.tsx` › shows the skeletons while the session starts and the first page loads | the skeleton hidden while the first page is fetching |
| `home.test.tsx` › the first card's photo loads eagerly | `priority` never set |
