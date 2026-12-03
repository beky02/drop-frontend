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
  top-up sheets in the waiting room and the room; the waiting room's Back.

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
