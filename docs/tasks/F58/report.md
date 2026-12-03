# F58 report: phone Back closes Detail's sheets

## Review brief
- **The helpers** (`apps/miniapp/src/lib/back.tsx`): `pushSheet` (a sheet's own history entry, a fresh state with a
  `__dropSheet` marker: Next's patch skips a state carrying its own `__NA`, and its traverse/restore keep custom state;
  over a sheet it replaces), `closeSheet` (back from the app's sheet entry, else the sheet leaves the URL in place),
  `stackSheet` (a sheet that arrived in the URL becomes Detail without it, then the sheet on top; once), `onSheetEntry`.
- **Detail** (`features/drop/drop-detail.tsx`): `setSheet` → `pushSheet`/`closeSheet`; an arriving drawn sheet is
  stacked a tick later (Next patches the history in an ancestor's effect on a first load); the Q6 reset and the refusal
  clear on any close — at once on ✕, and when the URL's sheet leaves (phone Back never calls `onClose`), keyed on the
  URL's sheet, not the drawn one (a re-read that confirms stops drawing the sheet and must still go on); `goOn`
  replaces the sheet's own entry (Back from You're in is Detail without the sheet), else today's drop-and-push (a 201
  after a Back).
- **Scope 6** (`features/join/joined-screen.tsx`, the owner's "Yes, the drop page"): "Go to waiting room" replaces
  You're in, so Back from the waiting room (phone or its own control) lands on Detail without the sheet; the live join
  already replaces (D8).
- **Tests:** `lib/back.test.tsx` (the helpers), the new `features/drop/detail-sheet-back.test.tsx` (the page's search
  params follow the window's URL, as Next's do: phone Back via `history.back()`), `e2e/back.spec.ts` (a real browser:
  every way in, ✕, Forward). `drop-detail.test.tsx` resets the history per test and reads the close from the history;
  `share.test.tsx` reads the open from the URL (both were `router.replace` assertions).
- **Risk:** money (a Back mid-join: the key, the Q6 reset, a 201 after Back), history (no second Detail, Forward),
  security (`back.tsx`: whole-URL writes only). Android's gesture and telebirr's WebView aren't run here (Gaps).
- **Not done (the owner's, plan D6):** the same bug on Me's language and handle sheets, You're in's share sheet, the
  top-up sheets in the waiting room and the room.

## Tests proven
| test | what was broken | result |
|---|---|---|
| `e2e/back.spec.ts` the five Back cases (a card's Join; Detail's join, bid prices, share; Forward) | main's code (`router.replace`) | red, 5 |
| `e2e/back.spec.ts` "closed with ✕, the sheet leaves no entry behind…" | `closeSheet` always in place (no back) | red: one Back lands on `/drop/` |
| `back.test.tsx` "pushSheet: … a fresh state…" | the entry's state copied (Next's `__NA` with it) | red |
| `back.test.tsx` "pushSheet over a sheet replaces it…" | always a push | red |
| `back.test.tsx` "closeSheet on the app's sheet entry goes back…" | always in place | red |
| `back.test.tsx` "stackSheet: … once" | no guard on the app's own entry | red (a second Detail) |
| `detail-sheet-back.test.tsx` "an arriving sheet is stacked over Detail…" | no stacking | red |
| "Back while the re-read is out…" and "Back takes the refusal with the sheet…" | the reset only in `setSheet(null)` | red, 2 |
| "a join in flight keeps its key across a Back and a reopen" | a close that clears the drop's kept key | red |
| "on the sheet's own entry, You're in replaces it…" | `goOn` always a push | red |
| "a 201 that lands after Back closed the sheet still goes on…" | `goOn` stops when not on the sheet's entry | red |
| `e2e/back.spec.ts` scope 6, phone Back and the waiting room's own Back | a push link (today's) | red, 2: Back lands on `/drop/joined/` |
| `joined-screen.test.tsx` "Go to waiting room hands over in place…" | a push link | red |
| `detail-sheet-back.test.tsx` "a double tap on ✕ goes back once…" (D1, SEC1, Q1) | before the `closing` flag | red: two Backs |
| "a close whose Back never lands doesn't lock the page…" (Q1) | the flag blocking opens too | red |
| "a may-have-charged answer that lands after Back…: no move without a tap" (M1) | before the gate (the answer arms the re-read) | red: pushed to You're in |
| "JOIN_CLOSED on the sheet's own entry closes it by one Back…" (M2) | `closeSheet` always in place | red |
| "a live join on the sheet's own entry: the room replaces it…" (Q3) | `goOn` always a push | red |
| `e2e/back.spec.ts` "a link opened first with the sheet…", "a reload on the sheet's entry…" (Q6, S5) | no stacking | red, 2 |

