# F81 report: V3 Home part 5, the vote

## Review brief
- **The sync (its own commit `128b8be0`):** contract 0.13.42 → 0.13.44; a 14th mock area `polls` (currentPoll, pollVote:
  9 codes + NETWORK + LOST; the vote counts, recomputes percents by the largest remainder, 409/410/404/422 as the
  contract orders them, the body and consent before the key); `GET /me` derives `openPollChoice`; `contract.test.ts` 43
  operations / 240 coded / 17 LOST. `packages/api/src/mocks/**`, `problem.ts`, `queries/{polls,keys,index}.ts`.
- **API layer:** `packages/api/src/queries/polls.ts` keeps the keys and `currentPollQuery` (token-less, 30 s, public key);
  `queries/me.ts` gains `writeIntoMe` (what `writeSavedPreferences` did, now shared).
- **Feature:** `apps/miniapp/src/features/home/vote/`: the lazy chunk; `use-vote.ts` (the read with a per-QueryClient set
  of closed polls, the keyed vote); `poll-writes.ts` (the POST, the 201 into the caches, the 410's null); `end-day.ts`;
  local icons; one mount line in `guest-home.tsx` and `signed-in-home.tsx`; seven `home` keys (en + am) from the
  handoff's strings. Commits `badd28f6`, `f3ba4b30`, `f11e33c2`, `16595abe` (the size fix: plan D11).
- **Tests outside `owns`:** `e2e/api-calls.spec.ts` (AC4 budgets), `e2e/live-backend.smoke.ts` (AC5 vote step),
  `e2e/live-build.spec.ts` (the poll read stubbed in the live build's boot checks, added at the final verify).
- **Risk:** the key rule (D8), the 410 hide (D6: a per-QueryClient set plus `{poll: null}`), the no-re-read write, the
  bundle (a lazy chunk).
- **Decisions:** the owner's sync yes and literal copy (the PM's message); readings D1–D13 in plan.md, none needing the
  owner; the owner asks are under Follow-ups.
- **Not done:** admin polls, a socket for results, analytics, a poll title line.

## Self-review
- Server is right: no choice before the 201 or `Me.openPollChoice`; every row `aria-disabled`, the tapped one busy, until
  the answer; the 201 written (the contract says write, not re-read; F57b's server numbers).
- Money: none on this section.
- Clock: the end day on the server minute (`useNow(60_000)` shared ticker + the Home offset + core-ts); no interval.
- Idempotency: the key made at the tap, kept per option until a definite answer; Try again and a re-tap reuse it; another
  option a new key; the MSW log asserts it.
- New values: `openPollChoice` compared with the shown `Poll.id` only (vote-section); totals and percents from the poll.
- Async tests: each waits for its data (`settle()` + a cache check where TanStack batches renders).
- Static export: no server features; `pnpm build` writes every route; lazy `import()` only.
- Boundaries and privacy: no phone shown; the choice is the user's own (`/me`, the 201); the poll cache is public totals.
- Copy: all through `home` (en + am) from the handoff's strings; the errors reuse `common`.
- Screens: guest, before, after, none × en/am, `checkScreen()` green.
- Docs: plan's Files and AC→tests match the code (updated after the size fix).

## Automated gate
| check | result | command |
|---|---|---|
| sync commit `128b8be0` | PASS: `pnpm check` green (Prettier formatted the new files after the run; the api package's steps re-run green) | `pnpm check` |
| `pnpm check` (lean gate, run 1) | FAIL outside F81: `@drop/live` `client-lifetime.test.ts` "1013 (and 1012): each delay a random share…" timed out at 5 s, load average 19.6; alone 22/22 passed; run 2 all 30 tasks green | `pnpm check` |
| `pnpm build` | PASS (live static export) | `pnpm build` |
| `pnpm size`, first | FAIL: `/drop` 290.33 (over by 332 B), then 290.16 after moving the writers out of `@drop/api`; cause found by bisecting builds (plan D11), fixed in `16595abe` | `pnpm size` |
| `pnpm size`, after the fix | PASS: `/` 288.50 (main 288.23, +0.27), `/drop` 289.56 (main 289.68, −0.12), `/drop/live` 288.60 (main 288.71), `/me` 287.01 (main 287.12), `/drop/wait` 287.25 (main 287.07, +0.18) | `pnpm size` |
| Home e2e + budgets | PASS after one fix: `home.spec.ts`'s guest "Sign in" locator matched "Sign in to vote" (strict mode), made exact (and in `api-calls.spec.ts`); then 10/10; budgets: a-cold-home 10, signed out 5, e2-hidden-40 2 | `playwright test --project=static e2e/home*.spec.ts e2e/api-calls.spec.ts` |
| vote screens | PASS 9/9 (`checkScreen()` en + am) | `pnpm screens --grep "home-vote|F81"` |
| `pnpm check` after merging main (F85) | FAIL outside F81, twice, both in `@drop/live` under load (load average 21, then 16): first `client-lifetime.test.ts` "1013 (and 1012)…" timed out at 5 s (as in run 1 above), then `client-log.test.ts` "a ticket we stopped waiting for: TIMEOUT…" logged no TIMEOUT. The other 29 tasks were green. Re-ran only that step: `pnpm --filter @drop/live test` 296/296, and the two files 3 × 33/33. F81 touches `packages/live` only in `ws-types.ts`'s generated header | `pnpm check` |
| smoke (sign-up, log-in, vote) | PASS on run 3 (Smoke section) | `pnpm smoke --grep …` |
| final `pnpm verify`, run 1 (`6e469b39`) | FAIL, F81's own: 54 of the live project's 106 red. Every route draws Home, whose `GET /polls/current` went to localhost:8000 (the running drop-backend's CORS refused origin 21890) and failed `live-build.spec.ts`'s console check: the plain boot, the deploy CSP's and the Vercel config's. Check, build and size were green (sizes as below); the mock and dev projects didn't run. Fixed in `f97df07a`: the spec answers the read with `{poll: null}`, as it answers `/drops`, `/winners` and `/config`; `playwright test --project=live` 106/106 on that build | `pnpm verify` |
| final `pnpm verify`, run 2 (`f97df07a`, under `final-verify.lock`, AC power) | PASS in 11 min 40 s, no retries or flakes. Check 30/30 tasks; build; size: `/` 288.51, `/drop` 289.57, `/drop/live` 288.61, `/me` 287.02, `/drop/wait` 287.28 (all under 290); live 106/106; static 1078/1078 (10.3 min); dev 2/2; the turbo cache pruned to 2.9 GB | `pnpm verify` |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 the sync stands alone, `pnpm check` green | met | `128b8be0` touches only contracts, generated types and the mocks/area wiring; `pnpm check` green on it |
| 2 unit tests, red first | met | `vote-section.test.tsx` (19), `poll-writes.test.ts` (4), `end-day.test.tsx` (2), `queries/polls.test.ts`, mocks `polls/handlers.test.ts` (9); "Tests proven" below |
| 3 screens en + am, `checkScreen()` | met | `e2e/screenshots/home-vote-{guest,before,after,none}-{en,am}.png`, `e2e/home-vote.spec.ts` 9/9 |
| 4 Home's request count ≤ main + 1 | met | `API-CALLS a-cold-home` 10 (main 9), `a-cold-home-signed-out` 5 (main 4): the poll read |
| 5 `pnpm verify` green; the smoke votes on drop-backend | met | final `pnpm verify` run 2 green (gate table); the smoke run 3, 3/3: `F81 vote: Game zone kit in poll 01a24ace-… (2 votes now); the replay the stored 201, another key 409` (Smoke section) |

## Review findings
Verdicts: spec-verifier PASS, quality-reviewer PASS, design-match PASS, contract-keeper PASS (all on `0b4ee8ef`); no
BLOCKER or MAJOR.

| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| C1 | contract-keeper | MINOR | the mock voted 201 on a known poll that wasn't current (not closed, before its end): 404 by the contract | fixed (handlers.ts; test "404 for a known poll that isn't the current one…", red without the fix) |
| C2 | contract-keeper | MINOR | the mock checks a non-UUID `pollId` after the consent (the server: with the body and key, before it) | follow-up: the `before` hook has no path; no app path sends a non-UUID id |
| S1 | spec-verifier | MINOR | README's F81 row still "todo" | rejected: lane mode, the PM owns README; the spec's frontmatter carries the status |
| S2 | spec-verifier | MINOR | the brief's "asks listed below" had no list | fixed: Follow-ups list the owner asks |
| S3 | spec-verifier | MINOR | the smoke step skips with no poll: a green run could hide AC5 | fixed by the record: the Smoke section names the step's own line (it ran, not skipped) |
| D1 | design-match | MINOR | heading 20 px and sub-line 14 px; the boards 18 / 13 | fixed (`text-v2-title`, `text-caption`; screens) |
| D2 | design-match | MINOR | "Sign in to vote" 14 px; the board 15 | fixed (`text-v2-body`; screens) |
| D3 | design-match | MINOR | the chosen radio a ring; the board a solid indigo disc with a white dot | fixed (screens) |
| D4 | design-match | MINOR | the tick centred on a two-line Amharic "You voted for" | fixed (`items-start`, a one-line box; screens) |
| D5 | design-match | MINOR | no screenshots of the busy row or the inline error | follow-up (both states are covered by unit tests) |
| D6 | design-match | MINOR | "Sign in to vote" filled indigo vs FRONTEND §1 | fixed in the plan: D13 (the board wins) |
| Q1 | quality-reviewer | MINOR | "a failed read draws no section" asserted while the read was still retrying | fixed (no retry in the test, waits for the error state; red with an error card) |
| Q2 | quality-reviewer | MINOR | end-day.test's in-file `TZ` doesn't reach Intl on this Mac | comment corrected; the runner setting is a follow-up |
| Q3 | quality-reviewer | MINOR | the 201's poll write didn't cancel a read in flight, nor check it was the same poll | fixed (poll-writes.ts; two tests, each red without its half) |
| Q4 | quality-reviewer | MINOR | `onSuccess` didn't wait for the cache writes (rows unlocked a microtask early) | fixed (returned, so TanStack awaits it); no test can see one awaited cancel (a microtask) |
| Q5 | quality-reviewer | MINOR | a 100 ms sleep proved the second tap sent nothing | fixed (the mutation cache holds one mutation right after the second tap; red without the guard) |
| Q6 | quality-reviewer | MINOR | the section test didn't prove the poll write | fixed (asserts `totalVotes` 2,319 in the cache; red without the write) |
| Q7 | quality-reviewer | MINOR | no test for 403 FORBIDDEN, the short 429's resend, or the hand-over guard | fixed for FORBIDDEN and the 429 (each red when broken); the hand-over guard is a follow-up |
| Q8 | quality-reviewer | MINOR | the poll answer typed by hand twice; the code sets untyped | fixed (`CurrentPollAnswer` from the contract, type only; sets built as `Set<ErrorCode>`) |
| Q9 | quality-reviewer | MINOR | Try again's `aria-disabled` was dead code | fixed (removed) |

Notes: the Amharic weekday comes from Intl ("እሑድ"; the handoff's sample spells it "እሁድ"). Before the first tick the end
day uses the poll's end as now, so a poll ending over a week out could show its weekday for one tick (the shared ticker
starts at once). No fix here was re-reviewed, nor the two fixes made after the review: `c6f73583` (the smoke's vote
step reads the body only when Chromium shows it) and `f97df07a` (the live build's e2e answers the poll read).

## Tests proven
| test | what was broken |
|---|---|
| `poll-writes.test.ts` "the poll over the current poll, the choice into Me; Me keeps its age" | the writer left `/me` as it was (proven in `queries/polls.test.ts`, then again after the move) |
| `poll-writes.test.ts` "writes {poll: null} while the cache shows that poll, and leaves another poll alone" | `closePollInCache` wrote null over any poll (proven before and after the move) |
| `queries/me.test.ts` "writes the saved preferences…; nothing else" (guards `writeIntoMe`) | `/me`'s `updatedAt` not kept |
| `queries/polls.test.ts` "reads GET /polls/current without a token…" | the read without `asSpectator` (sent the token) |
| `vote-section.test.tsx` "{poll: null} draws no section" (+ 410/404) | a null poll drew the card |
| `vote-section.test.tsx` guest "…percents…" | the guest's rows without percents |
| `vote-section.test.tsx` "a vote locks every row until the 201…" | (a) the 201 re-read the poll and `/me` instead of writing them; (b) no guard on a second tap (it was sent after the first's answer: the test had held it at the gate, so it was strengthened to unhold before the release, then failed); (c) rows without `aria-disabled` |
| `vote-section.test.tsx` "one key per tap…", "a new tap on the same prize…", the 422/429/503 rows | (a) a new key on every tap; (b) 422/429/503/network ending the action (key dropped) |
| `vote-section.test.tsx` "409 ALREADY_VOTED…" | `/me` never read on 409 |
| `vote-section.test.tsx` "410 POLL_CLOSED…", "404 NOT_FOUND…" | (a) no `{poll: null}` write; (b) no closed set (first stayed green: it asserted before TanStack's batched render; strengthened with a settle and a cache check, then failed) |
| `vote-section.test.tsx` "a choice for another poll isn't shown" | `choice ?` instead of `choice?.pollId === poll.id` (first stayed green for the same reason; strengthened, then failed) |
| `vote-section.test.tsx` "401: the sign-in sheet…" | no `openSignIn` on 401 |
| `end-day.test.tsx` "the long weekday within the next 6 Addis days…" | (a) `< 8` days; (b) the Addis zone dropped from the day count: red only with `TZ=America/Los_Angeles` set at process start (this Mac is on Addis time, and the file's runtime `process.env.TZ` doesn't reach Intl; day-word.test.tsx has the same blind spot) |

Not provable: `vote-section.test.tsx` "403 CONSENT_REQUIRED…" guards the app-wide A1 path and the count; our
`CONSENT_REQUIRED` entry in `ANSWERED_ELSEWHERE` is defensive (SessionGate replaces the page with A1 and mounts the
section again, so neither its inline error nor its key can be seen).

## What changed
- Contract 0.13.44 synced in its own commit, with a `polls` mock area that plays the server's vote rules.
- Both Homes show "You pick the next prize" from a token-less, 30 s read: a guest sees the percents and "Sign in to vote";
  a signed-in player votes with one key per tap, locked until the server answers, and the 201 is written into the
  caches; 401, 403, 409, 410/404 and the rest each have their place.
- The vote is a lazy chunk that leaves every route's first load as it was (`/drop` 289.56 vs main's 289.68).
- AC4's budgets: one more read on a cold Home (signed in and out); the smoke votes on drop-backend.

## Deviations from the design
- A guest's rows show no chosen row (the guest board copies the signed-in choice look; plan D2: a guest hasn't voted).
- Signed in, before the vote: no bars or percents (FRONTEND §4 item 8 reads "after voting … bars show %"; D1).
- `Poll.title` isn't drawn (no place on either board; D3).
- "voting ends {day}": the long weekday within 6 Addis days, else the date (D5; the board's "Sunday" is one example).

## Contract requests
None: everything the vote needs is in 0.13.44.

## Smoke
Relevant (a contract sync and new API calls). Run on 6 Dec 2026 against the local drop-backend (0.13.44) on poll
`01a24ace-a006-748b-abda-b3325a85efb1`, with `DROP_PORT_BASE=4173` (4181, handed over by the PM), after main (F85)
was merged into the branch:
`pnpm smoke --grep "F33/F79: a new phone account signs up|F33: the same number logs in again|F81: the vote"`.

- Run 1: the grep left out the log-in-again step that sets the run's token, so the vote step stopped on its first
  line ("the sign-up step didn't run"). No vote was sent.
- Run 2: the app's tap sent the vote with a v4 key, and drop-backend answered 201. Playwright's `postDataJSON()` was
  null: Chromium doesn't always show a fetch's body, which the join's steps already allow for. Fixed in `c6f73583`:
  the body is checked when Chromium shows it, and the 201's `choice` proves the option sent. That account's vote
  stands.
- Run 3: 3/3 passed with a fresh account. The F81 step ran (not skipped) and logged: `F81 vote: Game zone kit in poll
  01a24ace-a006-748b-abda-b3325a85efb1 (2 votes now); the replay the stored 201, another key 409`.
  - The app's read went without a token, and its `Cache-Control` carried `s-maxage=30`.
  - Home showed "Tap a prize to vote"; after the tap, "You voted for Game zone kit" with no buttons left.
  - The replay with the key returned the stored 201; another key returned 409 `ALREADY_VOTED`.
  - `/me`'s `openPollChoice` is the 201's choice.

## Follow-ups
- Owner (through the PM): `voted`'s "results update live" has no socket behind it (results move with Home's 30 s read);
  `voteSub`'s "Most votes drops next month" promises the next drop while a poll may run 90 days. Both ship as the
  handoff wrote them.
- `day-word.test.tsx` and `end-day.test.tsx` set `process.env.TZ` inside the file, which doesn't reach Intl on a Mac set
  to Addis time: the zone cases prove nothing there unless `TZ` is set when vitest starts (a test-runner setting).
- C2: the mock's `pollId` UUID check before the consent (needs the path in the `before` hook).
- D5: screenshots of the busy row and the inline error.
- Q7: a test of the hand-over guard (an answer after a hand-over writes nothing, opens no sheet).
- Turbopack regroups every route's first-load chunks when a Home lazy chunk imports `card-parts` or the kit's / V1's
  icon modules (+0.4–0.6 kB each, measured in F81): worth a note in the route-gate lessons for the next Home part.
