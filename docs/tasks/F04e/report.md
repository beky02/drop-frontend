# F04e — report

## Review brief
- **Diff:** `git diff main...HEAD`. No screen, copy, amount or contract changes.
- **A1** `features/join/join-key.ts`, `use-join.ts`: storage that is there but can't be read is "can't say". The store
  never writes over a value it couldn't read (`blind`, memory only), and `readable()` gates the join: an unreadable
  kept key is never minted over. The tap answers `NotSent` (UNKNOWN, "couldn't confirm"), and Try again reads again.
  No storage at all still joins from memory, as before.
- **A7** same files: `hold()`/`inUse()` keep the key while a send waits for its token (a refusal clears it only when
  none is on its way). `joined()` remembers, in this page, the key a 200/201 ended: `set` and `markSent` never reopen
  it, so a late replay leaves the key cleared and a 403 on it reads as unknown.
- **A2, Q6** `lib/session.ts`: no 401 resend once the original request's signal is aborted (throws its reason, as
  `fetch` would). Each session listener runs in its own `try`, logged like the work listeners.
- **A10** `docs/contract-requests/020-repeat-while-in-progress.md`: the top-up and the global rule. 0.12.2 (drop-backend
  main, not synced) already answers the join.
- **Where the risk is:** a key lost, replaced or reopened while a send may have charged; a join stuck behind storage
  that can't be read; a resend after a deadline.
- **The owner's decisions (25 Nov 2026):** A8 keep, A9 keep conservative, A10 yes (020). Mine (plan): A1 waits for a
  readable store instead of minting a key in memory.
- **Not done:** F04f's and F04g's rows, F05e Q5, a contract sync.

## Automated gate
| Check | Result | Command |
| --- | --- | --- |
| Baseline, main `aa919b6` | PASS | `pnpm check` |
| Before the review, `2a2c757` (later: comments and docs) | PASS: unit tests api 1,254, config 57, telebirr 15, core-ts 164 (golden CSVs), live 222, ui 498, miniapp 1,060, root 128; Playwright live 14, static 427, dev 2, stories 252 | `pnpm verify` |
| Flaky on that run | WARN: 16 passed on retry (axe: waiting room ×5 and Fairness ×5, am; stories: Switch ×6). First error of each: `ENOSPC: no space left on device` writing `test-results/` (the disk had 819 MB free). None is in this diff's area | `pnpm verify` |
| size-limit, `2a2c757` | `/drop` 273.65 kB gzipped (F06c 273.36, +0.29), `/drop/live` 279.49 (+0.04), `/drop/wait` 271.50, `/` 265.64, `/welcome` 256.36, of 300 kB | `pnpm size` |

## Self-review
- **Server is right:** unchanged. The join still waits for its 201/200; the wallet, lists and drop are refetched.
- **Money:** no amount, fee or `formatEtb` in the diff.
- **Clock:** no clock or live code.
- **Idempotency:** one key per action. A1 keeps a kept key that couldn't be read, A7 keeps it while a send is on its
  way and never reopens one a 201 ended. The hook tests assert each send's `Idempotency-Key`.
- **New values:** `settled` is read in `mutationFn` and `onError` only; `ended`, `holds` and `blind` are read only in
  `join-key.ts` (`set`, `markSent`, `inUse`, `write`, `readable`). `joined()` is called on every 200/201.
- **Async tests:** each hook test waits for the request count, the error or `isMutating()` before it asserts.
- **Static export:** no Next.js surface touched.
- **Boundaries and privacy:** only UUIDs are kept. The listener log has only the error's name.
- **Copy and screens:** none changed. A1's answer is the join's existing "couldn't confirm" state (`unknown`).
- **Docs:** the plan's Files list and AC → tests match the code (two tests were added while implementing, listed).

## Tests proven
All eight new tests failed on the code before this task, each for its own reason (`red.log`): A1 store (the kept key
overwritten), readable (no method), A7a (key kept after its 201), A7b (a new key left), A7c (FORBIDDEN shown), A1 hook
(a new key left), A2 (`/wallet` sent twice), Q6 (the listener's throw escaped). The ninth (A7, `set`'s guard) was added
when breaking `set` left the others green. Then each guard was broken alone on the final code:

| Broken | Failed |
| --- | --- |
| `markSent` accepts a key a 201 ended | "a key its own 201 ended stays ended…" and "a 403 for a send that left after its key's 201…" |
| `set` accepts a key a 201 ended | "a tap after another screen's 201 ended its key never writes that key back" |
| `inUse` counts open sends only (no hold) | "a send waiting for its token keeps the key…" |
| the tap settles without `readable()` | "after a reload, a kept key that can't be read is never replaced…" |
| no `readable()` check before the first send | the same |
| `write` writes over a value it couldn't read | "a read that fails after a reload is can't say…" |
| memory-only writes count as read | the same |
| the resend ignores the abort | "a 401 whose deadline aborted it during the refresh is never sent again" |
| no `try` per listener | "a listener that throws doesn't stop the others hearing the change" |

## Screens
None: no screen changes (spec `touches_ui: false`).

## Contract requests
- [020 — what a repeat of an Idempotency-Key gets while its first request is still running](../../contract-requests/020-repeat-while-in-progress.md)
  (A10). Raising it in drop-backend is the owner's step.
