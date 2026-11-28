# F30c plan: the handle change

**Auto-approved** (`/task F30c auto`, chain mode, lane mode; the PM's start message 28 Nov 2026). The lead's scope:
L, ~3 h, no split, no backlog rows taken.

## Understanding
A signed-in player renames themself from Me: the profile card's ✎ opens a sheet (`/me/?sheet=handle`) with a
nickname field. As they type, the server's `GET /handles/check` says (400 ms after the last key) whether the name is
free, or which rule it breaks. Save sends `PATCH /me/handle` with one Idempotency-Key per tap, kept for a retry while the
typed name stays the same. The server decides everything (O13: once per 30 days, a case-only rename counts; locked
around a joined drop that is LIVE, PAUSED or a minute from its start), and the sheet shows each answer in its own line.
After the 200, `/me` is read again and the card shows the server's handle; nothing says "changed" before that.

## Doc conflicts and decisions
- **D1: the sync first** (the PM). `contracts: sync 0.13.16` (79da85d):
  - B21a's players-only socket: marks and the lobby's optional phase kind (live-clock.tsx, types only; the panel
    already drew no phase words without a kind);
  - B23d's Claim fields in the awards mocks, derived per answer. The typed name at the claim is F32's.
  - Covered by contract-keeper; live-clock.tsx's hunk changes types only, so no live-clock reviewer (said to the PM).
- **D2: copy approved (the owner, 28 Nov 2026; `copy.md`):** the 16 lines as written (Amharic: TODO(am-review)); "nickname" everywhere, so the ✎ says "Edit nickname" / "ቅጽል ስም ቀይር"; `auth.nickHelp` out of the sheet (F33 rewords it); no Suggest. Before: No board draws the sheet, and A4 says "new copy needed". The exact en, my drafted
  am and three questions are in the PM's notes, `F30c-copy.md`. The code is built on those keys; screenshots, the
  i18n files' final text and the merge wait for the answer.
  - Lines used as they are: `me.editName` (handoff), `auth.nickL` (handoff), `common.tryAgain`, `common.busy`, `me.saveFailed`.
- **D3: shared with F33** (the lead):
  - the field lines go in `auth`, the rename lines in `me`;
  - `features/handle/`: `NicknameField` and `useHandleCheck` (the 400 ms debounce, the reason to a line, a client
    pre-check only of what the contract states: the lengths from `config.handle`, 6+ digits);
  - `checkHandleQuery` in `queries/auth.ts`, with the auth mode in its key;
  - the mock's rule in `mocks/areas/auth/store.ts` (check, rename and later sign-up; an area keeps five files).
  - F33 adds the Signup-Token mode and Suggest (`trailing`).
- **D4: the key** (rule 5, the contract's "an error is never stored, so a retry decides again"):
  - created at the tap;
  - kept for a resend after no answer, a 429 or a 503 (a short `Retry-After` ≤ 10 s is waited through once on its
    own; then Try again sends the same key);
  - dropped once the typed name changes (the same key with another body is 422) and after any coded answer;
  - after no answer `/me` is read again (the rename may have landed).
- **D5: the client pre-check** sends no request for what the rule surely refuses, in the contract's order (review
  SEC1): shorter than `minLength`, longer than `maxLength`; a character no handle can have (not a letter, 0–9 or `_`,
  or no letter first: a digit-led string, `+`, another digit set) → BAD_CHARACTERS; 6+ digits → NOT_ALLOWED
  (MIXED_SCRIPTS when Latin and Ethiopic letters are both there). Letters the client can't place (é) go to the server.
  A typed phone number never reaches a query string (privacy, the lead's risk).
- **D6: your own nickname exactly** sends no check (the server would say TAKEN): `me.nickSame`, and Save stays off. A
  case-only change of it is checked and may be saved (it counts as a rename: O13).
- **D7: TOO_SOON up front** only from `Me.handleChangeableAt` when the server sends it (B22's mark: absent in live
  mode). After a 409 TOO_SOON, the sheet shows `nextChangeAt` and Save stays off until it closes. Dates use
  `useFormatDate(…, "startsAt")` (Addis time, "Dec 28, 8:41 PM").
- **D8: the ✎** is a `<button aria-haspopup="dialog">` (the board's `<button>`), 48 × 48 hit area with the board's
  40 px circle inside (rule 10). It replaces `/me/` with `/me/?sheet=handle` (one /me in history, as the language row).
- **D9: after the 200** the sheet stays busy until `/me`'s re-read lands, then closes with a toast (`me.nickSaved`); the
  card shows the server's handle. Nothing is patched (rule 2).
- **D10: no Suggest** in the rename sheet (my default, asked); F33 builds it.
- **D11: after the review (28 Nov):**
  - each opening mounts a fresh sheet (no earlier line or key), and a shut sheet checks nothing;
  - the sheet can't close while the rename is on its way;
  - a send with no answer whose `/me` re-read has the sent nickname is saved (rule 2: `/me` decides);
  - a TOO_SOON without its date keeps Save off and repeats the rule (`me.nickRule`).

## Design
- **Contract:** `PATCH /me/handle` (200 `{handle, handleChangeableAt}`; 409 HANDLE_TAKEN | HANDLE_CHANGE_TOO_SOON
  (`nextChangeAt`) | HANDLE_LOCKED_LIVE; 422 HANDLE_INVALID (`reason`) | VALIDATION; 429; 503 Busy); `GET
  /handles/check?handle=` (200 `{available, reason}`), `Config.handle {minLength, maxLength, pattern}`.
- **packages/api:**
  - `problem.ts` carries `nextChangeAt` (HANDLE_CHANGE_TOO_SOON) and `reason` (HANDLE_INVALID) onto the problem,
    like `breakUntil`;
  - `queries/auth.ts`: `checkHandleQuery(api, handle)`, key `["user", "handleCheck", "session", handle]`, under the
    per-user root that sign-out clears, `staleTime` 30 s, no retry on a coded answer;
  - `queries/me.ts`: `patchHandle(api, handle, key)`.
- **Mocks** (the contract's order):
  - a key's stored 200 first (respond.ts already replays);
  - then the rule (`auth/store.ts` `handleReason`: length, characters, one script, 6+ digits; no blocked words for the demo, as drop-backend);
  - LOCKED_LIVE (a joined drop LIVE or PAUSED, or SCHEDULED within 60 s of its start);
  - your own exact handle (TAKEN);
  - TOO_SOON (`db.me.handleChangeableAt` in the future → `nextChangeAt`);
  - another account's handle ignoring case (the sample's other players: the bid logs' handles).
  - A 200 sets `handleChangeableAt` 30 days on. `GET /handles/check` uses the same rule.
- **Feature:**
  - `features/handle/nickname-field.tsx` (TextField + the line) and `use-handle-check.ts`;
  - `features/me/components/handle-sheet.tsx`: Sheet + the field + the rule line + Save (`Button loading`, busy label
    `common.busy`) + the error line;
  - `profile-card.tsx` gets the ✎ (`onEdit`); `me-screen.tsx` opens the sheet on `?sheet=handle` when signed in.
- **Error → line:**

  | answer | line | key |
  | --- | --- | --- |
  | TAKEN | `auth.nickTaken` | new |
  | HANDLE_INVALID by reason | `auth.nickTooShort`, `auth.nickTooLong`, `auth.nickBadChars`, `auth.nickMixed`, `auth.nickNotAllowed` | new |
  | TOO_SOON | `me.nickTooSoon` ({when}), Save off | new |
  | LOCKED_LIVE | `me.nickLocked` | new |
  | 429 or 503 after the wait | `me.nickBusy` + Try again | same |
  | NETWORK or UNKNOWN | `me.saveFailed` + Try again | same; `/me` is read again |
  | 401 | the session layer | n/a |
  | VALIDATION, 403 | the generic line (`me.saveFailed`) | new |

- **ETB amounts:** none.
- **i18n:**
  - `auth`: nickL, nickChecking, nickFree, nickTaken, nickTooShort, nickTooLong, nickBadChars, nickMixed, nickNotAllowed;
  - `me`: editName, nickTitle, nickRule, nickSame, nickTooSoon, nickLocked, nickSave, nickBusy, nickSaved;
  - the Me page also loads `auth`.

## Screens and states
| frame | route or sheet | state | how | screenshot |
| --- | --- | --- | --- | --- |
| V2Me | /me | the ✎ on the card | default sample | every me-* shot (e.g. me-handle-saved) |
| (none; V2MeLanguage's chrome) | ?sheet=handle | idle (own nickname, the rule) | open the sheet | me-handle-idle |
| — | ?sheet=handle | checking | hold `/handles/check` | me-handle-checking |
| — | ?sheet=handle | free | type a free name | me-handle-free |
| — | ?sheet=handle | taken | type Meron_19 | me-handle-taken |
| — | ?sheet=handle | too short | type "ab" (client) | me-handle-short |
| — | ?sheet=handle | bad characters | type "Selam-42" | me-handle-bad |
| — | ?sheet=handle | mixed scripts | type "Selamሰላም" | me-handle-mixed |
| — | ?sheet=handle | not allowed | type "Selam123456" (client) | me-handle-notallowed |
| — | ?sheet=handle | saving | hold `PATCH /me/handle` | me-handle-saving |
| — | ?sheet=handle | too soon (409) | `db.me.handleChangeableAt` set | me-handle-toosoon |
| — | ?sheet=handle | locked (409) | the default sample (joined live drop) | me-handle-locked |
| — | ?sheet=handle | busy | `handle:RATE_LIMITED` (long Retry-After) | me-handle-busy |
| — | ?sheet=handle | failed (no answer) | `handle:NETWORK` | me-handle-failed |
| V2Me | /me | saved (toast, new handle) | no joined live drop | me-handle-saved |

TOO_LONG is unit-tested only: the field stops at `maxLength`'s pre-check line, and its screenshot would repeat "too
short"'s layout.

## Files
- `docs/tasks/F30c/{spec,plan,report}.md`.
- `packages/api/src/problem.ts` + test: `nextChangeAt` and the handle `reason` on the problem; `HANDLE_RULE_REASONS`. `packages/api/src/index.ts` exports them. Both are outside `owns`, one row each, read by no other area.
- `packages/api/src/queries/auth.ts` + `queries/auth.test.ts`, `queries.test.ts` (the key's row): `checkHandleQuery`.
- `packages/api/src/queries/me.ts`: `patchHandle`.
- `packages/api/src/mocks/areas/auth/store.ts` + `store.test.ts`: the handle rule. It lives in the area's store, because an area keeps five files (areas.test.ts); the lead's `handle-rule.ts` became this.
- `packages/api/src/mocks/areas/auth/handlers.ts`: the check's reasons and other accounts.
- `packages/api/src/mocks/areas/me/{handlers,store}.ts` + `handlers.test.ts`: the rename's order, the lock, former handles.
- `packages/api/src/mocks/areas/config/fixtures.ts`: exports `ETHIOPIC` and `LATIN` for the rule (outside `owns`, two words).
- `packages/api/src/mocks/scenarios.ts`: a scenario may carry HANDLE_INVALID's `reason`.
- `packages/api/src/mocks/contract.test.ts`: the rename's default request runs without the sample's live drop (`DEFAULT_STATE`).
- `apps/miniapp/src/features/handle/{use-handle-check.ts,nickname-field.tsx,handle-lines.ts}`.
- `apps/miniapp/src/features/me/components/{handle-sheet.tsx,handle-sheet-save.ts,handle-sheet.test.tsx}`.
- `apps/miniapp/src/features/me/components/{profile-card.tsx,me-icons.tsx}`: the ✎ and the pencil (`me-icons.tsx` is outside `owns`: Me's icons file).
- `apps/miniapp/src/features/me/me-screen.tsx`: `?sheet=handle`.
- `apps/miniapp/src/lib/page-messages.ts`: Me loads `auth` (outside `owns`, one row).
- `packages/i18n/src/messages/{auth,me}/{en,am}.json`.
- `e2e/me.spec.ts`: the sheet's 14 states. `e2e/live-backend.smoke.ts`: the rename in the app, and the lock after the live join.

## Acceptance criteria → tests
| AC | test | proves |
| --- | --- | --- |
| 1 | handle-sheet.test.tsx "one key per tap, reused after no answer and after a 503" | keys in MSW: the same on resend, a new one after an answer |
| 1 | handle-sheet.test.tsx "a new name drops the kept key" | an edit after a failure sends a new key |
| 1 | handle-sheet.test.tsx "TOO_SOON shows nextChangeAt for the locale" | en and am dates |
| 1 | handle-sheet.test.tsx "LOCKED_LIVE and each HANDLE_INVALID reason have their own line" | it.each over the reasons |
| 1 | handle-sheet.test.tsx "nothing says changed before the 200; /me is read again, never patched" | the card's handle comes from the re-read |
| 1 | handle-sheet.test.tsx "asks the server 400 ms after the last key…", "says what the rule rules out without a request…", "opens on your nickname…" | one check after 400 ms; the pre-check and your own nickname send nothing |
| 1 | auth/store.test.ts, me/handlers.test.ts | the rule as drop-backend's; the mock's order (contract) |
| 2 | e2e/me.spec.ts me-handle-* | every row above, en + am, `checkScreen()` |
| 3 | live-backend.smoke.ts "a fresh account renames itself in the app…" | the app's sheet on drop-backend, the replay, TOO_SOON, LOCKED_LIVE after the live join |
| 4 | report.md | the gate |

## Risks
- **Privacy:**
  - the check's query string never carries 6+ digits (D5);
  - the check's cache is per user (cleared on sign-out);
  - the sheet shows no phone number.
- **Security:**
  - the handle is shown as text (React escapes it);
  - the key is per tap and never reused across bodies;
  - Save is off while a check or a save is in flight.
- **Server is right:** no optimistic handle; `/me` is invalidated, not patched (D9).
- **A11y:** the line is tied to the input (`aria-describedby`); checking and free go to a polite status region; 48 px
  targets; Amharic ≥ 13 px.
- **Bundle:** one sheet, no dependency; `/me` stays under its budget.

## Out of scope
- Sign-up's nickname step and Suggest (F33).
- `Me.handleChangeableAt` before B22 serves it (only from the 409 then).
- The claim's typed name (F32).

## Sub-tasks
None (the lead: under the ~4 h line for screen tasks).
