# F57b plan: API calls, the owner's brave pass

auto-approved (chain + lane mode, lane B; the PM, 3 Dec 2026: "Start it in this lane after F57 merges… `/task F57b
auto`"). Branch `task/F57b-brave-pass` from local main 0efc521 (F57 merged). Scoped by the spec, F57's stance table and
"Decided", `api-policy.md`, the audit's second pass and contract request 024 (no project-lead scope: in lane mode the
PM keeps the board).

## Understanding
F57 gave every read a lifetime and let the socket's `you` stand in for re-reads. The owner then asked for a braver
pass: fewer calls before convenience. This task lengthens the lifetimes to the stance's table, makes a return to the
app under 30 s read nothing, lets a preferences `PATCH`'s answer stand in for re-reading `/me`, seeds `/drops/{id}`
from a by-code answer so a page opened by a code costs one call, and reads `/config` only when needed. The call
budget pins each target on the mock journeys.

## Doc conflicts and decisions
- **D1 Split: the join in ≤ 2 calls moves to F57c** (spec scope 5, and scope 3's join half). You're in and the waiting
  room show money only from an answer read since the page opened (You're in's D2, the waiting room's money M1). Making
  them take the join's answer (`balanceAfterSantim`) and the socket's `you` instead changes those rules on two money
  screens, needs a wait for the `you` before REST, and needs its own money review. F57c's spec is written here
  (`docs/tasks/F57c/spec.md`) for the PM to place. The PM allowed a split at the plan.
- **D2 Lifetimes** (the stance table): `/me` 5 min (screens); `/wallet` 5 min (outside drops: the room and the
  waiting room are the socket's, F57); `/winners` 10 min; the drop lists 60 s; `/drops/{id}` 10 min (its live fields
  come from the socket where a screen follows the drop, and Detail re-reads it when the socket disagrees); `/me/drops`
  2 min; the ledger 5 min; the inbox 2 min, and marked stale (with the wallet, review M1) when the bell's unread count
  changes. Not in the table, kept: `/drops/{id}/me` 10 s (the socket owns it inside drops), result 30 s with its poll,
  by-code ∞. The claim: D10.
- **D3 The bell** keeps its 60 s interval (the contract's, until request 024 is synced) and reads on a return past
  its 10 s, now only on a return after 30 s away (D4).
- **D4 The return rule:** the app's focus listener (TanStack's `focusManager`) reports a return only after the page
  was hidden 30 s or more (`RETURN_AFTER_MS`). Hidden, intervals pause as before (TanStack reads the page's
  visibility); a shorter absence refetches nothing. The live client's own visibility rules (the socket closes after
  30 s hidden) are unchanged.
- **D5 `/config`** (the owner's "Decided"): no interval; read at app start; then only when a screen needs it and the
  copy is older than 5 min (`CONFIG_STALE_MS` 5 min); never on a return by itself (`refetchOnWindowFocus: false`);
  and marked stale when the server says the app's view is out of date: any answer `FLAG_OFF`, or `CONSENT_REQUIRED`
  (a new consent version). This lengthens past the contract's `max-age=60`: the owner's decision; a flag switched
  shows within 5 min, and a write a flag turns off is refused by the server (`FLAG_OFF`), which re-reads it.
- **D6 A preferences `PATCH`'s answer stands in for `/me`** (the owner's "use those numbers"; the answer is the saved
  `Preferences`, `Me.preferences`' own schema): Me's switches, the language, the Home checklist's "Don't show" and the
  SMS reminders write `/me`'s `preferences` from the 200 (a cancel of any `/me` read in flight first, so an older
  answer can't land over it). A refusal or an unknown outcome reads `/me` as before. Limits (`PATCH /me/limits`) are
  hidden in phase 1: unchanged (a follow-up).
- **D7 By-code seeds the drop** (scope 4): the contract answers `GET /drops/by-code/{code}` "as `GET /drops/{dropId}`
  (the token is optional)", so the lookup sends the session's token once the session has settled (key
  `["drop-code", code, signedIn]`) and its answer, with `isRegistered` for a session, seeds `/drops/{id}`'s cache for
  that session before any screen reads it. One call for a page opened by a code. This runs against request 024's
  direction (token-less shared reads with "joined" from `/me/drops`): when B31 is synced, the lookup goes token-less
  again with the drop reads (a follow-up named here).
- **D8 Home's cards on a short hide** (outside `owns`: `features/drops/live-slots.tsx`): the cards stop following
  their drops only after 30 s hidden, as the live client closes its socket, so a quick glance away doesn't cost a
  ticket on return. Live code: live-clock reviews it.
- **D10 No claim poll** (the owner, 3 Dec 2026: "On open only"; spec scope 6, after the plan): `GET /awards/{id}` is
  read when a claim page opens past its 2-minute lifetime, and on a return after 30 s away past it; no interval. The
  timeline shows the team's change the next time the page opens, which settles 06-acceptance §5 ("Prize status
  timeline updates when the team changes the status"). F36's test changes to that ("H6 polls nothing…"), and Q4's
  reads its statuses on returns. `claim-route.tsx` and `claim-view.ts` (`claimPollMs` removed) are outside `owns`.
- **D11 Tests that opened a page by its code and then failed or held the drop's own read** now fail or hold its one
  read, by-code (`dropByCode:*`): the drop's read no longer goes out first (D7). The room's F12a L2 test waits for the
  lobby ladder (the drop came joined with its code); its F41 L1 test refuses a re-read; the waiting room's L2 race holds
  by-code (the status now comes with the id). My drops' focus test jumps the clock (2 min of timers would pass a live
  row's deadline, which reads the tab by its own rule).
- **D9 Keep (F57's):** the waiting room and the room never re-read on a return; the read-here rules; the bid's `you`
  wait; one refresh per event.
- No contract change, no new copy, nothing a user sees.

## Refresh policy changes (F57's table, the rows that move)
| read | F57 | F57b | trigger kept |
|---|---|---|---|
| `GET /config` | 60 s, on return | 5 min, never on return | a `FLAG_OFF` or `CONSENT_REQUIRED` answer marks it |
| `GET /me` (screens) | 60 s | 5 min | own writes (a `PATCH` writes its answer) |
| `GET /me` (bell) | return past 10 s, 60 s poll | return after 30 s away and past 10 s, 60 s poll | contract |
| `GET /wallet` | 10 s | 5 min | money writes, the live store |
| `GET /wallet/ledger` | 30 s | 5 min | under the wallet's key |
| `GET /drops?status=` | 30 s | 60 s | a join, a card's end |
| `GET /drops/{id}` | 30 s | 10 min | a join, the socket disagreeing; seeded by by-code |
| `GET /drops/by-code/{code}` | token-less | the session's token once settled | ∞ |
| `GET /me/drops` | 30 s | 2 min | join, bid, end |
| `GET /me/notifications` | 10 s | 2 min | read marks; the bell's count changing |
| `GET /winners` (both) | 60 s | 10 min | — |
| any read, on a return | past its lifetime | only after 30 s away, then past its lifetime | — |

## Design
- `packages/api/src/queries/*`: the lifetimes; `configQuery` `refetchOnWindowFocus: false`; `dropByCodeQuery(api,
  code, signedIn, seed?)` (the token when signed in; `seed` gets the answer before it is cached).
- `apps/miniapp/src/lib/query-client.ts`: `returnRule()` (the focus listener, D4), installed by
  `createAppQueryClient`; the cache's `onError` marks `/config` stale on `FLAG_OFF` and `CONSENT_REQUIRED`.
- `apps/miniapp/src/lib/use-drop-id.ts`: the lookup waits for the settled session, sends its token, seeds the drop.
- `features/me/use-save-preference.ts`, `features/locale/use-change-locale.ts`, `features/home/home-data.ts`'s
  `useHideChecklist`, `features/join/use-sms-reminders.ts`: the `PATCH` answer into `/me`'s `preferences` (one shared
  helper in `packages/api/src/queries/me.ts`: `withSavedPreferences`).
- `shell/use-shell-data.ts`: the inbox marked stale when the bell's unread count changes.
- `features/drops/live-slots.tsx`: the 30 s hide grace (D8).
- `e2e/api-calls.spec.ts`: new journeys and the stance's targets.

## Call budget: the stance's targets (AC 1)
| target | journey |
|---|---|
| a page within its lifetimes: 0 | (b) the tabs: 0 but G3's own winners key and a card's ticket |
| a return within 30 s: 0 | (e) hidden 20 s: the room 0; Home 1 (the live client's ticket, a follow-up: review S1) |
| a return after 30 s: only past-lifetime reads | (e') hidden 40 s on Home: the bell's `/me` only |
| between events in the rooms: 0 | (d), (e), (f) as F57 |
| a bid: 1 | (d): 3 bids, 3 calls |
| a settings switch: 1 | (g) new: Me's switch: the `PATCH` only |
| a page opened by a code: 1 | (h) new: Detail by its code, signed in: by-code only (after the cold start's own reads) |
| a join ≤ 2 | F57c (D1) |
| a claim page: no poll | (i) new: H4 open 35 s: 0 reads |

## Screens and states
None (nothing a user sees changes).

## Files
- `packages/api/src/queries/{config,me,wallet,drops,winners,notifications}.ts`, `queries.test.ts`.
- `apps/miniapp/src/lib/query-client.ts` (+ test), `lib/use-drop-id.ts` (+ test), `shell/use-shell-data.ts`; the drop
  pages pass their `session` to `useDropId` (`wait-screen`, `result-screen`, `joined-screen`, `bid-log-screen`,
  `room-screen`, and outside the screen glob `drop-detail.tsx`, `claim-route.tsx`); `result-screen`'s wallet read
  counts only answers on its page (review M3).
- `features/me/use-save-preference.ts`, `features/locale/use-change-locale.ts`, `features/home/home-data.ts`
  (outside `owns`: not `use-*.ts`; its `useHideChecklist` write, one line), `features/join/use-sms-reminders.ts`.
- Outside `owns`: `features/drops/live-slots.tsx` (D8), `features/home/home-data.ts` (above),
  `features/claim/claim-route.tsx` and `claim-view.ts` (D10), and the `session` passed to `useDropId` in
  `features/drop/drop-detail.tsx` and `features/claim/claim-route.tsx` (D7); tests that pin the old lifetimes, the
  token-less lookup or the claim poll, updated with the reason (D11).
- `e2e/api-calls.spec.ts`; `docs/tasks/F57b/**`; `docs/tasks/F57c/spec.md` (new, D1).

## Acceptance criteria → tests
| AC | proof |
|---|---|
| 1 | `e2e/api-calls.spec.ts`: the targets above (the join's: F57c) |
| 2 (claim) | `claim.test.tsx` "H6 polls nothing; the timeline shows the team's change the next time the page opens" |
| 2 | `lib/query-lifetimes.test.tsx` "a return after less than 30 s away reads nothing…", "a return after 40 s reads only what is past its lifetime…"; `lib/query-client.test.ts` "the return rule (F57b)…", "a retry paused while hidden resumes on any return…"; `me.test.tsx` "a switch costs the PATCH alone…"; `use-drop-id.test.ts` "signed in, a ?code= costs one call…"; the join's ≤ 2: F57c. Each red first (report) |
| 3 | money and live tests green; the `PATCH` answer is the server's; money-reviewer, live-clock-reviewer |
| 4 | `pnpm verify`, the smoke; the panel: quality, spec, money, live-clock, contract-keeper |

## Risks
- **Money:** 5-minute wallet and `/me`: every money write invalidates or writes the server's answer (F57's D6 audit);
  the room and waiting room show the `you`. A write a lifetime would hide is the risk: the panel's D6 re-check.
- **Live:** the return rule leaves the socket's own resync alone; the cards' 30 s grace mirrors the client's.
- **`/config`:** 5 min against the contract's 60 s (the owner's). A refused write re-reads it.
- **By-code with a token:** the lookup waits for the session; its key holds `signedIn` (a hand-over drops it).

## Out of scope
The join in ≤ 2 calls (F57c); the bell's poll (request 024); token-less public reads
(B31); limits' `PATCH` answer.

## Sub-tasks
F57c (D1): `docs/tasks/F57c/spec.md`.
