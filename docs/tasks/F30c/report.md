# F30c report: the handle change

## Review brief
- **The sync first** (`79da85d`, `contracts: sync 0.13.16`):
  - B21a's players-only socket: marks only, plus the lobby's optional phase kind (live-clock.tsx, types only);
  - B23d's Claim fields, derived in the awards mocks.
- **API** (`packages/api`):
  - `problem.ts` carries `nextChangeAt` (HANDLE_CHANGE_TOO_SOON) and a handle `reason` (HANDLE_INVALID; another code's
    reason is dropped);
  - `checkHandleQuery` (a per-user key) and `patchHandle`.
- **Mocks:**
  - one handle rule (`auth/store.ts`, as drop-backend's `handle_reason`) for the check and the rename;
  - the rename in the contract's order (the rule, LOCKED_LIVE, your own, TOO_SOON, another account's); a case-only
    rename counts; 30 days on the mock clock; a former handle is no one's.
- **Feature:**
  - `features/handle/` (the field and its 400 ms check, shared with F33);
  - `features/me/components/handle-sheet*` (the sheet; the save with one key per tap);
  - the ✎ on the profile card; `?sheet=handle` on Me.
- **Where the risk is:** the key rule (`handle-sheet-save.ts`), the line for each answer (`handle-sheet.tsx`), and
  the pre-check that keeps a typed phone number out of the check's URL.
- **The owner's:** the sheet's copy, approved on 28 Nov (`copy.md`, below); the panel is the PM's.
- **Not done:** Suggest and sign-up (F33); `Me.handleChangeableAt` in live mode (B22).

## Tests proven
Each test was green, then failed with the behaviour it guards broken once, then green again (restored). The script is
`f30c-prove.sh` in the session's scratchpad.

