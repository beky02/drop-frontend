# F04e — plan

> **Auto-approved (chain mode, /pm), 25 Nov 2026.** The owner's gate answers were given up front: A8 keep as is,
> A9 keep conservative, A10 yes (request 020). Part A was split here: F04f (A4, A5, A11, A13, A14, F01b M4) and F04g
> (part B and A3) are written, as the lead's scope proposed.

## Understanding
The join keeps one Idempotency-Key per drop in this tab's sessionStorage, with the sends that may have charged. Three
gaps let that key be lost, replaced or reopened: a failed first read after a reload is taken as "nothing kept" (A1); a
send that waits for its token isn't counted, so another send's refusal clears the key it is about to use (A7b); and a
send that leaves after its key's 201 writes the key back and marks itself open, so the key outlives its join and a 403
on it reads as a refusal (A7a, A7c). Separately, the session resends a 401'd request after the refresh even when the
caller's deadline aborted it meanwhile (A2), and one throwing listener stops the others hearing a change (F05e Q6).
None of these can charge twice (the contract's 200 ALREADY_JOINED and 0.12.2's 503 for a join in progress), so the
fixes are small and local.

## Doc conflicts and decisions
- **A8, A9 (the owner, 25 Nov 2026):** kept as they are. No code change. F04c's J20 and the conservative 401 stand.
- **A10 (the owner, 25 Nov 2026):** request 020. drop-backend main's 0.12.2 (not synced here) already says that a join
  repeated "with the same key or another" while one is in progress answers 503 with `Retry-After`. 020 asks the same
  for `POST /wallet/topups` and for the global Idempotency-Key rule, citing 0.12.2's join text. No contract edit here.
- **The contract copy is 0.12.1, drop-backend is 0.12.2.** Not synced (its own task, `contracts: sync 0.12.2`, the
  owner's yes). Nothing here depends on 0.12.2: its 503 for a same-key repeat is already handled (a busy 503 keeps the
  key, `keepsJoinKey` and the resend rule).
- **A1, what the join does when its kept key can't be read (my decision, an engineering rule, not a product one; the
  owner can overturn it):** storage that is there but whose read throws is "can't say". Then nothing is minted, sent or
  written over: the tap answers like a join whose `/me` didn't answer (`NotSent`, UNKNOWN: "couldn't confirm" with Try
  again, never a refusal), and Try again reads again. Storage that isn't there at all (none while prerendering, a
  WebView without DOM storage, a getter that throws) can't have kept anything, so it reads as "nothing kept" and the
  join works from memory as today. The alternative (mint a new key in memory and rely on 200 ALREADY_JOINED) is
  money-safe too but is exactly the "key replaced while unknown" that A7 removes.
- **A7's rules** are the join fuzzer's (F04c money probe `probe-fuzz`, F04d plan §Q7): "key kept after its own 201,
  nothing open", "key replaced while unknown" (during a token wait), "a known charge shown refused".
