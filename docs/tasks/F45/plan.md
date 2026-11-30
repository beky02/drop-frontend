# F45 plan: the inbox's CLAIM_UPDATE and DEMO_CREDIT rows on the real server

auto-approved (chain + lane mode, lane B; the PM, 30 Nov 2026: "Start F45 now. Run `/task F45 auto`"). Branch
`task/F45-inbox-rows` from local main b05f8eb. Lane A runs F46 (the 0.13.27 + 0.13.28 sync) beside it.

## Understanding
drop-backend 0.13.27 (B22f) writes two inbox rows the mini-app has only drawn from mocks: DEMO_CREDIT
`{amountSantim}` at sign-up (and per admin credit), with no drop, and CLAIM_UPDATE `{status}` on each change of a
claim's status, the user's own included. Both are in the inbox once their request has answered. The renderer already
draws both from `type` and `params`, and the client gate checks only outgoing requests, so no sync or generated type is
needed. This task proves both rows on drop-backend through the real-backend smoke, and fixes the renderer only if the
real rows surprise it.

## Doc conflicts and decisions
- **D1 No sync, no mock change.** F46 owns `contracts/`, `schema.d.ts`, `ws-types.ts` and `packages/api/src/mocks/**`
  (its `owns`, the PM). The mock's fixture rows already have the server's shape (CLAIM_UPDATE `{status}`, DEMO_CREDIT
  `{amountSantim}` with null drop fields). The mock's handlers don't write either row on sign-up or claim: a behaviour
  difference, a follow-up after F46. The spec's `owns` drops `packages/api/src/mocks/areas/notifications/**`.
- **D2 The smoke on drop-backend's DEV_TLS=1 stack (the PM: "if the smoke's room-adjacent steps trip on that, say
  so").**
  - **The problem:** the smoke runs in serial mode, so one failed step skips every later one. F29b (the waiting room)
    waits for the live client's console line "refused a ticket", which only a non-`wss:` ticket logs. With `wss://`
    tickets it would time out, and every step after it would be skipped, the win where CLAIM_UPDATE is proven
    included.
  - **The fix:** F29b waits instead for the app's second `POST /live/ticket`. A second ticket means the first couldn't
    be used, whether refused (`ws:`) or failing its certificate (`wss:` with the dev CA untrusted). Then it checks the
    placeholders as before. No CA is trusted and no `ignoreHTTPSErrors` is set: that's F44.
  - **Stale comments:** the "ws: tickets" comments in F12e's live join get one honest line each; F44 rewrites them.
  - **Reviewers:** the spec's `touches_live` flips to true, so live-clock-reviewer joins.
- **D3 F32b on a 429** (BACKLOG: the seed winner's daily code cap, shared across runs and lanes): the step skips with
  the reason instead of failing, as F12e's cancel step skips on an admin 401, so the win after it still runs.
- **D4 "The bell up by one" (spec fix):** `GET /me`'s `unreadNotifications` before and after the claim. After it, Home
  is loaded afresh and its bell's name says the server's count ("Notifications, N new"). Other rows may land around
  the claim, from the worker's result notices, so the rise is matched against the new unread rows. In the app, without
  a reload, the bell rises on its 60 s poll or on coming back (B22f promises only "refetching shows it"). An instant
  rise would be outside `owns`: a follow-up.
- **D5 The DEMO_CREDIT row's link** (spec fix): `/me/transactions/?group=TOPUP` (the contract puts TEST_CREDIT in
  TOPUP). With `flags.topup` off (phase 1) H2 drops the group and shows the whole history, Demo money included. The
  smoke checks that it opens H2 with the entry, never a drop.
- **D6 Red first (AC 1):**
  - **DEMO_CREDIT:** the sign-up step run alone with a wrong expected amount: red. Then the full run: green.
  - **CLAIM_UPDATE:** within one run, no CLAIM_UPDATE row for the drop before the claim and exactly one after it (the
    replay with the same key adds none). That saves a second 15-minute run (the lead's suggestion).
  - **A wrong status** would fail the same assertion. It isn't run separately, because a wrong status at the end means
    another full run.
- **D7 A fresh account's bell says 1** (the server writes DEMO_CREDIT unread; the mock's fixture row is read): the
  server's state, accepted, no client change. Told to the PM.
