# F10a — plan

Split from F10 (24 Nov 2026). **Plan gate (24 Nov 2026), the user's answers:** Q1 plan and split approved as written ·
Q2 G6 outside the live room shows the end as a date (D2, recommended) · Q3 the drafted copy as written (Amharic
drafted and listed for the copywriter), the exclusion copy of D4 included.

## Understanding
F10a builds Settings (F2) and My limits (F5), and finishes G6 wherever a join or a bid is refused for a break or an
exclusion. Settings shows the user's own profile from `/me` and saves three preferences (language, drop reminders,
show-my-number). Each save sends `PATCH /me/preferences` with its own key, and the switch moves only once the server
has answered. My limits shows today's and this month's spend against the limits. A lower limit applies at once. A
raise becomes the server's pending value, in effect 24 h later. Breaks and the 6-month self-exclusion go through
`POST /me/break` from a confirm sheet. Everything shown comes from the server's answer and a re-read of `/me`.

## Doc conflicts and decisions
- **D1 — split (gate).** F10 is six screens plus the wallet in three unrelated areas, too big for one PR. The README's
  "Next up" (23 Nov) already defers F1 with the top-up. **F10a** = F2 + F5 + G6 (this plan). **F10b** = F3, F4, F6,
  after `contracts: sync 0.12.0`, which changes `POST /support/cases` and the fairness log and hash. **F10c** = F1,
  deferred after F07b. F10a's operations (`/me`, preferences, limits, break) are the same in 0.11.0 and 0.12.0, so it
  doesn't wait for the sync.
- **D2 — G6's server clock outside the live room (gate, the spec's question).** No source exists. `Date` isn't
  CORS-readable: the API is another origin (`NEXT_PUBLIC_API_BASE_URL`), and the contract exposes no headers.
  `/me` has no `serverTime`. Request 010 (an `X-Server-Time` header or a `serverTime`) has been open since 0.4.0, and
  0.12.0 doesn't answer it. The house pattern (frontend-patterns "Live room"; F04 plan Q1) is: no socket, no server
  clock, so show a date and time in Addis, never a countdown. **Recommended:** outside the live room G6 shows the
  end as a date ("Your break ends Nov 25, 8:00 PM", `useFormatDate`). `States` gets `serverOffsetMs: number | null`,
  and `null` means that date. The live room keeps its countdown on the socket's `pong` offset, and its `onEnded`
  refetches `/me` (already so). No `setTimeout` anywhere. This also takes the backlog row "G6 with the break's end as a
  date" (`F04b C2`). Alternatives: a countdown on the phone's clock (offset 0, live-clock L3), or waiting for
  drop-backend to answer request 010. When 010 lands, a follow-up switches G6 to a countdown.
- **D3 — `EXCLUDED` (spec's conflict).** design-spec §6 says "G6 with breakUntil" for `ON_BREAK` and `EXCLUDED`. The
  contract's `Problem.breakUntil` is "Only for ON_BREAK", and an operations exclusion's end is `Me.excludedUntil`.
  Decision (as the live room already does): `EXCLUDED` → G6 with `/me.excludedUntil` (re-read after the answer), and
  `null` → G6 with no end line. If both are set, the exclusion's copy and end win.
- **D4 — G6's copy for an exclusion (gate; backlog §2 "Product copy").** G6 says "You're on a break", which is wrong
  for an exclusion DROP's operations set. Drafted: title "Your account is paused", body "You can't join or bid while
  your account is paused.", end line "The pause ends {time}". The 6-month self-exclusion is set by the user through
  `POST /me/break` and comes back as `breakUntil`. `/me` can't tell it from a 30-day break, so it keeps the break copy.
- **D5 — AC 1's "in 24 h" (decision).** The contract says a raise to a value at or below the pending one keeps the
  existing time, and a new raise restarts the wait of the other limit's pending raise. So "in 24 h" is true only
  before a new raise, and it goes stale after one. The sheet says, before the confirm: lower → "Applies now."; a new
  raise → "Takes effect in 24 h." (AC 1); a raise ≤ the pending one → "Takes effect {time}, with your pending raise.";
  and, when the other limit has a raise pending, "This also restarts the 24 h for your pending monthly raise." After
  the `200` the card shows the server's pending value and time: "Rises to ETB 300 on Nov 25, 8:00 PM".
- **D6 — the limit's input (decision).** A number field in whole birr, ASCII digits only, converted with integer ×100
  (`wholeEtbToSantim`, unit-tested: no floats, no `/ 100`). It starts empty, with "Now {amount}" from the API's santim.
  The range is 0 to the contract's maximum. The contract states the maximums only as schema `maximum`s (30000, 200000
  santim, "the maximums are the defaults"), so `LIMIT_MAX_SANTIM` holds them in one place, and a test reads
  `contracts/openapi.yaml` and fails if they drift. The server's 422 shows the same range message.
