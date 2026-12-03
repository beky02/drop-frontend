# F58 plan: phone Back closes Detail's sheets

auto-approved (chain mode, lane A; the PM, 3 Dec 2026: "Run `/task F58 auto`"; the owner: "Yes, close the sheet").
Branch `task/F58-back-closes-sheets` from local main 983108ce. When green with no BLOCKER or MAJOR, merged into local
main (the PM's word, never pushed).

## Understanding
Detail's sheets (join, bid prices, share) sit in the URL as `?sheet=` written with `router.replace`, so no history entry
lies under them and phone Back leaves Detail. Each sheet becomes its own entry over Detail without it: Back closes the
sheet, Back again leaves Detail. Every way in ends the same (Detail's buttons, a card's Join link, the room's live join,
a reload, a deep link); closing by ✕, backdrop or Escape gives the same history as Back; after a join You're in (or the
room) replaces the sheet's entry; and the join in flight is untouched by a Back (its key, its Q6 reset).

## Doc conflicts and decisions
- **D1 The history API, not the router (the spec's note):** the sheet's entry needs a marker ("a sheet the app put over
  its page"), so closing knows to go back rather than leave a second Detail. `router.push` can't carry state; a native
  `pushState` can, Next 16 keeps `useSearchParams` in step with it (its docs, "Native History API"), and F40's record
  counts it. Next's patch treats a state that carries its own `__NA` as its internal write and skips the sync, so the
  helpers pass a fresh state (`{ __dropSheet: true }`), never a copy. Next's traverse and restore actions keep a custom
  state (`preserveCustomHistoryState: true`), so the marker survives Next's own writes, a Back and a Forward.
- **D2 Arrivals are stacked:** a sheet in the URL on an entry without the marker (a card's Join link, the room's replace,
  a reload of an old entry, a deep link) becomes "Detail without it" (a replace) then "the sheet on top" (a push). A
  reload of a marked entry keeps it (the browser keeps the state): no second Detail. The stacking waits a tick
  (`setTimeout`): on a first load Next installs its history patch in an ancestor's effect, after Detail's own. Only a
  sheet Detail actually draws is stacked (`?sheet=join` on a drop you can't join stays a URL with nothing open, as today).
- **D3 Closing:** ✕, backdrop, Escape and the JOIN_CLOSED answer go back when the entry is a marked sheet (Android's
  back gesture fires the dialog's `cancel`, which lands here too); an unmarked one (none after D2) leaves the URL in place.
- **D4 The Q6 reset on any close:** `unconfirmed` and the refusal are reset when the sheet leaves, whatever closed it (a
  Back never calls `onClose`), adjusted during render so no committed render has a closed sheet with an unconfirmed join.
- **D5 After a join:** on a marked sheet entry, You're in or the room *replaces* it (Back lands on Detail without the
  sheet, F40's rule, never a second Detail); a 201 that arrives after a Back closed the sheet goes on from Detail by a push
  (as ✕ today: the user paid, the server says so; the join in flight is unchanged).
- **D6 Out, for the owner (the lead's list):** the same bug elsewhere: Me's language and handle sheets, You're in's share
  sheet (`router.replace`), the top-up sheet in the waiting room and the room (local state, no URL); not checked: limits,
  break, Help's report, practice. One follow-up could reuse F58's helpers.
- **D8 Scope 6 (the owner, 3 Dec 2026: "Yes, the drop page"; added after the plan):** You're in's "Go to waiting room"
  replaces You're in (a `replace` link), so Back from the waiting room — phone Back and its own control, which goes
  back when the entry behind is in-app (F40) — lands on Detail without the sheet; its fallback (`/me/drops/`) stays.
  A live join goes straight to the room (it replaces the sheet's entry), and You're in already replaces itself with the
  room when the drop starts: no second pattern. "See other drops" stays a push (not in the ask).
- **D7 Owns:** a new `features/drop/detail-sheet-back.test.tsx` (Back driving the URL; apart from F54's edits to
  `drop-detail.test.tsx`), and `features/share/share.test.tsx` (its open check read `router.replace`). `touches_security`
  is true (`lib/back.tsx`): security joins the panel.

## Design
- `lib/back.tsx`: `onSheetEntry()`, `pushSheet(name)` (a push, or a replace when a sheet is already on top),
  `closeSheet()` (back from a marked entry, else the sheet leaves the URL in place), `stackSheet()` (D2).
- `features/drop/drop-detail.tsx`: `setSheet` → `pushSheet` / `closeSheet`; the stacking effect (D2); the reset on any
  close (D4); `goOn` replaces on a marked entry, else today's `dropSheetFromUrl()` + push (D5).
- No copy, no API, no money amount; the join's key stays `useJoin`'s (the page's).

## Screens and states
No screen changes (what Back does): the sheets look as they do.

## Files
- `apps/miniapp/src/lib/back.tsx`, `back.test.tsx`: the helpers and their tests.
- `apps/miniapp/src/features/drop/drop-detail.tsx`: the wiring.
- `apps/miniapp/src/features/drop/detail-sheet-back.test.tsx` (new), `drop-detail.test.tsx`: the unit tests (AC 3); the
  JOIN_CLOSED test reads the history, not `router.replace`.
- `apps/miniapp/src/features/share/share.test.tsx`: the open check.
- `e2e/back.spec.ts`: AC 1, AC 2 (scope 6's journey too).
- `apps/miniapp/src/features/join/joined-screen.tsx`, `joined-screen.test.tsx`: the hand-over (D8).

## Acceptance criteria → tests
| AC | test | proof |
|---|---|---|
| 1 | `e2e/back.spec.ts` "a card's Join → the sheet → Back → Detail without it → Back → Drops" (a Drops card: Home's cards build the same `cardHref(…, { sheet: "join" })`, spec review S4); "Detail's Join, bid prices, share: each Back closes the sheet, the next leaves Detail" | red on main's code (Back leaves Detail with the sheet) |
| 2 | `e2e/back.spec.ts` "✕ then one Back leaves Detail"; F40's "after a join, Back from You're in lands on Detail without the join sheet" kept | red with ✕ replacing instead of going back (two Backs) |
| 2 | `e2e/back.spec.ts` "join → You're in → Go to waiting room → phone Back / the waiting room's own Back → Detail without the sheet"; `joined-screen.test.tsx` "Go to waiting room hands over in place…" | red with a push link (Back lands on You're in) |
| 3 | `detail-sheet-back.test.tsx`: the Q6 reset and the refusal cleared on Back; the key across Back and reopen; a 201 after Back still goes on | red with the reset only in `setSheet(null)`; red with a new key per open |
| 3 | `back.test.tsx`: the helpers (a fresh state, the marker, stacking once, closing back or in place, switching sheets) | red per helper break |
| 4 | the lean gate, the panel (quality, spec, money, design-match, security), the final `pnpm verify` | — |

## Risks
- Money: a Back mid-join must not repeat or lose the join (the key is the page's; the reset on any close; a 201 still
  goes on) — unit tests; money reviewer.
- History: a second Detail, a sheet that reopens on Forward, a loop — e2e in a real browser; Android's gesture and
  telebirr's WebView aren't testable here (Gaps).
- Security: the helpers write URLs from `window.location` only (never a path from data, F40 SEC2).

## Out of scope
D6's other sheets; new copy. (The waiting room's Back is scope 6, done: D8.)

## Sub-tasks
None.