- **F05e Q6** is folded in (same file as A2, the lead's brief). **F05e Q5** stays in the backlog.
- Assumption: a send that waits for its token is "in use" only in this page's memory (not stored): a reload ends it.

## Design
No contract operation, query key, screen, amount or i18n key changes. Error codes are unchanged: A1's unread key is
the existing `NotSent` (UNKNOWN), shown as the join's existing "couldn't confirm" state.

- `features/join/join-key.ts` (`JoinKeyStore`):
  - `read` answers `undefined` ("can't say") when storage is there, its read throws and this page knows no value;
    `null` when there is no storage at all. `write` never writes to storage over a value that couldn't be read (A1):
    it keeps the value in this page's memory only.
  - `readable(dropId)`: the key and the open sends can both be read (or are known in this page) (A1).
  - `joined(dropId, key)`: a 200/201 ended this key. In memory: `set` and `markSent` then refuse that key, so a send
    that leaves later (it can only replay the stored answer) neither writes it back nor marks itself open (A7a, A7c).
  - `hold(dropId)` → release, and `inUse(dropId)`: a send between its start and its answer, waiting for its token
    included, holds the key; a refusal clears the key only when nothing holds it and no send is open (A7b).
- `features/join/use-join.ts`: `JoinVariables.action.settled` says the key was settled against the owner's store. At
  the tap it is settled when the owner is known and the store is readable; otherwise once, before the first send (as
  the owner-less path does today), and not sent at all while the store can't say (`NotSent`). Each send holds the key
  for its attempt; every 200/201 calls `joined`; `onError` clears only when `!inUse`.
- `lib/session.ts`: `fetch` doesn't resend after the refresh when the original request's signal is aborted: it throws
  the signal's reason, as `fetch` itself would (A2). `publish` calls each listener in its own `try`, logging a
  failure as the work listeners do (Q6).
- Idempotency keys: created at the tap as today. Reused on every resend and Try again. A1 adds: a key that couldn't be
  read is never replaced; Try again settles it once it can be read.
- `docs/contract-requests/020-repeat-while-in-progress.md`: the request (A10).

## Screens and states
None. The join's "couldn't confirm" state (A1's answer) exists and is unchanged; no new state, copy or layout.

| Frame | Route or sheet | State | How a test reaches it | Screenshot |
| --- | --- | --- | --- | --- |
| — | — | — | — | — |

## Files
- `apps/miniapp/src/features/join/join-key.ts` — `readable`, `joined`, `hold`/`inUse`, the read and write rules.
- `apps/miniapp/src/features/join/join-key.test.ts` — store tests for A1 and the new methods.
- `apps/miniapp/src/features/join/use-join.ts` — settle the key only from a readable store, hold, `joined`, `inUse`.
- `apps/miniapp/src/features/join/use-join.test.tsx` (new) — hook-level schedules for A1, A7a, A7b, A7c.
- `apps/miniapp/src/lib/session.ts` — no resend after an abort (A2), listeners isolated (Q6).
- `apps/miniapp/src/lib/session.test.ts` — A2 and Q6 tests.
- `docs/contract-requests/020-repeat-while-in-progress.md` (new) — A10.
- `docs/tasks/F04e/{spec,plan,report}.md`, `docs/tasks/F04f/spec.md`, `docs/tasks/F04g/spec.md`, `docs/tasks/README.md`,
  `docs/tasks/BACKLOG.md` — the board.

## Acceptance criteria → tests
| AC | Test file + test name | How it proves the AC |
| --- | --- | --- |
| 1 (A1) | `join-key.test.ts` › "a read that fails after a reload is can't say: nothing is written over the kept key or its open sends (F04e A1)" | storage keeps K and its open send after `set`/`markSent` on an unreadable store; red on main (they're overwritten) |
| 1 (A1) | `use-join.test.tsx` › "after a reload, a kept key that can't be read is never replaced: nothing leaves until it can be read, then it is sent (A1)" | no request at the tap, UNKNOWN; Try again sends K; red on main (a new key leaves and is stored) |
| 1 (A7a) | `use-join.test.tsx` › "a key its own 201 ended stays ended when a send that waited for its token leaves after it (A7)" | key null once all is answered; red on main (K written back and kept) |
| 1 (A7a) | `use-join.test.tsx` › "a tap after another screen's 201 ended its key never writes that key back (A7)" | key null after the replay is lost; red with `set`'s guard removed (added during implementation) |
| 1 (A1) | `join-key.test.ts` › "readable: whether the key and the open sends can be read, or are known in this page (F04e A1)" | readable false only while storage is there and can't say; no storage at all is readable |
| 1 (A7b) | `use-join.test.tsx` › "a send waiting for its token keeps the key when another send is refused meanwhile (A7)" | every send carries K; red on main (a new key leaves) |
| 1 (A7c) | `use-join.test.tsx` › "a 403 for a send that left after its key's 201 reads as unknown, never refused (A7)" | the error is UNKNOWN; red on main (FORBIDDEN) |
| 1 (A2) | `session.test.ts` › "a 401 whose deadline aborted it during the refresh is never sent again (F04e A2)" | `/wallet` sent once, the call rejects; red on main (sent twice) |
| 1 (Q6) | `session.test.ts` › "a listener that throws doesn't stop the others hearing the change (F05e Q6)" | the second listener is called; red on main |
| 2 | `docs/contract-requests/020-…`, report.md "Contract requests"; this plan's decisions | A8, A9 recorded; A10 written |
| 3 | `pnpm verify`; the join fuzzer and security's sweep replayed in a scratch copy | gate summary and replay counts in report.md |

## Risks
- **Money:** a key lost or replaced while a send may have charged; a join stuck behind an unreadable store. Covered by
  the tests above; storage that is absent still joins (the existing "without storage" store test is kept as is).
  `joined` and `hold` are memory only, so a reload can't leave a key stuck by them.
- **Live/clock:** none (no live code).
- **Security/privacy:** A2 removes a late resend; throwing the abort reason matches `fetch`. Only UUIDs are stored, as
  before. Listener isolation logs only the error's name.
- **Accessibility, bundle:** no UI; a few hundred bytes in `/drop`.
- §1 note: F04d's `join-key.ts` and `use-join.ts` fixes after `f5229fa` were never re-reviewed; this diff is read
  against them by money and security.

## Out of scope
A3–A6, A11–A14 (F04f, F04g, F07b, later), part B, A8/A9 code changes, `retry()` during a refresh (F05e Q5), a contract
sync, a deadline on the join's own request.

## Sub-tasks
Split at this gate: [F04f](../F04f/spec.md) (part A's second half) and [F04g](../F04g/spec.md) (part B and A3,
blocked on request 014). This task is only the first half.
