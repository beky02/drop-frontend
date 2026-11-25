# F04e — report

> **Review pass on `9188b58` (code `2a2c757`): spec FAIL (one major, S1, a missing report section), quality, money,
> security and contract PASS.** The review fixes in `20ee01b` (Q1/M1, Q5 and minors) are proven by tests failing
> first and **were not re-reviewed** (the owner's rule, 22 Nov 2026).

## Review brief
- **Diff:** `git diff main...HEAD`. No screen, copy, amount or contract changes.
- **A1** `features/join/join-key.ts`, `use-join.ts`: storage that is there but can't be read is "can't say". The store
  never writes over a value it couldn't read (`blind`, memory only), and `readable()` gates the join: an unreadable
  kept key is never minted over. The tap answers `NotSent` (UNKNOWN, "couldn't confirm"), and Try again reads again.
  No storage at all still joins from memory, as before.
- **A7** same files: `hold()`/`inUse()` keep the key from an action's first send until it is answered, token wait and
  `Retry-After` wait included (a refusal clears it only when no other action holds it or has a send open). `joined()`
  remembers, in this page, every key a 200/201 ended: `set` and `markSent` never reopen one, so a late replay leaves
  the key cleared and a 403 on it reads as unknown.
- **A2, Q6** `lib/session.ts`: no 401 resend once the original request's signal is aborted (throws its reason, as
  `fetch` would). Each session listener runs in its own `try`, logged like the work listeners.
- **A10** `docs/contract-requests/020-repeat-while-in-progress.md`: the top-up and the global rule. 0.12.2 (drop-backend
  main, not synced) already answers the join.
- **Where the risk is:** a key lost, replaced or reopened while a send may have charged; a join stuck behind storage
  that can't be read; a resend after a deadline.
- **The owner's decisions (25 Nov 2026):** A8 keep, A9 keep conservative, A10 yes (020). **Mine, for the owner to
  confirm or overturn (plan):** A1 waits for a readable store instead of minting a key in memory. Worst case: a tab
  whose storage exists but whose every read throws can never join ("couldn't confirm" each time); before, it joined
  with a key held in memory, which 200 ALREADY_JOINED made money-safe.
- **Not done:** F04f's and F04g's rows, F05e Q5, a contract sync.

## Automated gate
| Check | Result | Command |
| --- | --- | --- |
| Baseline, main `aa919b6` | PASS | `pnpm check` |
| Before the review, `2a2c757` (later: comments and docs) | PASS: unit tests api 1,254, config 57, telebirr 15, core-ts 164 (golden CSVs), live 222, ui 498, miniapp 1,060, root 128; Playwright live 14, static 427, dev 2, stories 252 | `pnpm verify` |
| Flaky on that run | WARN: 16 passed on retry (axe: waiting room ×5 and Fairness ×5, am; stories: Switch ×6). First error of each: `ENOSPC: no space left on device` writing `test-results/` (the disk had 819 MB free). None is in this diff's area | `pnpm verify` |
| size-limit, `2a2c757` | `/drop` 273.65 kB gzipped (F06c 273.36, +0.29), `/drop/live` 279.49 (+0.04), `/drop/wait` 271.50, `/` 265.64, `/welcome` 256.36, of 300 kB | `pnpm size` |
| After the fixes, `20ee01b` | join and session files: 236 passed | `pnpm vitest run src/features/join/ src/lib/session.test.ts` |
| **Final, `20ee01b`** (later: docs only) | **PASS, no retries:** unit tests api 1,254, config 57, telebirr 15, core-ts 164 (golden CSVs), live 222, ui 498, miniapp 1,063, root 128; Playwright live 14, static 437, dev 2, stories 258 | `pnpm verify` |
| size-limit, final | `/drop` 273.71 kB gzipped (F06c 273.36, +0.35), `/drop/live` 279.49, `/` 265.65, `/welcome` 256.36, of 300 kB | `pnpm size` |

