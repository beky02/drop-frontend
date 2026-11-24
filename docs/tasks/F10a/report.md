# F10a — report

## Review brief
F10a = F2 Settings, F5 My limits and G6 (split from F10; plan gate 24 Nov 2026). Diff `git diff main...HEAD`, ~2,850 lines
(≈1,250 tests, ≈450 docs).
- **Settings (F2)** `apps/miniapp/src/features/settings/`: profile from `/me` (own `phoneMasked`), Play/App rows, two
  switches via `useSavePreference` (`PATCH /me/preferences`, new key per tap, busy until `/me` is re-read), language via
  the existing `useChangeLocale`.
- **My limits (F5)** `apps/miniapp/src/features/limits/`: `LimitBar` cards, `LimitSheet` (whole birr → santim, D5's
  notes, `PUT /me/limits`), `BreakSheet` (`POST /me/break`, 24h/7d/30d, 6m caution sheet), `useKeyedWrite` (one key per
  action, kept after an unknown outcome, re-read before closing), `LIMIT_MAX_SANTIM` checked against openapi.yaml.
- **G6** `packages/ui/src/states/States.tsx`: `serverOffsetMs: null` → end as a date in Addis (user's gate Q2);
  `excluded` → "Your account is paused" (gate Q3). Wired in `join-view.ts` + `detail-screen.tsx` (re-reads `/me` after
  `ON_BREAK`/`EXCLUDED`) and the live room's `RoomBreak`.
- **Mocks** `packages/api/src/mocks/handlers.ts`: limit maximums, raise ≤ pending keeps its time, a break never shortens.
- **Risk:** the limit sheet's rule display (D5) and key reuse; G6's date (no server clock: request 010 still open);
  privacy of the masked number. **User's decisions:** split, G6 as a date, the drafted copy (am drafted).
- **Not done:** F3/F4/F6 (F10b), F1 (F10c), Terms/Privacy links (009), a G6 countdown outside the live room.

## Self-review
- Server is right: switches and limit cards show `/me` only; every write stays busy until `/me` is re-read (proven by tests).
- Money: santim end to end; whole birr × 100 in `wholeEtbToSantim` (integers); no `/ 100`, `toFixed`, `parseFloat`;
  the only literal is `LIMIT_MAX_SANTIM`, tested against the contract.
- Clock: no countdown or clock maths outside the live room (date only); no new timers; the live room's G6 unchanged.
- Idempotency: key at the confirm/tap; the same key after an unknown outcome (limits, breaks); a new key per preference
  tap; `mock.log` keys asserted.
- New values: the cards use the limit in force, never the pending one (tested); the status line uses the PUT's answer.
- Async tests: each waits for the data it asserts (`waitFor`/`findBy`, held requests).
- Static export: client pages only, no `useSearchParams`, the build writes both routes.
- Boundaries and privacy: no practice/live imports added; `phoneMasked` from the API only.
- Copy: every string in am and en; no banned words (grep).
- Screens: every plan row has am + en (outside telebirr: unit-tested; a mock build always signs in).
- Docs: plan Files updated (e2e/settings.ts, src/test/screen.tsx, icons, contract.test.ts).

## Tests proven
| Test | What was broken to see it fail |
| --- | --- |
| `store.test.ts` › "a raise at or below the pending one keeps its time; a new raise restarts the shared wait" | red before the fix: every raise restarted `pendingEffectiveAt` |
| `store.test.ts` › "a break never shortens the one already running" | red before the fix: a 24 h break replaced a 30-day one |
| `store.test.ts` › "amounts must be integer santim within the contract's range" (30001, 200001 added) | red before the fix: no maximum, 200 |
| `States.test.tsx` › "without a server clock: the end as a date and time in Addis, no timer and no ticker" (+ its Amharic twin) | the date branch replaced by the countdown on offset 0 (the phone's clock) |
| `States.test.tsx` › "an exclusion by DROP: the account is paused, its end or none" | the break's title shown for `excluded` |
| `LimitBar.test.tsx` › "amber from 80 % of the limit, red at it…" | `≥ 80 %` changed to `> 80 %` |
| `SettingsRow.test.tsx` › "a link named by its label, described by its subtitle…" | `aria-labelledby` removed (the name then includes the subtitle) |
| `join.test.tsx` › "ON_BREAK shows G6 with the problem's breakUntil as a date in Addis…" | the problem's `breakUntil` ignored (only `/me.breakUntil`, null) |
| `join.test.tsx` › "EXCLUDED shows the paused account with /me.excludedUntil, read again after the answer" (+ "without an end time") | the `/me` invalidation after `ON_BREAK` / `EXCLUDED` removed |
| `bid.test.tsx` › "EXCLUDED: G6 for a paused account, counted down to /me.excludedUntil" | `excluded={false}` in the live room |
| `settings.test.tsx` › "a tap saves with a new key and the switch moves only once the server answered and /me was read again" | (a) the switch shown flipped while saving (optimistic); (b) `onSettled` not waiting for the re-read |
| `settings.test.tsx` › "OFF for a new user…", "ON when the server says so…" | the switch's `checked` inverted from the server's value |
| `settings.test.tsx` › "no switch before /me has answered…" | defaults (`showMaskedPhone: false`…) shown while `/me` loads |
| `settings.test.tsx` › "a save that fails leaves the server's value and says so" | the switch's failure left out of the alert |
| `limit-input.test.ts` › "is the contract's maximum for each limit" | the monthly maximum changed to 300 000 |
| `limit-input.test.ts` › "with a pending raise: … at most the pending one keeps its time" | `≤ pending` changed to `< pending` |
| `limit-input.test.ts` › "\"2.5\" is not a whole amount" | decimals let through the parser |
| `limits.test.tsx` › "a raise shows the pending value and when it takes effect; the limit stays until then" | the pending raise shown as the limit in force |
| `limits.test.tsx` › "nothing changes before the server answers and /me is read again" | `onSettled` not waiting for the re-read (the sheet closed on the answer) |
| `limits.test.tsx` › "no answer: … the same key …" and "a break is taken only from its sheet, with one key (the same on Try again)…" | a new key on every confirm |
| `SettingsRow.test.tsx` › "a link named by all its visible text, label then subtitle (WCAG 2.5.3)…" (gate attempt 1: axe `label-content-name-mismatch` on /settings) | the old row, named by its label alone (`aria-labelledby`) |
| `limits.test.tsx` › "no answer and a failed re-read of /me: the page and the sheet stay, and the same amount again sends the same key" (Q1/M1) | the old order (`me.isError` before `me.data`): red, G3 replaced the sheet and its key |
| `settings.test.tsx` › "a save and the re-read of /me both fail: the page stays…" (Q1) | the old order: red |
| `limits.test.tsx` › "the server's 422 says the range, and ends the action…" (Q2) | the kept key never cleared on a definitive answer |
| `Sheet.test.tsx` › "focusOnClose wins over an opener still on the page…" (A1) | red before `focusOnClose` existed (focus went back to "7 days") |
| `limits.test.tsx` › "a break is taken only from its sheet… then G6…" with a queued close event, as a browser fires it (A1) | red before the fix: focus on the "7 days" button |
| e2e `limits-break-taken-{am,en}` (A1, Chromium) | red on the old build: G6's title "inactive" |
| e2e `settings-save-failed-{am,en}`: the alert is in the viewport, above the nav (D1) | red on the old build (under the nav); am still red with the alert only moved, green once it scrolls into view |
| `store.test.ts` › "amounts must be integer santim…" with `{}` and an unknown key (C2) | red before the mock checked the body's fields |
| `join.test.tsx` › "EXCLUDED without an end time: … not the user's own break's end" (Q7) | a fallback from `excludedUntil` to `breakUntil` on Detail |