| broken | failed |
| --- | --- |
| a new key on every send | "no answer: the same key on its own resend and on Try again…", "the busy 503…", "a 429…" |
| the key kept after a coded answer | "an answer ends the action: the next tap is a new one with a new key" |
| the key kept for another nickname | "another nickname after a failed send is a new action: a new key…" |
| no wait through a short busy answer | "the busy 503: waited through once…", "a 429: waited through once…" |
| `/me` not read after the 200 | "nothing says changed before the 200; then /me is read again…" |
| `/me` not read after no answer | "no answer: … and /me is read again" |
| no pre-check (all sent to the server) | "says what the rule rules out without a request…" (first run didn't apply after Prettier; rerun) |
| your own nickname sent to the check | "opens on your nickname…", "asks the server 400 ms after the last key…", "says what the rule rules out…" |
| no debounce | "asks the server 400 ms after the last key, once…" |
| `nextChangeAt` dropped (problem.ts) | "HANDLE_CHANGE_TOO_SOON carries nextChangeAt; HANDLE_INVALID its reason…" |
| another code's reason kept (problem.ts) | the same |
| the lock before the rule (mock) | "the contract's order…", and the four "… is HANDLE_INVALID …, and the check says the same" |
| a case-only rename free of the 30 days (mock) | "a fresh account renames at once…", "the same key returns its stored 200…", "a case-only rename … the 30 days start" |
| no lock a minute before a joined start (mock) | "locked around a joined drop: LIVE or PAUSED, or SCHEDULED a minute from its start, not earlier" |
| the rule skips mixed scripts (mock) | "Selamሰላም → MIXED_SCRIPTS, and the /config pattern agrees" |

The sync's `live-clock.tsx` hunk is types only (the clock panel draws no phase words without a kind either way), so it
has no runtime test: the typecheck guards it.

## Screens
360 × 800, en and am, each ending in `checkScreen()` (`e2e/me.spec.ts`, `me-handle-*`; 28 screenshots). The sheet isn't
drawn: V2MeLanguage's Sheet with V2AuthProfile's field (boards.md §5.1). The ✎ (V2Me) shows on every `me-*` shot.

| state | en | am | notes |
| --- | --- | --- | --- |
| idle | me-handle-idle-en | me-handle-idle-am | your nickname, "This is your nickname now.", Save off |
| checking | me-handle-checking-en | me-handle-checking-am | `/handles/check` held |
| free | me-handle-free-en | me-handle-free-am | Save on |
| taken | me-handle-taken-en | me-handle-taken-am | red ring, the line under the field |
| short | me-handle-short-en | me-handle-short-am | no request (pre-check) |
| bad | me-handle-bad-en | me-handle-bad-am | the server's reason |
| mixed | me-handle-mixed-en | me-handle-mixed-am | the server's reason |
| notallowed | me-handle-notallowed-en | me-handle-notallowed-am | 6+ digits: no request |
| saving | me-handle-saving-en | me-handle-saving-am | the PATCH held: spinner, field locked |
| toosoon | me-handle-toosoon-en | me-handle-toosoon-am | the 409's `nextChangeAt` in Addis time ("ዲሴም 28 8:41 ከሰዓት") |
| locked | me-handle-locked-en | me-handle-locked-am | the sample's joined live drop |
| busy | me-handle-busy-en | me-handle-busy-am | 429 with a long `Retry-After`: Try again |
| failed | me-handle-failed-en | me-handle-failed-am | no answer: Try again (same key) |
| saved | me-handle-saved-en | me-handle-saved-am | the toast; the card shows the server's nickname |

## Automated gate (lean, before review)
| check | result | command |
| --- | --- | --- |
| check | PASS: miniapp 1,420, api 1,595, ui 785, live 237, core-ts 179, config 59, telebirr 15, root 181; i18n, generated types, format, static export | `pnpm check` |
| build (live) | PASS | `pnpm build` |
| size-limit | PASS 36/36: `/me` 273.9 kB (F30a recorded 270.77), largest 281.41 kB; none over 290 | `pnpm size` |
| Me's e2e (mock build) | PASS 110: the 28 `me-handle-*` states, Me's own, Home's | `pnpm screens --grep "me-"` |
| real-backend smoke | PASS 10/10 (`smoke-output.txt`): the rename in the app, the replay, too soon, the lock in a live drop | `make seed-drop MINUTES=10` in drop-backend, then `DROP_PORT_BASE=4173 npx playwright test -c playwright.smoke.config.ts` (port 4181, the origin drop-backend allows) |

## Copy approval
The owner, 28 Nov 2026 (through the PM, on `copy.md` at `dca1f88`):
- all 16 new lines approved as written; the Amharic keeps TODO(am-review) for the native copywriter;
- "nickname" everywhere: the ✎'s accessible name is now "Edit nickname" / "ቅጽል ስም ቀይር" (`me.editName`, pasted
  from the PM's message, checked character by character);
- `auth.nickHelp` stays out of the rename sheet; no Suggest there.

After `d16a5c0`'s verify only the ✎'s label changed (`me.editName` en and am, its test's name), so per the PM
`pnpm check` and Me's screenshots ran again instead of the whole verify:
- `pnpm check`: PASS (miniapp 1,426, api 1,599, ui 785, live 237, root 181). A first run at a load average of 30
  failed room-bid.test.tsx (23, the same NaN clock error as the first verify) and join.test.tsx (2, after 78 s). Both
  passed alone (room-bid 46/46), and the whole check passed at a load near 8.
- `pnpm screens --grep "me-"` on a fresh mock build: 110 passed (the ✎'s label isn't drawn; the shots are unchanged).

## Final verify
On `da4413f` (main `331d4cc` merged in: F29a, lane A, no conflict), under the lock: **PASS on the second run**.
- check: miniapp 1,426, api 1,599, ui 785, live 237, core-ts 179, config 59, i18n 36, telebirr 15, root 181.
- size-limit 36/36: `/me` 274.82 kB, the largest route 282.16 kB.
- e2e: live 36, static 751, dev 2.

The first run failed in five unit files (room-bid 46/46, fairness 2, topup-sheet 1, me 1, handle-sheet 3) with the
machine's load average at 20–27 (the other lane running). The first error was `RangeError: atMs must be a safe
integer, got NaN` in room-bid. Each file then passed alone (room-bid 46/46; the other four 99/99), and the full
verify passed with the load near 10. They are listed under Gaps as load-flaky; none is F30c's code but handle-sheet,
whose real-timer waits stretch under load (Q7's follow-up).

## Review findings
Panel on `d2d3d18`. Verdicts:
- spec-verifier PASS (S1–S6 MINOR);
- quality-reviewer FAIL (Q1, Q2 MAJOR; Q3–Q8 MINOR);
- design-match PASS (D1, D2 MINOR);
- contract-keeper PASS (C1–C5 MINOR);
- security-reviewer PASS (SEC1, SEC2 MINOR).

Both MAJORs are fixed in `7c9ff1c`, each proven red then green. Nothing is re-reviewed: no BLOCKER was raised.

| id | reviewer | severity | summary | decision |
| --- | --- | --- | --- | --- |
| Q1 | quality (+ spec S3) | MAJOR | after a send with no answer, `/me`'s re-read could show the rename landed while the sheet still said it failed | fixed in `7c9ff1c`: the save reads `/me` and, when it has the nickname sent, finishes as saved; the sheet shows no failure line then |
| Q2 | quality (+ spec S1) | MAJOR | the "never patched" test couldn't catch a patch or an early close | fixed in `7c9ff1c`: `/me`'s re-read is held (still busy, nothing said, the card unchanged), then answers another nickname than the 200's, which the card shows; exactly one more `GET /me` |
| Q3 | quality | MINOR | a reopened sheet showed the last answer's line for one render | fixed: each opening mounts a fresh sheet (keyed), no effect |
| Q4 | quality (+ security note) | MINOR | a shut sheet kept its check enabled (a refocus could send it) | fixed: shut, it checks your own nickname, which is never sent |
| Q5 | quality | MINOR | the sheet could close while the rename was on its way | fixed: `onClose` is declined while busy |
| Q6 | quality (+ contract C4) | MINOR | a TOO_SOON without `nextChangeAt` showed nothing and left Save on; HANDLE_INVALID without a reason shown as NOT_ALLOWED | fixed: Save off and the rule's line (`me.nickRule`). The reason fallback is kept: `nickNotAllowed`'s words are generic ("isn't allowed. Try another.") |
| Q7 | quality | MINOR | real timers; the TOO_SOON test asserted Save off before the check answered | the weak assertion is fixed (it waits for "free"); fake timers are a follow-up |
| Q8 | quality | MINOR | the mock re-typed the reason union | fixed: `HandleRuleReason` from problem.ts |
| SEC1 | security | MINOR | digit-led strings, `+` and other digit sets reached the check's URL | fixed: the pre-check refuses what the rule surely refuses (BAD_CHARACTERS) in the contract's order |
| SEC2 | security | MINOR | the mock's log would keep a claim's typed name | fixed: `recipientName` is redacted |
| S2 | spec | MINOR | the am date wasn't asserted | fixed: the whole am line ("…ከዲሴም 20 2:45 ከሰዓት ጀምሮ ነው።") |
| S4 | spec | MINOR | TOO_LONG has no screenshot | recorded (Gaps); unit-tested |
| S5, D1 | spec, design | MINOR | stale names in the plan (`handle-rule.ts`, `me-handle-edit`) | fixed |
| S6 | spec | MINOR | report sections | completed here |
| D2 | design | MINOR | the kit Sheet's H2 (22/28) makes the sheet tall with a long Amharic alert | follow-up (the kit's known gap, boards.md §5.1) |
| C1 | contract | MINOR | drop-backend is at 0.13.17 (B21b) | follow-up: its own sync (the PM's board names it for F31) |
| C2, C3 | contract | MINOR | the claim mock doesn't take a typed name yet (NAME_REQUIRED / NAME_LOCKED); e2e claim states keep `confirmedAt: null` | follow-up: F32 (its spec covers both) |
| C5 | contract | MINOR | the lobby card shows no phase until B26b | no change: the same as the snapshot's path; showing the index is the design's call |

Notes: the toast sits over the header (the shell's ToastHost); the field locked while saving looks like the kit's
TextField at rest (the kit's disabled look); `useChangeableAt` uses the shared ticker with the slots' offset.

### Tests proven (fixes)
Each was green, then failed with its fix undone, then green again (`f30c-prove-fixes.sh`):

| fix undone | failed |
| --- | --- |
| Q1: `/me` not read for a landed rename | "the rename landed but both answers were lost…" |
| Q1: the stale no-answer line kept | the same test, with `/me` served without `handleChangeableAt` as in live mode (first run: the mock's too-soon line covered it; the test was rewritten) |
| Q2: `/me` patched from the 200 | "nothing says changed before the 200 and /me's re-read…" (and the landed test) |
| Q2: saved before the re-read lands | "nothing says changed before the 200 and /me's re-read…" |
| Q3: one sheet for every opening | "each opening starts afresh…" |
| Q4: checks while shut | "each opening starts afresh… closed, it checks nothing" |
| Q5: closes while busy | "can't be closed while the rename is on its way…" |
| Q6: a dateless TOO_SOON ignored | "a TOO_SOON without its date still keeps Save off…" |
| SEC1: digit-led and other digits sent | "says what the rule rules out without a request…" |
| SEC2: the claim name logged | "keeps no full phone number, OTP code or sign-up token…" |

## Acceptance criteria
| AC | status | evidence |
| --- | --- | --- |
| 1 | MET | `handle-sheet.test.tsx` 26/26: the key per tap (no answer, the busy 503, a 429, a lost answer, another nickname, a new tap after an answer), TOO_SOON's date in en and am, LOCKED_LIVE and each HANDLE_INVALID reason, nothing said before the 200 and `/me`'s re-read, `/me` never patched; the mocks' order (`me/handlers.test.ts`, `auth/store.test.ts`) |
| 2 | MET | `e2e/me.spec.ts` `me-handle-*`: 14 states in en and am with `checkScreen()` (TOO_LONG unit-tested only) |
| 3 | MET | `smoke-output.txt` 10/10 on drop-backend: the rename in the app, a replay, too soon, the lock in a live drop |
| 4 | MET | the gate tables; the copy in `auth` and `me`, en and am (the am is the draft, for the native review) |

## Gaps
- **TODO(am-review):** the 16 approved lines' Amharic and the ✎'s new label go to the native copywriter.
- **TOO_LONG has no screenshot** (S4): unit-tested; it would repeat "too short"'s layout.
- **`Me.handleChangeableAt` in live mode** waits for B22: until then TOO_SOON shows only after the 409.
- **The smoke** needs drop-backend running (`make seed-drop` for the lock step).
- **The tests use real timers** (the sheet's file takes about 20 s).
- **Load-flaky again** after the label change: room-bid.test.tsx and join.test.tsx in a check at load 30 (passed
  alone and on the next run). room-bid's NaN clock error under load is worth its own look (not F30c's code).
- **Load-flaky in the first final verify** (passed alone and on the second run): room-bid.test.tsx (first error
  `RangeError: atMs must be a safe integer, got NaN`), fairness.test.tsx, topup-sheet.test.tsx, me.test.tsx,
  handle-sheet.test.tsx, at a load average of 20–27.

## Deviations from the design
- The sheet isn't drawn: V2MeLanguage's Sheet with V2AuthProfile's field (boards.md §5.1).
- The ✎ is the board's 40 px circle inside a 48 px target (rule 10).
- The rule line sits under the title, above the field (the language sheet's sub-line slot), where the copy file says
  "under the field".

## Contract requests
None.

## Follow-ups
- `contracts: sync 0.13.17` (C1; on the PM's board for F31).
- F32: the claim mock takes a typed name (NAME_REQUIRED, NAME_LOCKED), and e2e claim states get `confirmedAt` (C2, C3).
- F33: Suggest and sign-up reuse `features/handle/` and the `auth` lines; its Signup-Token mode for `checkHandleQuery`.
- F33 rewords `auth.nickHelp` for sign-up (it conflicts with O15: others see no number by default); the rename sheet
  leaves it out (the owner, 28 Nov).
- The language sheet's globe sits in its tile's corner (the kit's photo slot), as the handle sheet's pencil did.
- The kit Sheet's title size (D2), the handle sheet's tests on fake timers (Q7).
- A dateless TOO_SOON line, if the owner wants one (Q6; today the rule's line).

## What changed
- The ✎ on Me's card opens the rename sheet: the nickname checked 400 ms after typing (what the rule surely refuses
  said at once), Save renames with one key per tap, each answer has its own line, `/me` decides.
- `packages/api`: the handle check and the rename, the problem's `nextChangeAt` and `reason`.
- Mocks: one handle rule; the rename in the contract's order; the claim's 0.13.16 fields.
- The contract at 0.13.16 (B21a's players-only socket, B23d's claim fields).
- The smoke renames a fresh account in the app on drop-backend.