## Self-review
- **Server is right:** unchanged. The join still waits for its 201/200; the wallet, lists and drop are refetched.
- **Money:** no amount, fee or `formatEtb` in the diff.
- **Clock:** no clock or live code.
- **Idempotency:** one key per action. A1 keeps a kept key that couldn't be read, A7 keeps it while an action is on its
  way and never reopens one a 201 ended. The hook tests assert each send's `Idempotency-Key`.
- **New values:** `settled` is read in `mutationFn` and `onError` only; `ended`, `holds` and `blind` are read only in
  `join-key.ts` (`set`, `markSent`, `inUse`, `write`, `readable`); `holding` only in `use-join.ts` (`mutationFn`,
  `onError`, `onSettled`). `joined()` is called on every 200/201.
- **Async tests:** each hook test waits for the request count, the token ask, the error or `isMutating()` before it
  asserts.
- **Static export:** no Next.js surface touched.
- **Boundaries and privacy:** only UUIDs are kept. The listener log has only the error's name.
- **Copy and screens:** none changed. A1's answer is the join's existing "couldn't confirm" state (`unknown`).
- **Docs:** the plan's Files list and AC → tests match the code (tests added while implementing and after the review
  are listed under Tests proven).

## Acceptance criteria
| AC | Status | Evidence |
| --- | --- | --- |
| 1 A1 | MET | `join-key.test.ts` "a read that fails after a reload is can't say…", "readable: …"; `use-join.test.tsx` "after a reload, a kept key that can't be read is never replaced…", "a tab with no storage at all still joins…". Red on main (spec-verifier confirmed, and `red.log`) |
| 1 A7 | MET | `use-join.test.tsx`: "a key its own 201 ended stays ended…", "a tap after another screen's 201…", "a send waiting for its token keeps the key…", "a join waiting out a 429's Retry-After keeps its key…", "a 403 for a send that left after its key's 201 reads as unknown…"; `join-key.test.ts` "every key a 200/201 ended stays ended…". Each red before its fix. The join fuzzer: none of A7's three rules in 7,000 schedules (Replays) |
| 1 A2 | MET | `session.test.ts` "a 401 whose deadline aborted it during the refresh is never sent again (F04e A2)": red on main (sent twice) |
| 1 Q6 | MET | `session.test.ts` "a listener that throws doesn't stop the others hearing the change (F05e Q6)": red on main |
| 2 | MET | A8, A9 in spec.md and plan.md as the owner's decisions; 020 written and linked below |
| 3 | MET, with gaps | `pnpm verify` (Automated gate); F04d's suites inside it. Replays below: the join fuzzer and security's four probes, on the branch and on main |

## Tests proven
All eight first tests failed on the code before this task, each for its own reason (`red.log`): A1 store (the kept key
overwritten), readable (no method), A7a (key kept after its 201), A7b (a new key left), A7c (FORBIDDEN shown), A1 hook
(a new key left), A2 (`/wallet` sent twice), Q6 (the listener's throw escaped). The ninth (A7, `set`'s guard) was added
when breaking `set` left the others green. Then each guard was broken alone:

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

Review fixes (`20ee01b`), each red first on `9188b58`, then green:

| Fix | Test | Red before | Broken again on the fix |
| --- | --- | --- | --- |
| Q1/M1 hold per action | "a join waiting out a 429's Retry-After keeps its key when another send is refused meanwhile" | the 3rd send carried a new key | letting go after each send: fails |
| Q5 every ended key | "every key a 200/201 ended stays ended, not only the last one" | `['late']` open | keeping only the last: fails |
| Q1 order in `onError` | J17 (×2) and "LIMIT_REACHED_DAILY says the limit…" (existing) | — | checking `inUse` before letting go: 3 fail |

M3's test ("a tab with no storage at all still joins…") is coverage: it passes before and after.

