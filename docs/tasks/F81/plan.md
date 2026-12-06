# F81 plan: V3 Home part 5, the vote ("You pick the next prize")

**auto-approved** (chain mode, lane A; the PM's message carries the owner's answers: the 0.13.43 + 0.13.44 sync, and
the copy from the handoff's `strings/*.json`).

## Understanding
Sync the contract to 0.13.44 as its own commit (done: `128b8be0`), then add the vote section to both Homes. Everyone
reads the current poll with Home's lists, without a token (`GET /polls/current`, 30 s lifetime); `{poll: null}` draws no
section. A guest sees the prizes with their percent bars, "Sign in to vote" (the sign-in sheet over Home) and the foot
"N votes so far · voting ends {day}". A signed-in player taps a prize to vote: one `POST /polls/{pollId}/votes` per tap
with its own Idempotency-Key (reused by Try again), the row locked with a spinner until the server answers; the 201's
`poll` and `choice` are written into the caches (no re-read), and the section shows the choice (2 px indigo border),
the percents and "You voted for {label} · results update live". The choice shows only when `Me.openPollChoice.pollId`
is the shown poll's id. Errors follow the contract (401 sign-in, 403 the rules screen, 409 the choice, 410 hide now,
the rest the usual inline error with the key kept).

## Doc conflicts and decisions
Nothing needs the owner. Readings and assumptions:
- **D1. Signed in, before the vote: no bars and no percents.** FRONTEND §4.8 and the spec: "After voting: … the bars
  show percents"; the foot before is `voteNow` ("Tap a prize to vote · N votes so far"). The guest sees them (§2.9
  "options as rows with %", and its board).
- **D2. A guest's rows show no choice.** The guest board draws the first row with the chosen look (indigo border,
  filled radio, mint bar), copied from the signed-in board. A guest hasn't voted (the server is always right), so every
  row is unselected with a grey bar. Same for a signed-in player before the vote.
- **D3. `Poll.title` isn't drawn.** Neither board has a place for it: the section's heading is `voteT`. (One language,
  like a product name; it can come later as a sub-line if the owner wants.)
- **D4. Copy, literally from `strings/*.json`** with the numbers as placeholders: `voteT`, `voteSub`, `voteBtn` ("Sign in
  to vote"), `voteFoot` ("{count} votes so far · voting ends {day}"), `voteNow` ("Tap a prize to vote · {count} votes so
  far"), `voted` ("You voted for {label} · results update live"). English counts take ICU plural ("1 vote", the
  string's own word in the singular); Amharic doesn't inflect. `votePct` "{percent, number}%" formats the percent. No
  other new copy: the errors reuse `common`'s `errorTitle` and `tryAgain` (as Get started's hide does).
- **D5. "voting ends {day}"**: the long weekday ("Sunday", Amharic from Intl) when the end is within the next 6 Addis days
  (today included: it ends that day), else the date ("Dec 13", `useFormatDate` "day"). In Addis time, on the server
  minute (`useServerMinute`).
- **D6. 410 hides that poll for the rest of the session:** its id goes into a set held per QueryClient (a `WeakMap`,
  so each test and each app open has its own), which the read's `select` filters out, and `{poll: null}` is written over
  the cached current poll while it shows that poll, so the section goes at once and nothing is read for 30 s. A shared
  copy that still shows the closed poll (up to 30 s) is filtered (the lead's risk: a cache write alone can be
  overwritten). The next poll comes with the next read of Home's lists. Nothing else read.
- **D7. 409: `/me` is read once only when our `openPollChoice` is null or for another poll** (invalidate `queryKeys.me`,
  refetching its active observer); otherwise the choice is already there.
