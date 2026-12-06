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
- **Tests outside `owns`:** `e2e/api-calls.spec.ts` (AC4 budgets), `e2e/live-backend.smoke.ts` (AC5 vote step).
- **Risk:** the key rule (D8), the 410 hide (D6: a per-QueryClient set plus `{poll: null}`), the no-re-read write, the
  bundle (a lazy chunk).
- **Decisions:** the owner's sync yes and literal copy (the PM's message); readings D1–D12 in plan.md, none needing the
  owner; asks listed below.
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
| final `pnpm verify` | (below) | `pnpm verify` |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 the sync stands alone, `pnpm check` green | met | `128b8be0` touches only contracts, generated types and the mocks/area wiring; `pnpm check` green on it |
| 2 unit tests, red first | met | `vote-section.test.tsx` (19), `poll-writes.test.ts` (4), `end-day.test.tsx` (2), `queries/polls.test.ts`, mocks `polls/handlers.test.ts` (9); "Tests proven" below |
| 3 screens en + am, `checkScreen()` | met | `e2e/screenshots/home-vote-{guest,before,after,none}-{en,am}.png`, `e2e/home-vote.spec.ts` 9/9 |
| 4 Home's request count ≤ main + 1 | met | `API-CALLS a-cold-home` 10 (main 9), `a-cold-home-signed-out` 5 (main 4): the poll read |
| 5 `pnpm verify` green; the smoke votes on drop-backend | (below) | |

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
