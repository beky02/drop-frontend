# F81 report: V3 Home part 5, the vote

## Review brief
- **The sync (its own commit `128b8be0`):** contract 0.13.42 → 0.13.44; a 14th mock area `polls` (currentPoll, pollVote:
  9 codes + NETWORK + LOST; the vote counts, recomputes percents by the largest remainder, 409/410/404/422 as the
  contract orders them, the body and consent before the key); `GET /me` derives `openPollChoice`; `contract.test.ts` 43
  operations / 240 coded / 17 LOST. `packages/api/src/mocks/**`, `problem.ts`, `queries/{polls,keys,index}.ts`.
- **API layer (`badd28f6`):** `currentPollQuery` (token-less, 30 s, public key), `postPollVote`, `writePollVote` (201 into
  the poll and `/me`, `/me` keeps its age and marks), `closePollInCache` (410). `packages/api/src/queries/polls.ts`.
- **Feature (`f3ba4b30` + fixes):** `apps/miniapp/src/features/home/vote/` (lazy chunk; hooks; end day; icon); one mount
  line in `guest-home.tsx` and `signed-in-home.tsx`; seven `home` keys (en + am) from the handoff's strings.
- **Tests outside `owns`:** `e2e/api-calls.spec.ts` (AC4 budgets), `e2e/live-backend.smoke.ts` (AC5 vote step).
- **Risk:** the key rule (D8), the 410 hide (D6: a per-QueryClient set plus `{poll: null}`), the no-re-read write, the
  bundle (a lazy chunk).
- **Decisions:** the owner's sync yes and literal copy (the PM's message); readings D1–D12 in plan.md, none needing the
  owner; asks listed below.
- **Not done:** admin polls, a socket for results, analytics, a poll title line.

## Automated gate
(filled at the gate)

## Acceptance criteria
(filled at the gate)

## Tests proven
| test | what was broken |
|---|---|
| `queries/polls.test.ts` "the poll over the current poll, the choice into Me; Me keeps its age" | the writer left `/me` as it was |
| `queries/polls.test.ts` "writes {poll: null} while the cache shows that poll, and leaves another poll alone" | `closePollInCache` wrote null over any poll |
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