- **D8. One key per tap, kept per option until a definite answer.** A tap makes a key for that option; Try again, or a
  new tap on the same option after an unknown outcome (network, 503, 429, 422), sends the same key; a tap on another
  option drops it and makes a new one. 2xx and 401/403/404/409/410 end the action (the key is dropped). 422 keeps the key
  (the spec's list), as the server never stores an error. One automatic resend after a short 429 or the busy 503
  (`resendAfterWait`, as the preferences PATCH).
- **D9. 401: the sign-in sheet over this page** (`openSignIn("general", null)`, F79's opener: its own history entry,
  Back closes it; Home after). The session's own 401 path (one refresh, F63) runs first, inside the API client. 403
  `CONSENT_REQUIRED`: the app's QueryClient already sends the user to A1 (as for `/me/preferences`); the section shows
  nothing more. 404 (a poll players never saw): treated like 410 (hide it).
- **D10. The signed-in section waits for `/me`** (the shell has read it at boot), so a player who voted never sees "Tap
  a prize" first; a failed `/me` shows the pre-vote state (a vote then answers 409 → D7).
- **D11. Lazy chunk** (`vote/vote-lazy.tsx`): the section sits below the first screen at 360 × 800, so the route's
  first load (the 290 kB gate) doesn't carry it. Measured at the gate (F77's lesson again): the chunk importing
  `card-parts` (for `useServerMinute`) or the kit's / V1's icon modules regrouped the chunks every route loads first
  (+0.4–0.6 kB each; `/drop` 290.16 over the gate). So the chunk restates the server minute (`end-day.ts`, the same
  `useNow` + `useHomeOffset` + core-ts `serverNowMs`) and draws its own three icons; and the vote's write and cache
  writers live in the chunk (`poll-writes.ts`), with `/me`'s write shared as `writeIntoMe` (`queries/me.ts`, also used
  by `writeSavedPreferences`). `@drop/api` keeps the poll's keys and its token-less read (`asSpectator` is the package's).
- **D12. The poll read is not a shared-moment read:** it runs on Home's mount past its 30 s lifetime and on the app's
  return rule, like the lists; no socket event, no read after a vote, a 409 (except D7) or a 410.

- **D13. "Sign in to vote" is filled indigo, as the guest board draws it** (FRONTEND §1 says indigo isn't a big background
  any more; the board wins for this one button: review D6).