## Screens
None: no screen changes (spec `touches_ui: false`).

## Review findings
Verdicts ran on `9188b58`. Nothing after it was re-reviewed.

| Id | Reviewer | Severity | Summary | Decision |
| --- | --- | --- | --- | --- |
| S1 | spec | MAJOR | AC 3's replays not recorded | fixed: Replays below (report only) |
| Q1 / M1 | quality, money | MINOR | the hold lasted one attempt: in a 429's `Retry-After` wait, another screen's refusal cleared the key and a new tap minted another, which the resend then overwrote | fixed in `20ee01b`: one hold per action, let go in `onError` (before `inUse`) and `onSettled` |
| Q5 | quality | MINOR | `ended` kept one key per drop | fixed in `20ee01b` (a set) |
| Q2 | quality | MINOR | `marked` set for a send `markSent` declined | fixed in `20ee01b` (`left`, comment) |
| Q3 / M2 | quality, money | MINOR | `get`, `openSends`, `inUse` read "can't say" as none or as this page's value | fixed in `20ee01b`: documented "ask `readable()` first"; every caller settles through it |
| Q4 | quality | MINOR | drop memory-only writes, and `blind` with them | rejected: F04d's store test "without storage (…a WebView that refuses it) a key lasts until a reload" needs the memory copy (every case kept) |
| Q6 | quality | MINOR | real sleeps in the hook test's helpers | fixed in part in `20ee01b`: the token waits count `getToken` asks; `answer()` and A1's `flush()` keep a 5 ms flush. Fake timers: F04f A11 |
| Q7 | quality | MINOR | untyped fixtures and a double-cast session stub | fixed in `20ee01b` (`satisfies`) |
| M3 | money | MINOR | no hook test for a tab with no storage | fixed in `20ee01b` |
| S2 | spec | MINOR | A1's worst case not in the brief | fixed: brief and Gaps |
| S3 / C4 | spec, contract | MINOR | 020 named `/drops/{dropId}/join` | fixed in `20ee01b` (`/registrations`) |
| C1–C3, C5, C6 | contract | MINOR | 020 described the top-up's 503, "Check again", G4 and resends wrongly; 0.12.2's clause unmarked; a 422's risk understated | fixed in `20ee01b` |
| S4 | spec | MINOR | README's Next up said planning, and "020 once written" | fixed in `20ee01b` |
| S5 | spec | MINOR | no Gaps or AC status sections | fixed: this report |
| S6 | spec | MINOR | BACKLOG still lists F05e Q6 and points part B and A3, A11 at F04e | close-out (the lead) |
| SEC1 | security | MINOR | the 401 resend checks the abort only: with timers throttled (a hidden page) the deadline's timer can fire after the refresh, and a bid or create leaves late | follow-up → F04f (with A4's deadlines on a monotonic clock) |
| SEC2 | security | MINOR | the resend's `clone()` may not carry the signal, so an abort during it can't cancel it | follow-up → F04f: not provable red here (Node keeps the signal) |
| SEC3 | security | MINOR, before this diff | `forgetPreviousUser` sets the identity before its reset batch: a throw leaves the previous user's cache | follow-up (BACKLOG) |

Notes:
- quality: `!action.settled` in `onError` can't change the result today (`NotSent` keeps the key anyway); kept as the
  "nothing was sent" guard.
- contract: for the 0.12.2 sync, drop-backend's changelog says to trust a first 201 when a double-tapped join's retry
  answers `JOIN_CLOSED` at the start; our `VERSION` 0.12.1 is older text than drop-backend's 0.12.1.
- money: `ended`, `holds` and `holding` are per page and per owner, so a reload or hand-over can't strand a key.

## Replays (AC 3)
Outside the repo, in scratch copies (`git archive` + `pnpm install --offline`), with F04d's lab adaptations (owner-scoped
names and constructors, never an assertion). The scratch copies stay in the session's scratchpad (see Gaps).

