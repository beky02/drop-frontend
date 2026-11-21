# F04 — report (F04a: Home)

## Review brief

- **Diff:** `git diff contracts/sync-0.4.0...HEAD` (F04a on top of the `contracts: sync 0.4.0` branch — commits `6dbd5f1` and `8f97f45`, its own PR, not yet on main; the panel reviewed against `6dbd5f1`, then `8f97f45` fixed contract-keeper's C1 there and this branch was rebased).
- **Home** (`apps/miniapp/src/features/home/*`, `app/page.tsx`): three `GET /drops` tabs keyed by tab and session, fetched only once the session settles; `GET /wallet` chips with a session only; cards whose action is a link (`card-action.ts`); badges as Addis dates, no countdown; recent winners from the results answer; G1/G2/G3 and a generic error.
- **Money/API risk:** no charge on Home; the only write is G2's `PATCH /me/preferences {newDropAlerts:true}` (`use-home.ts` `useDropAlerts`): one key per tap, busy until answered, `/me` invalidated, a 429 resent once with the same key after `Retry-After` (`packages/api/src/problem.ts` `retryAfterS`, `retry.ts` `shouldRetryRateLimited`).
- **UI kit:** `DropCard` link mode (internal paths only) + `result` action, `WinnerRow`, `buttonClass`, `safePhoto` moved to `photo.ts`, `BOTTOM_NAV_SPACE` exported; `useFormatDate` in `@drop/i18n`; new copy with Amharic drafts.
- **User's decisions (plan gate):** contract synced to 0.4.0 first; Q1 dates/times instead of countdowns (no server clock off the socket; contract request 010); Q2 winners derived from Results (contract request 011); split F04a (this) / F04b (Detail, Join, G5).
- **Not done here:** Detail, A4/A4b/Joined sheets, G5 (F04b); paging; delivery photos.

## Self-review

- **Server is right:** nothing optimistic — "Joined" and the balance come from `GET /drops`/`GET /wallet`; "alerts are on" only after the PATCH's answer or `/me`; the alerts button busy until the answer, through a 429 wait and across tab switches.
- **Money:** santim from the API to `DropCard`/`BalanceChip`, formatted there by `useFormatEtb()`; no `/ 100`, `toFixed`, `parseFloat` or fee literal in the diff; "Join · Free" at 0.
- **Clock:** no countdown on Home (plan Q1); the only timer is G1's 3 s slow note (`use-slow.ts`, one `setTimeout`); no `Date.now()` in `core-ts`.
- **Idempotency:** the alerts PATCH — one key per tap, the same key on its 429 resend (asserted in `mock.log`), and a final `RATE_LIMITED` keeps the key (`isOutcomeUnknown`).
- **New values:** each chip, card fee, badge and href reads its own field (`balanceSantim`, `freeTokens`, `entryFeeSantim`, `startAt`/`deadlineAt`, `id`); checked by grep and the tests' exact values.
- **Async tests:** every test waits for the data it asserts on; two that didn't (the `/me` invalidation count, the decided-once tab) were caught by the proofs and rewritten.
- **Static export:** `?tab=` read with `useSearchParams` inside `<Suspense>`; links with trailing slashes and `prefetch={false}`; the build writes one HTML per route; the live-build e2e passes.
- **Boundaries and privacy:** Home imports `@drop/api`, `@drop/ui`, `@drop/i18n` only; winners are handles, no phone; no practice code.
- **Copy:** every string via `@drop/i18n` in am and en (Amharic drafted, listed for the copywriter); no banned words.
- **Screens:** every state has am and en screenshots (22).
- **Docs:** plan.md's Files, Design, Screens and AC→tests match the code (review S1 fixed).

## Automated gate

Final run, after the review fixes (`pnpm verify`, exit 0, no test passed only on retry):

| Check | Result | Command |
| --- | --- | --- |
| typecheck, lint (boundaries), unit tests, golden, i18n keys, contract types, Prettier, static-export source | PASS — 1,333 unit tests (api 412, ui 403, core-ts 140 incl. golden, live 108, miniapp 102, config 44, i18n 16, telebirr 15, scripts 93) | `pnpm check` |
| static export build (live) | PASS — one HTML per route | `pnpm build` |
| size budget | PASS — `/` (Home) **246.32 kB**, other routes **234.71–234.89 kB**, `/welcome` **238.64 kB**, of 300 kB (main/F05: 232.85–233.06 kB, `/welcome` 236.17 kB: Home +13.3 kB for the real screen, the rest +1.9 kB of shared copy and client code) | `pnpm size` |
| live build in a browser | PASS — 14 | `playwright test --project=live` |
| e2e + axe on the mock build | PASS — 106 (incl. axe on every Home state in am and en) | `playwright test --project=static` |
| dev server | PASS — 2 | `E2E_DEV=1 playwright test --project=dev` |
| Storybook stories (axe, 48 px, Amharic, 360 px) | PASS — 210 (DropCard Result/AsLink, WinnerRow Recent, States G2AlertsOn new) | `E2E_STORIES=1 playwright test --project=stories` |

History: attempt 1 (before review) failed in the live project — `/` and `/welcome` (which lands on Home) logged three
`net::ERR_CONNECTION_REFUSED`: the live build's Home now reads `GET /drops` (public, anonymous) and no drop-backend runs
in e2e. Fixed in `0c97c88` by answering that one read in `e2e/live.spec.ts` as an empty backend would (the
no-console-error check stays; any other API call still fails it). Attempt 2: exit 0 (Home 246.08 kB). After the
review fixes: `pnpm check` and `pnpm screens --grep home-` (22 states × 2), then this final run.

## Acceptance criteria

| AC | Status | Evidence |
| --- | --- | --- |
| F04a-1 A2, G1, G2, G3 in am/en | PASS | `home-{live,upcoming,upcoming-joined,results,results-winners,free,loading,empty,empty-alerts-on,offline,error}-{am,en}.png` (22), checked below; axe clean on each |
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
| A2 | Results | `home-results-am.png` | `home-results-en.png` | yes — "See result", badges without a clock (Deviations) |
| A2 | Results, scrolled to the recent winners | `home-results-winners-am.png` | `home-results-winners-en.png` | yes — see Deviations (winners from Results, Q2) |
| A2 | Free entry | `home-free-am.png` | `home-free-en.png` | yes — "Join · Free" |
| G1 | loading | `home-loading-am.png` | `home-loading-en.png` | yes |
| G2 | empty | `home-empty-am.png` | `home-empty-en.png` | yes |
| G2 | alerts on | `home-empty-alerts-on-am.png` | `home-empty-alerts-on-en.png` | yes — body without the alerts ask, the note in the button's place (D2, D3) |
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
| `queries.test.ts` › the lists stay fresh for 30 s … | written failing before `staleTime` was added (perf P1) |
| `retry.test.ts` › is true after RATE_LIMITED … | written failing before the fix (money M1) |
| `store.test.ts` › a bid's first decision is final (0.4.0) … (sync branch) | bid 409s not stored (`isStored` returning false) |
| `DropCard.test.tsx` › only an internal path is linked | the control-character check removed (SEC1) |
| `DropCard.test.tsx` › the name is indigo text … h3 unless … h2 | (1) `text-indigo` removed (D1); (2) `headingLevel` ignored (A3) |
| `DropCard.test.tsx` › the badge's clock icon can be left out | `badgeIcon` ignored (D4) |
| `States.test.tsx` › without the alerts button the body doesn't ask … | the body always `emptyBody` (D2) |
| `States.test.tsx` › its status line sits where the alerts button was, always in the accessibility tree | the region `empty:hidden` again (A1) |
| `States.test.tsx` › when the focused alerts button goes away, focus moves to the status line | the focus hand-off removed (A2) |
| `States.test.tsx` › a note never steals focus the user put elsewhere | the note focused unconditionally |
| `home.test.tsx` › the tab is kept in the URL … | the tab change not written to the URL (Q1) |
| `home.test.tsx` › opened with ?tab=results … | `?tab=` ignored (Q1; the first proof run skipped it: `-t` is a regex and the `?` broke the match) |
| `home.test.tsx` › the opening tab is decided once … | the opening tab recomputed each render (Q2; the first version stayed green — it asserted before TanStack's timer-scheduled render; it now checks the refetched data and lets the render land) |
| `home.test.tsx` › switching tabs while the PATCH is in flight … | the busy flag lost on the remounted empty state (Q3) |
| `home.test.tsx` › a network failure shows G3; Try again refetches the tab | no focus hand-off after the retry (A2) |
| `home.test.tsx` › the cards loading on their own never take focus | focus taken on every load |
| `home.test.tsx` › a 429 waits Retry-After, busy, and sends the same key once more | `retryDelay: () => 0` (M3) |
| `home.test.tsx` › no free-bids chip when the user has none | the chip shown at 0 (S3) |
| `home.test.tsx` › no alerts button once /me says alerts are on | `/me`'s `newDropAlerts` ignored (Q5) |
| `use-slow.test.ts` › turns true after 3 s of loading … | — (new unit test of moved code, fake timers; Q10) |

Not proven by a break: `home.test.tsx` › is left out, silently, when the results list fails (a guard against a future
change; no current code path to break).

## Review findings

Panel: spec-verifier, quality-reviewer, money-reviewer, security-reviewer, design-match, a11y-i18n, perf-budget,
contract-keeper (live-clock-reviewer not chosen: no clock, socket or bid code in the diff). Round 1: four FAIL verdicts
on MAJORs (quality, design-match, a11y-i18n, contract-keeper on the sync commit), four PASS. All MAJORs fixed; no BLOCKER.

| id | reviewer | severity | summary | decision |
| --- | --- | --- | --- | --- |
| C1 | contract-keeper | MAJOR | the mock replayed only 2xx; 0.4.0 makes a bid's first decision final (201 **or** 409) | fixed in `8f97f45` on `contracts/sync-0.4.0` (test: `store.test.ts` › a bid's first decision is final) |
| Q1 | quality | MAJOR | the selected tab in `useState`: Back or a reload lands on Live now | fixed in `ea3d018` (`?tab=`; tests: the tab is kept in the URL, opened with ?tab=results, an unknown ?tab= is ignored) |
| D1 | design-match | MAJOR | the card's name in default black, not indigo | fixed in `b1628f4` (`DropCard.test.tsx` › the name is indigo text) |
| D2 | design-match (also a11y note) | MAJOR | G2's body says "turn on alerts" when they're on or there's no button | fixed in `b1628f4` (`states.emptyBodyNoAlerts`; `States.test.tsx`, `home.test.tsx`) |
| A1 | a11y-i18n | MAJOR | the alerts status region `display:none` while empty: its text may never be read | fixed in `b1628f4` (the note in `States`, always in the tree) |
| A2 | a11y-i18n | MAJOR | focus falls to `<body>` after the alerts PATCH succeeds or "Try again" works | fixed in `b1628f4`/`ea3d018` (focus to the note / the tab's content, only when lost) |
| M1 | money (latent) | MINOR | a final RATE_LIMITED ended the action: after NETWORK → 429 the next tap got a new key | fixed in `b1628f4` (`isOutcomeUnknown` true for RATE_LIMITED) |
| M2 | money (also security, quality, contract notes) | MINOR | `Retry-After` isn't CORS-readable cross-origin; the 1 s default applies | follow-up: contract request 010 amended (expose it, or confirm a shared origin) |
| M3 | money | MINOR | the 429 test didn't prove the wait | fixed in `ea3d018` (≥ 950 ms between the two PATCHes) |
| SEC1 | security | MINOR | the link guard passed `/\t/evil.test` (tab/CR/LF stripped by the URL parser) | fixed in `b1628f4` (control characters and spaces refused, must resolve on-origin) |
| S1 | spec-verifier | MINOR | plan Design, Screens and decision 7 out of date | fixed (plan.md) |
| S2 | spec-verifier | MINOR | the 10 s cap and 1 s default not on record | fixed (plan decision 7) |
| S3 | spec-verifier | MINOR | free-bids chip hidden at 0, untested and unrecorded | fixed (plan decision 5; tests at 0 and 3) |
| S4 / Q8 | spec-verifier, quality | MINOR | the winners "list fails" half untested | fixed (`home.test.tsx` › is left out, silently, when the results list fails) |
| S5 | spec-verifier | MINOR | no Self-review section, no size figure | fixed (this report) |
| S6 | spec-verifier | MINOR | parent F04 `verifying` while F04b is `todo` | fixed (F04 `in_progress`) |
| Q2 | quality | MINOR | the default tab recomputed on every refetch | fixed in `ea3d018` (decided once) |
| Q3 | quality | MINOR | the alerts mutation remounted per tab: a second PATCH possible | fixed in `ea3d018` (owned by the page) |
| Q4 | quality | MINOR | the wallet query has no loading or error state | kept by decision, recorded in plan decision 5 (secondary chips) |
| Q5 | quality | MINOR | "alerts on" test asserted before `/me` | fixed |
| Q6 | quality | MINOR | the 429 test checked copy that never renders; busy unproven | fixed (busy during the wait, no `alertsError`) |
| Q7 | quality | MINOR | a 600 ms literal sleep | fixed (`TAP_LATCH_MS + 50`, as the welcome tests; fake timers clash with MSW here) |
| Q9 | quality | MINOR | assertions on Tailwind classes | fixed (badges by text, `BOTTOM_NAV_SPACE` imported) |
| Q10 | quality | MINOR | `useSlow` untested | fixed (`use-slow.ts` + fake-timer test) |
| Q11 | quality | MINOR | `buttonClass` duplicated `<Button>`'s base classes | fixed (one `base()`) |
| Q12 | quality | MINOR | `cardAction` called twice per drop | fixed |
| P1 | perf | MINOR | every focus/Back refetched three lists | fixed (`staleTime` 30 s) |
| P2 | perf | MINOR | `/me` refetched on each empty-tab mount | fixed (`staleTime: Infinity` on Home's observer) |
| P3 | perf | MINOR | one full-size product image for 48 px thumbnails and cards | follow-up (F04b spec: confirm sizes or a contract request) |
| P4 | perf | MINOR | cards not memoised | follow-up, only if profiling shows jank |
| P5 | perf | MINOR | Home ships all seven `States` variants (≈1.5 kB) | follow-up; plan's threshold corrected to the page chunk |
| D3 | design-match | MINOR | the "alerts on" line read like a footnote | fixed (in the button's slot) |
| D4 | design-match (also a11y note) | MINOR | clock icon on ended/paused badges | fixed (`badgeIcon="none"`) |
| D5 | design-match | MINOR | the results screenshot didn't show the winners | fixed (`home-results-winners-{am,en}`) |
| D6 | design-match | MINOR | balance chip 48 px, free-bids chip 40 px; header lays out differently by language | follow-up (`Chip.tsx`, F03a, not in this diff) |
| D7 | design-match | MINOR | the `Result` story's badge isn't what ships | fixed |
| A3 | a11y-i18n | MINOR | card `h3` straight under the `h1` | fixed (`headingLevel={2}` on Home) |
| A4 | a11y-i18n | MINOR | winners `<ul>` without `role="list"` | fixed |
| A5 | a11y-i18n (also quality, perf notes) | MINOR | balance chip and "Try a practice drop" navigate from buttons | follow-up (F03c components need an `href`/`Link` option) |
| A6 | a11y-i18n | MINOR | Amharic start times ("8:00 ከሰዓት", Gregorian months, Ethiopian-clock ambiguity) | follow-up for the copywriter/product, listed in `packages/i18n/README.md` |
| A7 | a11y-i18n | MINOR | axe only saw Home's first paint | fixed (`e2e/a11y.spec.ts` over every Home state, am + en) |
| A8 | a11y-i18n | MINOR | G3/generic error replace the skeleton unannounced | follow-up (a polite region around the panel's state, without reading whole lists) |
| C2 | contract-keeper | MINOR | mock idempotency scoped by method + path, not per key | follow-up (pre-dates the sync) |
| C3, C4 | contract-keeper | MINOR | the mock's join-order comment; a "400" left in a comment | fixed in `8f97f45` |
| C5 | contract-keeper | MINOR | a POSTPONED card offers "Join · ETB 10" though joining is closed | follow-up (F04b spec: decide with design; 0.5.0 makes POSTPONED final) |
| C6 | contract-keeper | MINOR | "joining opens at …" from `registrationOpensAt` | follow-up (F04b; contract request 010 amended) |
| C7 | contract-keeper | MINOR | 503 INTERNAL with `Retry-After` not resent | follow-up (F04b spec) |
| C8 | contract-keeper | MINOR | CONSENT_REQUIRED on the alerts PATCH shows the generic line | rejected: the app QueryClient's MutationCache already sends any CONSENT_REQUIRED to A1 (`apps/miniapp/src/lib/query-client.ts`) |
| C9 | contract-keeper | MINOR | no "Contract requests" section | fixed (below) |

Notes (no decision needed): bundle +13.1 kB on Home (perf, PASS); `queryKeys.wallet`/`me` aren't keyed by user — the
session gate replaces the route on a failed sign-in, and in-page session switches belong to F05b's SEC2 (close the
client and clear caches on sign-in/out); `useFormatDate` throws on an unparseable date (contract `format: date-time`);
drop-backend's checkout is on `task/B07` (contract 0.5.0, unmerged) — 0.4.0 is its main.

## Gaps

- No design frames are exported: screens were compared with design-spec only.
- Amharic screenshots render in macOS's Ethiopic font (ADR-F07 ships none); Android's Noto Sans Ethiopic widths differ.
- `Retry-After` and any CORS behaviour can't be exercised by MSW (same origin); production depends on contract request 010.
- Recent winners show product photos, not delivery photos (contract request 011).
- Home's live and upcoming badges are times, not countdowns, until a server clock exists (contract request 010).

## What changed

- Home (`/`): the three tabs from `GET /drops` (tab in `?tab=`), header chips from `GET /wallet`, cards whose one
  action is a link (live room, waiting room, detail, result), dates in Addis time, recent winners, bottom nav.
- G1, G2 (with "Turn on drop alerts" → `PATCH /me/preferences`, a 429 resent with the same key), G3 and a generic error.
- `@drop/api`: drops/wallet query options, `Retry-After` on RATE_LIMITED, the 429 resend policy, RATE_LIMITED keeps the key.
- `@drop/ui`/`@drop/i18n`: DropCard links, `result`, heading level and badge icon; `WinnerRow`; G2's note;
  `useFormatDate`; 15 new copy keys.
- The contract sync to 0.4.0 (its own branch) and the mock's bid replay.

## Deviations from the design

- **No countdowns** on Home or (later) Detail: upcoming badges read "Starts Nov 21, 8:00 PM", live cards "Live"
  (design-spec A3 "Starts in 5:14:30", PRD S1 live clock) — no server clock outside the live socket (CLAUDE.md rule 4;
  plan gate Q1; contract request 010).
- **Recent winners** from the Results answer, product photos only (PRD S1 asks for delivery photos; plan gate Q2;
  contract request 011).
- **Results cards** read "See result" (design-spec §3 DropCard has join / enter / joined only) and their badges say
  what happened ("Ended Nov 18", "Cancelled", "No winner") without the clock icon.
- **Copy without a design source** (drafted, listed for the copywriter): Home's heading, badges, "See result",
  "Recent winners", the alerts lines, G2's alerts-off body, the generic error.

## Contract requests

- [010 — A server time on REST](../../contract-requests/010-server-time-on-rest.md): countdowns outside the live room,
  "joining opens at …", and exposing `Retry-After` (and `X-Server-Time`) through CORS.
- [011 — Recent winners with consented delivery photos](../../contract-requests/011-recent-winners.md).

## Follow-ups

- **F04b** (next): Detail, A4/A4b/Joined, G5 — with the review's forward notes in `docs/tasks/F04b/spec.md`.
- `Chip.tsx`: one height for the balance and free-bids chips; a steady header layout across languages (D6).
- `BalanceChip` and G2's practice button as links (`href` + `Link`, like `DropCard`; A5).
- A polite announcement when a tab's first load fails (A8).
- Mock idempotency per key across routes (C2); 503 `Retry-After` resend (C7).
- Product image sizes or a thumbnail variant (P3); memoised cards if profiling shows jank (P4); split `States` if a
  route nears the budget (P5).
- Amharic time-of-day wording (A6) for the copywriter/product.
- Client behaviour from 0.4.0 not built yet: the refresh retry after 429/503 and the login retry after 503 (session).

