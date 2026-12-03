# F57b report: API calls, the owner's brave pass

## Review brief
- **Lifetimes** (`packages/api/src/queries/*`): `/me` and `/wallet` 5 min (inside drops the socket's `you`, F57),
  `/winners` 10 min, the drop lists 60 s, `/drops/{id}` 10 min, `/me/drops` 2 min, the ledger 5 min, the inbox 2 min
  (and marked stale when the bell's count changes, `shell/use-shell-data.ts`), `/awards/{id}` 2 min.
- **The return rule** (`lib/query-client.ts` `returnRule`): TanStack's focus listener reports a return only after 30 s
  away; hidden, intervals pause as before. Home's cards keep following through a hide under 30 s
  (`features/drops/live-slots.tsx`).
- **`/config`** (the owner's "Decided"): 5 min, never on a return, no interval; a `FLAG_OFF` or `CONSENT_REQUIRED`
  answer marks it stale (the app's query client).
- **Write answers for `/me`** (`writeSavedPreferences`, `PREFERENCES_SCOPE`): Me's switches, the language, the Home
  checklist and the SMS reminders write the `PATCH`'s saved preferences into `/me`; one at a time; an answer after a
  hand-over writes nothing; a refusal or unknown outcome reads `/me` as before.
- **By-code seeds the drop** (`lib/use-drop-id.ts`, `dropByCodeQuery`): the lookup waits for the settled session, sends
  its token (the contract: "the token is optional") and its answer seeds `/drops/{id}` for that session.
- **No claim poll** (the owner: "On open only"; `features/claim/claim-route.tsx`): read on open and on a return past
  its 2 min. F36's timeline test now says the change shows the next time the page opens.
- **Where the risk is:** money (5-minute wallet and `/me`: every write invalidates or writes the server's answer);
  the claim timeline no longer moving while open (the owner's decision); by-code with a token (the session's key).
- **Split:** the join in ≤ 2 calls is F57c (plan D1). Outside `owns`: live-slots, home-data's checklist write,
  claim-route and claim-view, the `session` passed to `useDropId` in drop-detail and claim-route.

## Automated gate
| check | command | result |
|---|---|---|
| unit + lint + types + golden + i18n | `pnpm check` | PASS (one Prettier warning on a test, fixed) |
| e2e, every static spec | `playwright test --project=static` | first run 923 passed, 70 failed: the e2e helpers held or failed the drop's own read, which by-code now replaces (fixed: they hold or fail its first read, by its code; the room's stuck state waits for its ladder); the seven affected specs after: 237/237 |
| call budget | `playwright test --project=static e2e/api-calls.spec.ts` | 12/12 |
| live build, size | `pnpm build`, `pnpm size` | PASS; the largest route 286.07 kB (F57: 285.62 kB) |
| after the review fixes | `pnpm check`; mock build; the budget and the touched specs | PASS: 315 e2e, 12/12 budget |
| smoke, full | `make seed-drop`, `make seed-drop MINUTES=45`; `caffeinate -i pnpm smoke` under smoke.lock (`DROP_PORT_BASE=4173`), on battery at 57 % (the owner's OK, 3 Dec) | **40 passed, none skipped** |
| final, attempt 1 | `caffeinate -i pnpm verify` under the lock, after merging main (12921b1) | FAIL in unit: five `login-screen.test.tsx` tests (F33's) timed out under load; 13/13 alone, twice |
| final, attempt 2 | the same | FAIL in e2e (28 min on battery at 42 %, load ~20 with lane A): `acceptance-drop-{am,en}` (the demo sim never reached its last phase in 150 s) and four claim screens (a closed browser, a missed heading); 2 flaky. Both specs alone: **44/44** at load 20. Unit, build, size and the live and dev projects green |
| final, attempt 3 | the same, on AC power once lane A freed the lock | **PASS**: unit miniapp 1,973, api 1,736, root 385; e2e live 100, static 993, dev 2, no flakes; build; size, the largest route 286.23 kB |

## Call budget (AC 1): the mock journeys
| journey | before F57 | F57 | F57b | target |
|---|---|---|---|---|
| (a) cold start → Home, signed in | 9 | 9 | 9 | the reads Home shows, once |
| (b) Home → Drops → Winners → Me → Home | 9 | 2 | 2 (G3's winners key, a ticket) | 0 within lifetimes |
| (c) Detail → join → You're in → waiting room | 20 | 15 | 14 | ≤ 2 for the join: F57c |
| (d) the live room, 3 bids | 12 | 3 | 3 | a bid = 1 |
| (e) hidden 20 s, Home | 5 | 3 | 1 (a ticket) | 0 |
| (e) hidden 20 s, the room | 5 | 0 | 0 | 0 |
| (e') hidden 40 s, Home | — | — | 2 (the bell's `/me`, a ticket) | only past-lifetime reads |
| (f) the room's socket cut | 3 | 1 | 1 (a ticket) | — |
| (g) a settings switch on Me | — | — | 1 (the `PATCH`) | 1 |
| (h) Detail by its code, cold start | — | — | 6: the drop read once (by-code), with the start's config, session, wallet, `/me`, ticket | the drop 1 |
| (i) a claim page open 35 s | — | — | 0 | no poll |

The tickets on Home (b, e) are the live client's own: Home's cards no longer let go under 30 s hidden, but the client
replaces a socket it heard nothing on while the page was hidden, and opens one again when the tab comes back to Home.
Its reconnect rules are out of scope: a follow-up.

## Tests proven
| test | how it went red |
|---|---|
| `query-lifetimes.test.tsx` "a return after less than 30 s away reads nothing…", "a return after 40 s reads only…", "past 60 s … 5 min … 10 min" | F57's code (no return rule, F57's lifetimes): all three red; `RETURN_AFTER_MS` 0: the first red |
| me "a switch costs the PATCH alone…" | the answer not written (`/me` re-read): red |
| use-drop-id "signed in, a ?code= costs one call…" | the seed dropped: red (`GET /drops/{id}` sent) |
| live-cards "a page hidden under 30 s keeps its cards followed…" | the provider's immediate hide (main's): red (3 `unsub`s at once) |
| query-client "/config marked stale … a FLAG_OFF / CONSENT_REQUIRED answer" | the mark dropped: both red |
| query-client "the return rule (F57b)…" | every return reported (the 30 s check dropped): red |
| claim "H6 polls nothing; the timeline shows the team's change the next time the page opens" | the 30 s poll (main's): red (10 extra reads in 5 min) |
| me-refetch "the bell's count changing marks the inbox stale" | the mark dropped: red |
| claim Q4 "a new status settles an action…" (rewritten: statuses read on returns, no poll) | ran green with the poll gone; its premise (a read showing another status) now comes from a return |
| query-client "a retry paused while hidden resumes on any return…" (review L1) | main's return rule without the short-return resume: red (the query stayed paused, the mutation pending) |
| me "writeSavedPreferences …" (3 tests: C1, M2, Q1) | `onboarding.checklistHidden` not written, the mark and the read not restored: all three red |
| me-refetch "the bell's count changing … reads the wallet again" (review M1) | the wallet's invalidation dropped: red |

## Self-review
- **Server is right:** every number shown is a read, the socket's `you` or a `PATCH`'s answer; nothing summed. Writes
  still invalidate what they change; a preferences answer keeps other writes' stale marks.
- **Money:** no new arithmetic; the 5-minute wallet is re-read on every money write, a followed drop's end and the
  bell's count changing (refunds and demo credits come with a notice).
- **Clock, idempotency, static export, boundaries, privacy, copy:** unchanged (keys and scopes only).
- **Async tests:** each new test waits for what it counts; the rewritten ones say why (plan D11).
- **Docs:** the plan's Files, budget rows and AC names match the code (review S4).

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | done | `e2e/api-calls.spec.ts` 12/12; every stance row met except "a return within 30 s: 0" on Home (1 ticket, the live client's: F57d, accepted by the PM) and the join (F57c) |
| 2 | done | the tests above, each red first; "a claim page polls nothing" (claim) |
| 3 | done | money-reviewer's MAJOR (M1) fixed and red-proven; live-clock's MAJOR (L1) fixed and red-proven |
| 4 | done | the smoke **40/40**; the final verify green (attempt 3); no BLOCKER or MAJOR open (S1 moved to F57d) |

## Review findings
Panel: quality PASS; spec FAIL (S1), contract-keeper FAIL (C1), money FAIL (M1), live-clock FAIL (L1).

| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| L1 | live-clock | MAJOR | The return rule also swallowed the focus signal that resumes a retry paused while hidden: a bid's resend or a lookup could stay stuck after a short glance away | fixed: a short return resumes paused mutations and continues paused queries (no refetch); test red without it |
| C1 | contract-keeper | MAJOR | A preferences answer left `onboarding.checklistHidden` behind (`= preferences.homeChecklistHidden`): Home's checklist could come back | fixed in `writeSavedPreferences`; test red without it |
| M1 | money | MAJOR | A 5-minute wallet hid refunds for drops the app doesn't follow and demo credits | fixed: the bell's count changing (each comes with a notice) re-reads the wallet; the comment corrected; test red without it |
| S1 | spec | MAJOR | "A return within 30 s: 0" is 1 on Home (a ticket) and no follow-up was filed | accepted by the PM (3 Dec) and moved to **F57d** ("the live client keeps a quiet socket through a short hide"): the cause is the live client (hidden, its replace timer keeps the 2 s cadence's slack), outside `owns`; the plan's row corrected |
| M2 / Q1 | money, quality | MINOR | `writeSavedPreferences` reset `/me`'s age, erased other writes' stale marks and cancelled their reads | fixed (age kept, the mark and the read restored); tests red without it |
| M3 | money | MINOR | D3's "Balance now" rarely showed (it waits for a read on its page; the wallet lives 5 min) | fixed: the result's wallet read counts only answers on its page |
| S2 | spec | MINOR | A claim page reopened within 2 min read nothing; the owner said "on open" | fixed: claim pages read on every open (`refetchOnMount: "always"`), no interval |
| S3 | spec | MINOR | The SMS switch didn't re-read `/me` on an unknown outcome | fixed |
| Q2 / Q3 / Q5 / Q6 / Q7 | quality | MINOR | Rewritten tests vacuous or misnamed; focus left forced on a failure; dead scenario entries | fixed: F41 L1 resets the drop's cache; the waiting room's test keeps only the order; `afterEach` resets focus; the name; the dead entries removed |
| Q4 | quality | MINOR | Locale's no-re-read checks counted only answered reads after a 50 ms sleep | partly: every `GET /me` sent is counted now; the short waits stay |
| L3 | live-clock | MINOR | The cards' 30 s timeout didn't re-check visibility | fixed |
| C2 / Q8 | contract-keeper, quality | MINOR | Comments saying the opposite of the code (by-code, preferences, keys, home-data) | fixed |
| S4 / S5 | spec | MINOR | The plan's rows and the report's sections | fixed |
| C3 / S6 | contract-keeper, spec | MINOR | D7's token-less follow-up not recorded; result, claim and Help by code not pinned in the budget | follow-ups (below) |
| L2 | live-clock | MINOR | The room's "lobby + a refused drop read with no data" branch lost its direct test | follow-up |
| S7 | spec | MINOR | README row | the PM's board |

Notes: C4 (drop-backend 0.13.34: F59's sync; nothing F57b uses changed), N1 (the by-code seed after a hand-over:
aborted by `forgetPreviousUser`'s reset), the `useV1DropId` note (test-only path).

## Gaps
- Flaky under load (attempts 1 and 2 of the final verify, green in attempt 3 on AC): F33's `login-screen.test.tsx`
  timeouts; the acceptance journey's 150 s sim wait; claim screens on a closed browser. Each passes alone.
- Home's return under 30 s still costs a ticket (S1): the live client's, moved to F57d.
- The fixes after the panel weren't re-reviewed; each is red-proven.

## Contract requests
None new. Request 024 (B31) will change the bell and the shared public reads; by-code now sends the token (D7), which
024's direction undoes for the shared reads (follow-up below).

## Follow-ups (for the PM)
- F57d (on the board, lane A after F62): the live client keeps a quiet socket through a short hide (review S1).
- F64 (next in lane B: 0.13.35, B31): by-code token-less again with the drop reads, and "joined" from `/me/drops`,
  which a token-less seed needs for signed-in screens to keep the one-call target (review C3, plan D7).
- The budget for result, claim and Help opened by a code (review S6).
- A direct test of the room's "lobby + a refused drop read with no data" branch (review L2).