## Self-review
- **Server is right / money:** the join's key stays `useJoin`'s (the page's); a Back changes nothing about the join in
  flight; an unconfirmed join doesn't go on after any close; a 201 still goes on (the server says joined); no amount.
- **Idempotency:** one key per action, kept across a Back and a reopen (tested in MSW's log).
- **Clock, live:** untouched.
- **Static export:** no router config; the history API as Next 16 documents it.
- **Security:** the helpers write whole URLs from `window.location` (never a path from data, F40 SEC2).
- **Copy, screens:** none changed.
- **Docs:** the plan's Files and AC→tests match.

## Automated gate (lean)
| check | result |
|---|---|
| `pnpm check` | typecheck, lint, i18n, format, static export PASS; the miniapp tests PASS except auth's `login-screen` and `code-screen` long-wait tests, which time out (5 s) in the full parallel run under the machine's load (load average ~35: a virtual machine at ~145% CPU and Spotlight indexing, not this task's) and pass alone (`src/features/auth`: 97); this branch doesn't touch auth |
| `pnpm build` + `pnpm size` | PASS: the largest route 284.9 kB gzipped (+0.2 kB: the helpers) |
| `pnpm build:mock` + e2e (back, detail, share, wait-room, drops, live-room) | PASS, 214 (back.spec 32, F58's 9 among them) |

## Final verify (main 90710044 merged in, F54 with it; under the lock; on power; 11 GB free)
| check | result |
|---|---|
| `pnpm verify` | PASS (exit 0), no flaky test (the auth long-wait tests passed with the machine's load down) |
| `pnpm check` | turbo (miniapp 1945), root, i18n, generated types, format, static export |
| size-limit | PASS: every route under 290 kB; the largest 284.8 kB gzipped |
| Playwright | live 100, static 981 (back.spec 34: F58's 11), dev 2 |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1: a real browser: a card's Join → the sheet → Back → Detail without it → Back → where it came from; the same from Detail's Join, bid prices and share | MET | `e2e/back.spec.ts` (a Drops card: Home's build the same link, review S4); plus a link opened first, a reload, Forward |
| 2: ✕ then one Back leaves Detail; join → You're in → Back → Detail without the sheet; join → You're in → Go to waiting room → Back (phone and its own) → Detail without the sheet | MET | `e2e/back.spec.ts` (✕; F40's join and live-join tests kept; scope 6's two journeys); `joined-screen.test.tsx` |
| 3: unit tests: the Q6 reset and the refusal on Back; the key across a Back and a reopen; a 201 after Back | MET | `detail-sheet-back.test.tsx` (11), `lib/back.test.tsx` (the helpers); each red under its break |
| 4: each test seen failing first; `pnpm verify` green; no BLOCKER or MAJOR | MET | Tests proven; the panel below (quality's one MAJOR fixed); the final verify below |

## Screens
None changed (design-match: no markup, class or copy differs; `e2e/screenshots` `detail-prices-en`, `joined-sms-off-am` reviewed).

## Review findings
Panel: money, quality, security, spec, design-match. Quality FAIL on one MAJOR (fixed); the others PASS. The fixes are
proven red then green (Tests proven), not re-reviewed.
| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| Q1 = D1 = SEC1 | quality (design-match, security) | MAJOR | a second close before the first Back lands (a double tap on ✕ or the scrim, ✕ + Escape, Android's forced close) went back twice and left Detail | fixed in 5c9b682f: the sheet shuts at once on a close and a second close goes nowhere until the URL's sheet changes; opens still go, so a Back that never lands can't lock the page |
| D2 | design-match | MINOR (before F58) | a browser-forced close could flash the sheet open again before the popstate | fixed by the same flag (the sheet shuts at once) |
| M1 | money | MINOR | a may-have-charged answer after the sheet closed armed the re-read, which then went on by itself | fixed in 5c9b682f: only while the sheet is open (scope 5 literal); a 201 still goes on (D5) |
| M2, Q3 | money, quality | MINOR | JOIN_CLOSED on the sheet's own entry and the live join's replace untested | fixed in 5c9b682f: both tested |
| Q6, S5 | quality, spec | MINOR | a link opened first and a reload untested in a browser; the stacking tick's comment | fixed in 5c9b682f: two e2e cases; the comment corrected (Detail mounts after Next's patch; the tick is kept as a guard) |
| S5 (b) | spec | MINOR | the waiting room's fallback after the hand-over untested in e2e | not buildable in the mock (no scheduled drop the sample user joined; the mock's state doesn't survive a reload): the waiting room's Back is F40's `useBack("/me/drops/")`, whose fallback `back.test.tsx` covers, and the hand-over doesn't change it (Gaps) |
| Q7, Q8, Q9 | quality | MINOR | the share test's history not reset; `HandOverLink` between You're in's route doc and its function; a `//` assertion always true | fixed in 5c9b682f |
| S1 | spec | MINOR | main took F54's merge (it edits `drop-detail.test.tsx`, `e2e/detail.spec.ts`) | merged; the area unit tests (441) and back/detail/wait-room e2e (122) green together |
| S2, S3, S4 | spec | MINOR | the waiting room still listed as out of scope; the report's missing sections; AC 1's wording | fixed (plan, report) |
| S6 | spec | MINOR | README's F58 row | the PM's board |
| Q2 | quality | MINOR | a sheet entry whose sheet stops being drawn (the drop ends, joined elsewhere) leaves one Back that looks like nothing | follow-up: closing it by itself would race `goOn`'s replace after a 201; needs its own design |
| Q4 | quality | MINOR | the URL-driven test mock is looser than Next's patch (`__NA`, a null popstate) | follow-up |
| Q5 | quality | MINOR | the Back-during-re-read test asserts negatives only | noted: its positive control is `drop-detail.test.tsx`'s "a live join confirmed only by the re-read…" (the room once) |

Notes:
- security: every history write is the whole URL from `window.location` with only `sheet` changed; the marker only on
  entries the app pushed over its own page; no origin can change.
- design-match, security: with a link opened first or a reload, `stackSheet` pushes without a user tap; Chromium's
  history intervention may mark Detail skippable for the browser's own Back (Gaps).

## Gaps
- **Android's back gesture and telebirr's WebView** aren't run here: Playwright's `goBack()` is a traversal; Chrome's
  CloseWatcher turns the gesture into the dialog's `cancel` (→ `onClose` → one Back, guarded); the host's Back is a
  popstate. A device check is the owner's (the staging walk-through).
- **Chromium's history intervention:** on a link opened first or a reload, the stacked entry is pushed with no tap, so
  the browser's own Back might skip Detail there (falling back to today's behaviour). Card arrivals inside the app
  follow a tap.
- **The waiting room's fallback after the hand-over** (S5 b): reasoned, not run in e2e (above).
- **The auth long-wait tests** time out under the machine's load in full parallel runs (F54's verify saw the same);
  they pass alone.

## What changed
- Phone Back closes Detail's sheets (join, bid prices, share) and stays on Detail; Back again leaves it. Every way in
  ends the same (Detail's buttons, a card's Join link, the room, a link opened first, a reload).
- Closing by ✕, the backdrop or Escape goes back too, once (a second tap goes nowhere); after a join You're in or the
  room replaces the sheet's entry.
- A Back mid-join leaves the join as it was: one key, no move by itself after the sheet closed, a 201 still goes on.
- You're in hands over to the waiting room in place, so Back from the waiting room lands on Detail without the sheet.

## Deviations from the design
None (no screen changed).

## Contract requests
None.

## Follow-ups (for the backlog)
- The same Back for Me's language and handle sheets, You're in's share sheet and the top-up sheets in the waiting room
  and the room (plan D6, the owner's call), reusing `pushSheet`/`closeSheet`.
- A sheet entry whose sheet stops being drawn: close it without racing `goOn` (Q2).
- The URL-driven test mock closer to Next's patch (Q4).
- A device check of phone Back on telebirr's WebView and Android's gesture (Gaps).