- **D7 — the language row (backlog `F02c`).** design-spec F2 says "አማ/EN". A1 uses `ToggleGroup` with the full names
  (`LOCALE_NAMES`). F2 uses the same control as A1, and the design-spec isn't edited (a deviation in report.md).
- **D8 — Terms and Privacy.** They aren't shown: request 009 gives no URLs, and a link to nowhere is worse than none
  (backlog row stays open).
- **D9 — show-my-number's subtitle.** design-spec gives "They see {mask}" (`me.phoneMasked`). That is true only when
  ON. When OFF: "They see “number hidden”" (new key). The user's own masked number on F2's profile is the API's
  `phoneMasked`, never built by the app (rule 9; design-spec §8.4 is the server's mask).
- **D10 — what this doesn't show.** PRD S7's "This month you spent ETB 240 and won 0 drops": the contract has no
  count of wins. The monthly bar shows the spend only.
- **Assumptions:** a repeated `PUT /me/limits` or `POST /me/break` with the same key gets the stored answer or the
  same effect. Repeats are harmless: a break never shortens and a raise ≤ the pending one keeps its time. So Try again
  re-sends the same variables, and there's no automatic resend on `NETWORK` (no documented replay; frontend-patterns
  "Auto-retry"). Preferences: a new tap is a new key, because setting a boolean twice is harmless. `remindersEnabled`
  is F2's "Drop reminders" (its subtitle "Before drops you joined start"). `smsReminders` stays on A4's Joined sheet,
  and `newDropAlerts` on G2. Neither is on F2.

## Design
**As built (review S2, D8; where this differs from the text below, this wins):**
- No separate "Try again" button: `useKeyedWrite` (`features/limits/use-limits.ts`) keeps the key after an unknown
  outcome, and confirming the same action again ("Lower to ETB 200", "Start my break") sends it again; a definitive
  answer ends the action. The page renders from `/me`'s data before its error, so a failed re-read keeps the sheet
  and the kept key (review Q1).
