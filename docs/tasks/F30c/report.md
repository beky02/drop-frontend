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
- **The owner's:** the sheet's copy is drafted and waiting (`F30c-copy.md` in the PM's notes); the panel is the PM's.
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