- **Asked of the PM (not blocking):** D2's F29b change (the PM asked to be told); D7.

## Design
No app code expected. The smoke (`e2e/live-backend.smoke.ts`):
- **F33 sign-up, after the ledger:**
  - `GET /me/notifications` holds exactly one DEMO_CREDIT row: `params.amountSantim` equals the ledger's TEST_CREDIT
    amount (100,000), `dropId`, `dropCode` and `productName` are null, and it is unread.
  - Home's bell says "Notifications, 1 new".
  - On H3 the row reads "ETB 1,000 added to your balance" (the `demo` line, the server's amount through `formatEtb`),
    "Demo money", Unread. Its link opens H2 with the Demo money entry.
- **F12e win, around the claim:**
  - Before the app's claim: no CLAIM_UPDATE row for the drop, and the unread count.
  - After the claim and its replay: exactly one CLAIM_UPDATE row for the drop, `params.status` DETAILS_CONFIRMED (the
    claim's 200), the drop's code and product, unread. The unread count is up by the new unread rows, and the
    CLAIM_UPDATE is one of them.
  - Home afresh: the bell says the server's count.
  - H3: the row's DETAILS_CONFIRMED line with the product, Unread. Its link opens H6 (`/claim/status`), which reads
    `GET /awards/{dropId}` (200).
- **F29b:** D2. **F32b:** D3.

ETB amounts: only DEMO_CREDIT's, from the server's `params.amountSantim` (the app's `formatEtb`). i18n: none added
(`notifications.demo`, `demoSub`, `claim.*`, `unread`, `common.bell` exist).

## Screens and states
| frame | route or sheet | state | how a test reaches it | screenshot |
|---|---|---|---|---|
| V2Notifications | `/me/notifications` | a fresh account's DEMO_CREDIT row, unread | the smoke's sign-up on drop-backend | — (the smoke takes none; the mock e2e has the row) |
| V2Notifications | `/me/notifications` | a winner's CLAIM_UPDATE row after the claim, unread | the smoke's win and claim | — |

## Files
- `e2e/live-backend.smoke.ts`: the two rows (F33 sign-up, F12e win). F29b's protocol-neutral wait (D2). F32b's skip on
  a 429 (D3).
- `docs/tasks/F45/{spec,plan,report}.md`: `owns` without the mocks (D1), `touches_live` (D2); the plan and report.
- `apps/miniapp/src/features/notifications/**`: only if a real row surprises the renderer (none expected).

## Acceptance criteria → tests
| AC | proof |
|---|---|
| 1 | The smoke on drop-backend. "F33: a new phone account signs up…" proves the DEMO_CREDIT row: red alone with a wrong amount, then green. "F12e: the live drop closes… the account won…" proves the CLAIM_UPDATE row: absent before the claim, exactly one after it, in one run. |
| 2 | the final `pnpm verify`; the panel (contract-keeper, money, quality, spec, live-clock for D2) |

## Risks
- **Money:** DEMO_CREDIT's amount is checked against the ledger's TEST_CREDIT entry and shown through `formatEtb`,
  never a literal alone.
- **Live:** F29b's wait asserts the same thing (no clock without a socket) on either kind of ticket; no CA trusted.
- **Privacy:** the rows carry no number; the smoke logs the masked number only.
- **The run:** about 15 minutes after `make seed-drop`. The win needs the account to lead and the drop to close.
  OTP caps: fresh numbers, plus D3. The build overwrites `out/`, so the smoke never runs during this worktree's mock e2e
  or verify. `DROP_PORT_BASE=4173` so drop-backend's CORS allows it.

## Out of scope
The sync and the mock's handlers (F46). The room over wss and trusting the dev CA (F44). The inbox's 60 s refetch and
an instant bell after a claim. Copy changes. `apps/admin`.

## Sub-tasks
None.