Files outside `owns:` (for the other lane's check):
- `e2e/api-calls.spec.ts`: AC4's budgets: the cold Home (signed in 9 → 10, signed out 4 → 5) with `GET /polls/current:
  1`; the 40 s hidden return (+1: the poll's 30 s lifetime passed, as the app's return rule reads); the tabs' journey's
  due row past 30 s.
- `e2e/live-backend.smoke.ts`: AC5's vote step (the current poll on drop-backend, a vote through the app, the stored 201
  on a replay of its key, 409 on another key).
- `e2e/live-build.spec.ts` (added at the final verify): the live build's boot checks answer `GET /polls/current` with
  `{poll: null}`, as they answer `/drops`, `/winners` and `/config`; every route draws Home, so its read otherwise goes
  to localhost:8000 and fails the console check.
- `e2e/home.spec.ts`, `e2e/home-signed-in.spec.ts`, `e2e/home-hero.spec.ts`: the mock's default has an open poll, so
  every mock Home now draws the section; touched only if their checks trip on it (checkScreen checks, not pixel
  diffs). Lane B's queue (F82 Telegram) is in the sign-in sheet, not these files.

Asks for the owner (through the PM), not blocking: the spec gives the copy literally, so it ships as written.
- `voted`'s "results update live": the results have no socket (out of scope); they move with Home's 30 s read.
- `voteSub`'s "Most votes drops next month": a promise about the next drop; a poll may run up to 90 days.
- D1/D2's readings and D5's day format (the long weekday within 6 days, else the date; Amharic from Intl).

## Design
- **Contract → `packages/api/src/queries/polls.ts`:**
  - `queryKeys.currentPoll` = `["poll", "current", false]` (public: `spectatorRoots: ["poll"]`, kept across a
    hand-over); `POLL_STALE_MS = 30_000` (the server's shared 30 s);
  - `currentPollQuery(api)`: `GET /polls/current` with `asSpectator` (never a token), `{poll}`;
  - `queries/me.ts`: `writeIntoMe(queryClient, update)` (what `writeSavedPreferences` did, shared).
- **The vote's write, in the chunk (`features/home/vote/poll-writes.ts`, D11):**
  - `postPollVote(api, {key, pollId, optionId, middleware})`: the keyed POST, `unwrap`ped;
  - `writePollVote(queryClient, answer)`: `{poll: answer.poll}` over the current poll; `answer.choice` into `/me`'s
    `openPollChoice` through `writeIntoMe` (`/me` keeps its age and marks);
  - `closePollInCache(queryClient, pollId)`: `{poll: null}` over the current poll while it shows that poll (D6);
  - `POLL_VOTE_SCOPE`: one mutation scope.
- **MSW:** the `polls` area from the sync (sample poll; scenarios `currentPoll:INTERNAL|NETWORK`,
  `pollVote:<9 codes>|NETWORK|LOST`). No new fixture fields.
- **Feature `apps/miniapp/src/features/home/vote/`:**
  - `use-vote.ts`: `useCurrentPoll(deps)` (enabled once the session settles; `select` drops a closed poll, D6),
    `useVote(deps, poll)` (the mutation, D8 key rule, acting-as guard, 401 → `openSignIn`, 409 → D7, 410/404 → D6);
  - `end-day.ts`: `useEndDay()` (D5) and `useServerMinuteNow()` (D11);
  - `poll-writes.ts`: the write and the cache writers (D11);
  - `vote-section.tsx`: the card (icon tile, `voteT`, `voteSub`, the rows, the guest's button, the foot); rows are
    buttons while a signed-in player can vote (the tapped one `aria-busy` with a spinner, all `aria-disabled` while one
    runs), else a list (`aria-current` on your choice); the percent bar's width inline; the inline error (`role=alert`
    `errorTitle` + Try again) under the rows;
  - `vote-lazy.tsx`: `LazyVote` in `LazyPart` + `lazy()`;
  - `icons.tsx`: the ballot, the tick and the spinner, plain SVGs (D11).
- **Mounts:** `guest-home.tsx` after `WinnersStrip`, before `LazyGuestLower`; `signed-in-home.tsx` after `LazyKitsRow`,
  before `WinnersStrip`.
- **Error codes → states:** 401 → sign-in sheet; 403 CONSENT_REQUIRED → A1 (app-wide); 403 FORBIDDEN → inline error;
  404, 410 → section hidden; 409 → the choice (D7); 422, 429, 503, NETWORK, UNKNOWN → inline error, key kept.
- **Idempotency:** the key is made in the tap handler (`newIdempotencyKey()`), held in a ref with its option id, reused
  by Try again and a re-tap on the same option, dropped on a definite answer (D8). The MSW log proves it (tests).
- **Money:** none (no ETB on this section).
- **i18n (home namespace, en + am):** `voteT`, `voteSub`, `voteBtn`, `voteFoot`, `voteNow`, `voted`, `votePct`.

## Screens and states
| frame | route | state | how a test reaches it | screenshot |
|---|---|---|---|---|
| V3 Guest home (hero slides) §9 | `/` guest | the poll, percents, Sign in to vote | mock sample poll | `home-vote-guest-{en,am}` |
| V3 Home (Next up outbid) §8 | `/` signed in | before the vote: Tap a prize | mock sample poll, no vote | `home-vote-before-{en,am}` |
| V3 Home (Next up outbid) §8 | `/` signed in | after the vote: border, percents, You voted for | tap iPhone 17 (the mock's 201) | `home-vote-after-{en,am}` |
| — | `/` signed in | no poll: no section | `db.currentPollId = null` | `home-vote-none-{en,am}` |

## Files
- `contracts/**`, `packages/api/src/schema.d.ts`, `implemented.gen.ts`, `packages/live/src/ws-types.ts`: the sync
  (done).
- `packages/api/src/mocks/**`: the `polls` area, its `handlers.test.ts` and the composers (done in the sync); `POLL_IDS`
  re-exported from `mocks/fixtures.ts` and `mocks/index.ts` for the app's tests.
- `packages/api/src/queries/polls.ts` + `polls.test.ts`: the keys and the read; `queries/me.ts`: `writeIntoMe`;
  `queries.test.ts`: the shared tables' rows (token-less, public key, 30 s).
- `apps/miniapp/src/features/home/vote/{use-vote.ts,poll-writes.ts,end-day.ts,vote-section.tsx,vote-lazy.tsx,icons.tsx}`
  + tests (`vote-section.test.tsx`: the section and the hooks through it; `poll-writes.test.ts`; `end-day.test.tsx`).
- `apps/miniapp/src/features/home/guest-home.tsx`, `signed-in-home.tsx`: one mount line each (+ the import).
- `packages/i18n/src/messages/home/{en,am}.json`: the vote keys.
- `e2e/home-vote.spec.ts`: the four states in en and am with `checkScreen()`; the guest's Sign in to vote.
- `e2e/api-calls.spec.ts` (outside owns): AC4's budgets.
- `e2e/live-backend.smoke.ts` (outside owns): AC5's vote step.
- `e2e/live-build.spec.ts` (outside owns): the poll read answered `{poll: null}` in the live build's boot checks.
- `docs/tasks/F81/{spec,plan,report}.md`.

## Acceptance criteria → tests
| AC | test | proves |
|---|---|---|
| 1 | commit `128b8be0` alone; `pnpm check` green on it | the sync stands alone |
| 2 null | `vote-section.test.tsx` "{poll: null} draws no section" (+ "a failed read draws no section") | `{poll: null}` draws nothing |
| 2 guest | "the prizes with their percents, no choice, Sign in to vote to the sign-in sheet, the votes so far and the end day" | §2.9 |
| 2 lock + write | "a vote locks every row until the 201 (the tapped one busy), then writes poll and choice with no re-read" | aria-busy/aria-disabled until the answer; caches written; MSW log has one GET /polls/current and one GET /me |
| 2 key | "one key per tap: Try again sends the same key; another prize after an error is a new key", "a new tap on the same prize after no answer reuses its key; another prize makes a new one" | MSW log keys |
| 2 errors | "401: the sign-in sheet over this page…", "403 CONSENT_REQUIRED…", "409 ALREADY_VOTED…", "410 POLL_CLOSED…", "404 NOT_FOUND…", "422/429/503/no answer: the usual inline error, the key kept for Try again" | each code |
| 2 other poll | "a choice for another poll isn't shown: Tap a prize, the buttons" | `openPollChoice.pollId` ≠ poll id → pre-vote state |
| 2 day | `end-day.test.tsx` | D5 |
| 2 api | `queries/polls.test.ts` token-less read, lifetime, writers | the read never sends a token; writers keep `/me`'s age |
| 3 | `e2e/home-vote.spec.ts` × en/am | screenshots + `checkScreen()` |
| 4 | `e2e/api-calls.spec.ts` a-cold-home (10), a-cold-home-signed-out (5) | +1 each: the poll read |
| 5 | `pnpm verify`; smoke step "F81: the vote on drop-backend" | real backend 0.13.44 |

## Risks
- **Server is right:** no optimistic choice; the row locks until the answer; nothing shows "You voted" before the 201
  or Me's choice. Covered by the lock test.
- **Idempotency:** D8, tested against the MSW log.
- **Shared-moment reads (10k):** the poll is read only with Home on its 30 s lifetime; a 410/409/201 never re-reads the
  poll; 409 reads `/me` only without a choice. AC4 budgets.
- **Privacy:** the choice is the user's own (`/me`, the 201); nothing shows anyone else's vote. The poll cache is public
  (totals only), so it survives a hand-over; `/me`'s choice is user-scoped and goes with it.
- **Bundle:** a lazy chunk (D11); size-limit compared with main.
- **a11y:** buttons ≥ 48 px, `aria-busy` + spinner label while voting, `role=alert` error, `aria-current` on the choice;
  Amharic ≥ 13 px / 1.5.

## Out of scope
Admin polls; a socket for results; analytics (`vote_cast` waits for somewhere to send it, docs/v3/plan.md); a poll
title line (D3).

## Sub-tasks
None: one reviewable PR (the sync is its own commit).