- Keys: `limits.savedDaily`/`savedMonthly`/`savedRaiseDaily`/`savedRaiseMonthly`, `enterAmount`, `invalid`,
  `nowRange` (one key for the hint, A3), the exclusion's confirm reuses `excludeBtn`, failures use
  `settings.saveFailed`; also `states.excludedEnds` (the live room's countdown label).
- The Detail screenshots are `join-break-*` and `join-excluded-*` (the join loop), plus `limits-break-taken-*`
  (focus on G6 after a break, A1). `Sheet` gained `focusOnClose` for it.
- F2's save failure sits under the switches and scrolls above the nav (D1); the profile shows the number and
  "signed in with telebirr" on two lines (A4, D7).
- Extra files: `e2e/live-demo.spec.ts` (EXCLUDED now reads "Your account is paused"), `packages/ui/src/stories.test.tsx`
  (the new stories), `packages/ui/src/sheet/Sheet.tsx` and its test (`focusOnClose`).

- **Reads:** `meQuery(api)` (`queryKeys.me`, user-scoped), enabled by `useSettledSession().signedIn`, on both pages.
  F2 reads `handle`, `phoneMasked`, `preferences`, `limits.dailyLimitSantim` and `limits.monthlyLimitSantim`. F5 reads
  `limits.*`, `breakUntil` and `excludedUntil`. Anonymous (outside telebirr): F2 shows the Play rows, the language
  (local, as `useChangeLocale` does) and Help; no profile, switches or limits. F5 shows a sign-in-needed note
  (`common.errorBody`-style, drafted).
- **Writes** (`apps/miniapp/src/features/settings/`):
  - `useSavePreference(field)`: `PATCH /me/preferences {[field]: value}`. The key comes from `newIdempotencyKey()` at
    the tap and `as: acting` from `useActingAs`. `retry: shouldRetryRateLimited` with `rateLimitDelayMs` (the same
    key). `onSettled` returns `invalidateQueries(me)`, so the switch stays busy until the re-read lands and never
    shows the old value for a frame. One mutation per switch.
  - Language: `useChangeLocale` (F02b), unchanged; the ToggleGroup is busy while it is pending.
  - `useSetLimit()`: `PUT /me/limits {dailyLimitSantim} | {monthlyLimitSantim}`. `useTakeBreak()`:
    `POST /me/break {duration}`. The key comes at the sheet's confirm tap, kept in the mutation's variables. "Try
    again" calls `mutate(mutation.variables)` (the same key). A new amount or another sheet is a new key. `onSettled`
    awaits the re-read of `/me`, and only then the sheet closes and the status line says what the server did (focus
    back to the card's "Change", or G6's title after a break).
- **Errors** (design-spec §6 plus the operations' declared codes): `NETWORK` / `UNKNOWN` → an inline alert in the
  sheet or under the App group ("We couldn't save this. Check your connection and try again."), with Try again on
  the same key. `RATE_LIMITED` → resent after `Retry-After` (≤ 10 s, busy throughout); longer → the same alert.
  `VALIDATION` → limits: the range message; elsewhere the alert. `CONSENT_REQUIRED` → A1 (the app QueryClient).
  `FORBIDDEN` → the alert (no suspended-account screen yet, backlog). `/me` read: `NETWORK` → G3 with refetch; other
  → `GenericError` with refetch; pending → G1.
- **UI (`packages/ui`):** `LimitBar` (new: title, "{spent} of {limit} today", a 6 px bar amber at ≥ 80 % and red at
  100 % as `SpendBar`'s today line, optional pending line, a "Change" button slot; santim props). `States` G6:
  `serverOffsetMs: number | null` (`null` → the end as a date) and `excluded?: boolean` (D4's copy). Settings rows:
  a `SettingsRow` link row (label, subtitle, chevron, ≥ 48 px) in `packages/ui`. Story and test for each.
- **Routes:** `app/settings/page.tsx` → `SettingsScreen`, `app/settings/limits/page.tsx` → `LimitsScreen` (no
  `?id=`, so no `useSearchParams`). `routes.ts` gets `headingKey`s (`settings.title`, `limits.title`). `BottomNav
  current="settings"` on F2.
- **G6 wiring:** `join-view.ts` `{ view: "onBreak"; breakUntil: string | null; excluded: boolean }` (`ON_BREAK` →
  `problem.breakUntil`; `EXCLUDED` → `/me.excludedUntil` after an invalidation). Detail passes
  `serverOffsetMs={null}`. The live room's `RoomBreak` passes `excluded` and keeps its offset and `onEnded`. F5 shows
  G6 (no "See my limits" action) above its cards while `excludedUntil` or `breakUntil` is set.
- **Mocks (`packages/api/src/mocks/handlers.ts`, contract rules only):** `PUT /me/limits`: above the maximums → 422,
  a raise ≤ the pending one keeps `pendingEffectiveAt`. `POST /me/break`: `breakUntil` is the later of the two, never
  shorter. (The 6 months stay UTC calendar months: the contract doesn't say how Aug 31 + 6 months rounds, and no
  screen shows the difference — implementation note.) Nothing new in the fixtures.
- **ETB amounts shown:** F2's limits subtitle (`limits.daily/monthlyLimitSantim`). F5: `todaySpentSantim` of
  `dailyLimitSantim`, `monthSpentSantim` of `monthlyLimitSantim`, `pending*LimitSantim`, the range (0 and
  `LIMIT_MAX_SANTIM`), and the typed value on the button ("Lower to ETB 200", "Raise to ETB 300"). All through
  `useFormatEtb`, with `noBreak` inside wrapping text.
- **i18n (am + en, drafts — gate Q3):** `settings.showPhoneSubOff`, `settings.saveFailed`, `settings.signedOut`; a new
  `limits.*` namespace: `title`, `intro`, `dailyTitle`, `monthlyTitle`, `dailyUsed`, `monthlyUsed`, `pending`,
  `change`, `sheetDaily`, `sheetMonthly`, `inputLabel`, `now`, `range`, `lowerBtn`, `raiseBtn`, `keepBtn`,
  `lowerNote`, `raiseNote`, `raiseKeepsTime`, `restartsDaily`, `restartsMonthly`, `cancelsPending`, `savedLower`,
  `savedRaise`, `saveFailed`, `breakTitle`, `breakBody`, `break24h`, `break7d`, `break30d`, `breakSheet24h`,
  `breakSheet7d`, `breakSheet30d`, `breakSheetBody`, `breakStart`, `breakNeverShorter`, `excludeTitle`,
  `excludeBody`, `excludeBtn`, `excludeSheetTitle`, `excludeSheetBody`, `excludeConfirm`, `signedOut`; and
  `states.breakEndsAt`, `states.excludedTitle`, `states.excludedBody`, `states.excludedEndsAt`. Key English drafts:
  - intro: "Lowering a limit applies now. Raising one takes effect 24 h later."
  - raiseNote: "Takes effect in 24 h. Until then your limit stays {current}."
  - breakSheetBody: "Until it ends you can't join drops, bid or top up. A break can't be ended early."
  - excludeSheetTitle: "Exclude yourself for 6 months?"; excludeSheetBody: "For 6 months you can't join drops, bid or
    top up. This can't be undone early."
  - breakNeverShorter: "A new break never shortens the one you're on."

## Screens and states
| Frame | Route / sheet | State | How a test reaches it | Screenshot |
| --- | --- | --- | --- | --- |
| F2 | `/settings` | signed in, number OFF, reminders ON | default mock | `settings-default` |
| F2 | `/settings` | show my number ON | `db.me.preferences.showMaskedPhone = true` | `settings-number-on` |
| F2 | `/settings` | saving (switch busy) | tap; `PATCH /me/preferences` held | `settings-saving` |
| F2 | `/settings` | save failed | `preferences:NETWORK` | `settings-save-failed` |
| F2 | `/settings` | outside telebirr (no session) | unit test only: a mock build always signs in | — |
| F2 | `/settings` | `/me` offline (G3) | `me:NETWORK` | `settings-offline` |
| F5 | `/settings/limits` | default | default mock | `limits-default` |
| F5 | `/settings/limits` | near and at limit (amber / red) | `db.me.limits.todaySpentSantim` 24600 / 30000 | `limits-near`, `limits-at` |
| F5 | `/settings/limits` | pending raise | lower, then raise (or db pending) | `limits-pending` |
| F5 | change sheet | lower / raise / raise restarts the other | type an amount | `limits-sheet-lower`, `limits-sheet-raise`, `limits-sheet-restarts` |
| F5 | change sheet | invalid amount | type 400 | `limits-sheet-invalid` |
| F5 | change sheet | save failed | `limits:NETWORK` | `limits-sheet-failed` |
| F5 | break sheet | 7 days | tap "7 days" | `limits-break-sheet` |
| F5 | caution sheet | self-exclusion | tap "Exclude me…" | `limits-exclude-sheet` |
| F5 + G6 | `/settings/limits` | on a break (date) | `db.me.breakUntil` | `limits-on-break` |
| F5 + G6 | `/settings/limits` | excluded by operations | `db.me.excludedUntil` | `limits-excluded` |
| G6 | `/drop?id=` | join → `ON_BREAK` (date) | `join:ON_BREAK` | `detail-on-break` |
| G6 | `/drop?id=` | join → `EXCLUDED` | `join:EXCLUDED` + `db.me.excludedUntil` | `detail-excluded` |
| G6 | Storybook | countdown, date, excluded, no end | stories | `story-states-*` |

## Files
- `apps/miniapp/app/settings/page.tsx`, `app/settings/limits/page.tsx`: the real screens in place of the placeholders.
- `apps/miniapp/src/routes.ts`: `headingKey`s for both routes (e2e checks the h1).
- `apps/miniapp/src/features/settings/settings-screen.tsx`, `use-save-preference.ts`, `settings.test.tsx`: F2.
- `apps/miniapp/src/features/limits/limits-screen.tsx`, `limit-sheet.tsx`, `break-sheet.tsx`, `use-limits.ts`
  (`useSetLimit`, `useTakeBreak`), `limit-input.ts` (`wholeEtbToSantim`, `LIMIT_MAX_SANTIM`, raise / lower / keep),
  `limit-input.test.ts` (reads openapi.yaml), `limits.test.tsx`: F5.
- `apps/miniapp/src/features/join/join-view.ts` (+ test): G6's `breakUntil` and `excluded`.
- `apps/miniapp/src/features/drop/detail-screen.tsx` (+ its test): G6 with the end as a date.
- `apps/miniapp/src/features/live/live-room-screen.tsx`: `excluded` on `RoomBreak`.
- `packages/ui/src/states/States.tsx`, `States.stories.tsx`, `States.test.tsx`: G6's date mode and exclusion copy.
- `packages/ui/src/limit-bar/LimitBar.tsx`, `.stories.tsx`, `.test.tsx`; `packages/ui/src/settings-row/SettingsRow.tsx`,
  `.stories.tsx`, `.test.tsx`; `packages/ui/src/index.ts`: the new components.
- `packages/api/src/mocks/handlers.ts`, `store.test.ts`: the limits and break rules.
- `packages/i18n/src/messages/en.json`, `am.json`, `packages/i18n/README.md`: keys and the drafts list.
- `e2e/settings.ts` (Settings and My limits states), `e2e/screens.spec.ts`, `e2e/a11y.spec.ts`, `e2e/detail.ts`
  (`break` with its end, `excluded`): the states.
- `apps/miniapp/src/test/screen.tsx` (implementation note): one page load of a screen on the app's real wiring, and
  requests held by path, for `settings.test.tsx` and `limits.test.tsx`.
- `packages/ui/src/icons.tsx`: `ChevronRightIcon` for the settings rows.
- `packages/api/src/mocks/contract.test.ts`: its raise case lowers first (the maximums are the defaults).
- `.claude/skills/frontend-patterns/SKILL.md`: G6 without a server clock (one line).
- `docs/tasks/F10/spec.md`, `F10a–c/spec.md`, `docs/tasks/README.md`, `docs/tasks/BACKLOG.md`: split and rows.

## Acceptance criteria → tests
| AC | Test | How it proves it |
| --- | --- | --- |
| 1 | `limits.test.tsx` › "a raise shows the pending value and when it takes effect; the limit stays until then" | PUT body `{dailyLimitSantim: 30000}`; "Takes effect in 24 h…" before; the card keeps ETB 200 and shows "Rises to ETB 300 on …" after the answer and the re-read |
| 1 | › "lowering applies at once: the sheet says so, and the page shows the server's new limit" | "Applies now."; the card reads ETB 200 |
| 1 | › "lowering while a raise is pending applies at once and cancels the raise" | the pending line and value gone |
| 1 | › "nothing changes before the server answers and /me is read again" | held PUT and `/me`: busy, the card unchanged |
| 1 | › "a raise at most the pending one says that one's time; a new raise says it restarts the other's wait" | D5's notes |
| 1 | › "no answer…", "the server's 422 says the range, and ends the action…", "no answer and a failed re-read of /me…" | the key's reuse rules (Q1, Q2) |
| 1 | `store.test.ts` › "a raise at or below the pending one keeps its time…", "amounts must be integer santim…" | the mock follows the contract |
| 1 | `limit-input.test.ts` › `wholeEtbToSantim`, "is the contract's maximum for each limit", `limitChange` | parse cases; openapi.yaml read; the rules |
| 2 | `settings.test.tsx` › "OFF for a new user…", "ON when the server says so…", "no switch before /me has answered…" | `aria-checked` from `db.me` only |
| 2 | › "a tap saves with a new key and the switch moves only once the server answered and /me was read again" | held PATCH and `/me`; `mock.log` body and keys |
| 2 | › "a save that fails leaves the server's value and says so", "a save and the re-read of /me both fail…" | OFF, the alert |
| 3 | `limits.test.tsx` › "a break is taken only from its sheet, with one key (the same on Try again); then G6 with the server's end" | same key in `mock.log`; G6 with the end; focus on its title (queued close event) |
| 3 | › "the self-exclusion asks first in a caution sheet; Not now sends nothing; the confirm sends 6m" | body `{duration: "6m"}` only after the confirm |
| 3 | `store.test.ts` › "a break never shortens the one already running"; e2e `limits-break-taken` | mock rule; focus in Chromium |
| 4 | `States.test.tsx` › "without a server clock: the end as a date and time in Addis…", "an exclusion by DROP…" | no `role=timer`; the copy |
| 4 | `join.test.tsx` › "ON_BREAK shows G6 with the problem's breakUntil as a date…", "EXCLUDED shows the paused account…", "EXCLUDED without an end time…" | through the real join |
| 4 | `bid.test.tsx` › "EXCLUDED: G6 for a paused account, counted down to /me.excludedUntil" | the live room's countdown |
| 4 | `limits.test.tsx` › "on a break: G6 at the top…", "excluded by DROP: G6 for a paused account with its end" | `db.me.breakUntil` / `excludedUntil` |
| 5 | `pnpm screens` (settings-*, limits-*, join-break-*, join-excluded-*, story States G6) + axe in `pnpm verify` + design-match | the Screens table, am and en |

## Risks
- **Money:** limits decide what a user can spend. Covered by: server-only values (no optimistic limit), integer
  santim from whole birr (unit-tested), the maximums tested against the contract, D5's notes, and the money-reviewer.
- **Live/clock:** G6 without a server clock. Covered by: no countdown and no phone-clock maths outside the live room
  (D2); the live room's countdown is unchanged and tested in F06b; no `setTimeout`.
- **Privacy:** only the API's `phoneMasked` (the user's own) is shown; show-my-number defaults to the server's value,
  and no switch shows before `/me` answers.
- **Accessibility:** switches (`role=switch`, `aria-busy`), sheets' focus (F03a `Sheet`), status lines in live
  regions, focus to G6's title after a break, 48 px rows; axe on every state.
- **Bundle:** two routes and three small components. `size-limit` is checked against F09's figures.

## Out of scope
F1 (F10c), F3/F4/F6 (F10b), Terms/Privacy links (009), PRD S7's wins count (D10), a countdown in G6 outside the live
room until request 010 lands (D2), a suspended-account screen (backlog).

## Sub-tasks
F10 → **F10a** (this), **F10b** (F3, F4, F6, after the 0.12.0 sync), **F10c** (F1, deferred after F07b).
