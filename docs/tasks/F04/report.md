# F04 — report (F04a: Home)

## Review brief

- **Diff:** `git diff 6dbd5f1...HEAD` (F04a on top of the `contracts: sync 0.4.0` commit `6dbd5f1`, its own PR, not yet on main).
- **Home** (`apps/miniapp/src/features/home/*`, `app/page.tsx`): three `GET /drops` tabs keyed by tab and session, fetched only once the session settles; `GET /wallet` chips with a session only; cards whose action is a link (`card-action.ts`); badges as Addis dates, no countdown; recent winners from the results answer; G1/G2/G3 and a generic error.
- **Money/API risk:** no charge on Home; the only write is G2's `PATCH /me/preferences {newDropAlerts:true}` (`use-home.ts` `useDropAlerts`): one key per tap, busy until answered, `/me` invalidated, a 429 resent once with the same key after `Retry-After` (`packages/api/src/problem.ts` `retryAfterS`, `retry.ts` `shouldRetryRateLimited`).
- **UI kit:** `DropCard` link mode (internal paths only) + `result` action, `WinnerRow`, `buttonClass`, `safePhoto` moved to `photo.ts`, `BOTTOM_NAV_SPACE` exported; `useFormatDate` in `@drop/i18n`; new copy with Amharic drafts.
- **User's decisions (plan gate):** contract synced to 0.4.0 first; Q1 dates/times instead of countdowns (no server clock off the socket; contract request 010); Q2 winners derived from Results (contract request 011); split F04a (this) / F04b (Detail, Join, G5).
- **Not done here:** Detail, A4/A4b/Joined sheets, G5 (F04b); paging; delivery photos.

## Automated gate

| Check | Result | Command |
| --- | --- | --- |
| typecheck, lint (boundaries), unit tests, golden, i18n keys, contract types, Prettier, static-export source | PASS — 1,310 unit tests (api 407, ui 395, core-ts 140 incl. golden, live 108, miniapp 92, config 44, i18n 16, telebirr 15, scripts 93) | `pnpm check` |
| static export build (live) | PASS — one HTML per route | `pnpm build` |
| size budget | PASS — `/` (Home) **246.08 kB**, other routes **234.66–234.85 kB**, `/welcome` **238.6 kB**, of 300 kB (main/F05: 232.85–233.06 kB, `/welcome` 236.17 kB: Home +13 kB for the real screen, the rest +1.8 kB of shared copy and client code) | `pnpm size` |
| live build in a browser | PASS — 14 (after the fix below) | `playwright test --project=live` |
| e2e + axe on the mock build | PASS — 84 | `playwright test --project=static` |
| dev server | PASS — 2 | `E2E_DEV=1 playwright test --project=dev` |
| Storybook stories (axe, 48 px, Amharic, 360 px) | PASS — 208 (DropCard Result/AsLink, WinnerRow Recent new) | `E2E_STORIES=1 playwright test --project=stories` |

`pnpm verify`: attempt 1 failed in the live project — `/` and `/welcome` (which lands on Home) logged three
`net::ERR_CONNECTION_REFUSED`: the live build's Home now reads `GET /drops` (public, anonymous) and no drop-backend runs
in e2e. Fixed in `bff5d68` by answering that one read in `e2e/live.spec.ts` as an empty backend would (the
no-console-error check stays; any other API call still fails it). Attempt 2: **exit 0**, no test passed only on retry.

## Acceptance criteria

| AC | Status | Evidence |
| --- | --- | --- |
| F04a-1 A2, G1, G2, G3 in am/en | PASS | `home-{live,upcoming,upcoming-joined,results,free,loading,empty,empty-alerts-on,offline,error}-{am,en}.png` (20), checked below |
| F04a-2 free entry reads "Join · Free" | PASS | `home.test.tsx` › a drop with entryFeeSantim 0 reads Join · Free, never ETB 0 |
| F04a-3 each card links where its status says | PASS | `home.test.tsx` › opens on Live now…, Upcoming: Join · ETB 10 links to the drop's detail…, a drop the user joined…, Results: every ended drop links to its result…; `DropCard.test.tsx` › as a link |
| F04a-4 alerts: one PATCH, busy until answered, gone after | PASS | `home.test.tsx` › Turn on drop alerts sends one PATCH…, a 429 waits Retry-After and sends the same key once more…, a failure keeps the button…, no alerts button once alerts are on…, outside telebirr there is no alerts button |
| F04a-5 G3 offline and retry | PASS | `home.test.tsx` › a network failure shows G3; Try again refetches the tab; any other failure shows the generic error |
| F04a-6 chips from the server; none without a session | PASS | `home.test.tsx` › show the server's balance and free bids…, outside telebirr: the public lists only…, signed in, the lists are fetched with the session… |
| F04a-7 recent winners | PASS | `home.test.tsx` › lists the Results tab's drops that have a winner…, is left out when no ended drop has a winner…; `WinnerRow.test.tsx` |
| F04a-8 default tab | PASS | `home.test.tsx` › an empty Live now tab opens Home on Upcoming |

## Screens

No frames are exported; compared with design-spec §3/§4/§8 at 360 × 800.

| Frame | State | am | en | Matches? |
| --- | --- | --- | --- | --- |
| A2 | Live now (default) | `home-live-am.png` | `home-live-en.png` | yes — chips wrap under the title in Amharic |
| A2 | Upcoming | `home-upcoming-am.png` | `home-upcoming-en.png` | yes — badge is a date and time (plan Q1) |
| A2 | Upcoming, joined | `home-upcoming-joined-am.png` | `home-upcoming-joined-en.png` | yes |
| A2 | Results + recent winners | `home-results-am.png` | `home-results-en.png` | yes — see Deviations (winners from Results, Q2) |
| A2 | Free entry | `home-free-am.png` | `home-free-en.png` | yes — "Join · Free" |
| G1 | loading | `home-loading-am.png` | `home-loading-en.png` | yes |
| G2 | empty | `home-empty-am.png` | `home-empty-en.png` | yes |
| G2 | alerts on | `home-empty-alerts-on-am.png` | `home-empty-alerts-on-en.png` | yes |
| G3 | offline | `home-offline-am.png` | `home-offline-en.png` | yes |
| — | generic error | `home-error-am.png` | `home-error-en.png` | no frame (drafted) |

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
