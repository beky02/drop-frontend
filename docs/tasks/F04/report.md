# F04 — report (F04a: Home)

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