| Probe | Branch | Main `aa919b6` |
| --- | --- | --- |
| Join fuzzer (F04c money `probe-fuzz`), 7,000 schedules | `2a2c757`: 2 rules, both a hand-over to the **same account** (F04d's group C: "previous identity ended the key of an answered join" ×3, "…of an unknown join" ×1). None of A7's three. Final code (`20ee01b`'s join files): the same 2 rules, the same counts | not re-run (stopped when the disk filled); F04d recorded 17 violations, A7's three among them |
| Security random, 4,000 schedules | `2a2c757`: 17 distinct rules. Final code: 18 (3,969 schedules in the time cap), the same 18 as main | 18 distinct rules: the same 17 plus "send marked for A while B holds the session" |
| Security sweep (8 cases) | 8 failed, the same rules as main | 8 failed |
| Security corrupt + deadline, and pinned | 1 of 2 failed each: "create begun for A while null holds the session", "Check again shown to null…" | the same, and on corrupt also "create ok A/B 401 then held refresh 0: sent 71/72 ms after the tap as A": **A2's case, gone on the branch** |

Every rule security's probes report on the branch is also reported on main, so none comes from this diff. They are
almost all "… while null holds the session": a top-up create, order, sheet or join key made while the probes' world has
no one signed in. Whether the world model or the app is wrong there wasn't triaged here (follow-up).

## Gaps
- **Flaky:** 16 Playwright tests passed only on retry, all `ENOSPC` (the disk was full). See Automated gate.
- **The disk is almost full** (about 800 MB free of 460 GB). This session's scratch copies (about 1.5 GB apparent, in
  its scratchpad `replay/`) couldn't be deleted from here: the permission check refused it.
- **A1's worst case** (the brief): a tab whose storage exists but every read throws can't join. The owner may prefer
  "mint a key in memory, rely on 200 ALREADY_JOINED".
- **Security's F04d probes fail on main** with the same rules (Replays): not triaged.
- The join fuzzer doesn't model storage reads that fail; A1 rests on its unit and hook tests.
- SEC1's throttled-timer case isn't covered by any test.

## What changed
- The join's key store answers "can't say" for storage that is there but unreadable, and never writes over it; the
  join doesn't mint or send until it can read (A1). A tab without storage joins as before.
- A join holds its key from its first send until it is answered, so another send's refusal can't clear it during a
  token or `Retry-After` wait (A7, review Q1/M1).
- A key a 200/201 ended is never written back or marked open again in that page, so it doesn't outlive its join and a
  403 on its replay reads as unknown (A7, Q5).
- The session doesn't resend a 401'd request after its caller's deadline aborted it (A2), and a throwing listener no
  longer keeps the others from hearing a change (F05e Q6).
- Request 020 (A10), and F04e split: F04f (part A's second half), F04g (part B, blocked on 014).

## Deviations from the design
None (no screen changes).

## Contract requests
- [020 — what a repeat of an Idempotency-Key gets while its first request is still running](../../contract-requests/020-repeat-while-in-progress.md)
  (A10). Raising it in drop-backend is the owner's step.

## Follow-ups
- SEC1: check a wall-clock deadline at the 401 resend, not only the abort (throttled timers) → F04f, with A4.
- SEC2: resend with the original signal (`new Request(again, { signal: request.signal })`) → F04f.
- SEC3: `forgetPreviousUser` sets the identity only after its reset batch (`lib/query-client.ts`).
- Triage security's F04d probes, failing on main too ("… while null holds the session"): world model or app → before
  the combined review pass (BACKLOG §1).
- Q6's rest: fake timers in `use-join.test.tsx`'s helpers → F04f A11.
- For the 0.12.2 sync: the `JOIN_CLOSED`-after-a-first-201 note, and `VERSION` naming older text.
- The owner: confirm or overturn A1's choice (the brief).
