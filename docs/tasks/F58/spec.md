---
id: F58
title: "Phone Back closes Detail's sheets (join, bid prices, share) instead of leaving Detail; Back from the waiting room after a join lands on Detail"
status: in_progress # todo → in_progress → planned → verifying → done | blocked | superseded
lane: A # the owner, 3 Dec 2026; lane B has F54
depends_on: []
frames: ["V2Detail", "V2Join"]
touches_money: true # the join sheet: closing it must never lose or repeat a join (one key per action, rule 5)
touches_live: false
touches_ui: true # no new copy; what Back does
touches_api: false
touches_security: true # lib/back.tsx's history helpers (the lead, at the plan: F40's SEC1/SEC2 were there)
owns:
  - apps/miniapp/src/features/drop/drop-detail.tsx # setSheet, goOn
  - apps/miniapp/src/features/drop/drop-detail.test.tsx # F54 also touches this file (tests only): merge main first
  - apps/miniapp/src/lib/back.tsx # dropSheetFromUrl, if its job changes
  - apps/miniapp/src/features/join/joined-screen.tsx # Go to waiting room (scope 6)
  - apps/miniapp/src/features/join/joined-screen.test.tsx
  - apps/miniapp/src/lib/back.test.tsx
  - e2e/back*.spec.ts # the real browser's Back
  - apps/miniapp/src/features/drop/detail-sheet-back.test.tsx # new: Detail with Back driving the URL (the plan: kept apart from F54's edits)
  - apps/miniapp/src/features/share/share.test.tsx # its "opens the sheet" check read router.replace (a test edit only)
  - docs/tasks/F58/**
---
# F58 — Phone Back closes Detail's sheets

**Read first:** `features/drop/drop-detail.tsx` (`setSheet`: `router.replace` with `?sheet=`; `goOn`:
`dropSheetFromUrl()` then `router.push`); `lib/back.tsx` (F40: the in-app history record, `useBack`, `dropSheetFromUrl`);
F40's spec and report (why the sheet leaves the URL before You're in); the cards' Join links (`drop-card-action.ts`,
My drops, bid log: `/drop/?code=…&sheet=join`).

## Goal
The owner, 3 Dec 2026, on the staging walk-through: with the join sheet open, phone Back leaves Detail. The sheet is
put in the URL with `router.replace`, so no history entry sits under it. The owner: "Yes, close the sheet". On Android
(telebirr's WebView) Back is the hardware button, and people expect it to close what's on top.

## Scope
1. **Back with a sheet open closes the sheet and stays on Detail**, for the join sheet, bid prices and share. Back again
   leaves Detail as today.
2. **Every way in:** the sheet opened from Detail's own buttons, and Detail reached by a card's Join link
   (`?sheet=join`, from Home, Drops, My drops, the bid log). Both end as "Detail without the sheet, then the sheet on
   top", so Back closes it. A reload with `?sheet=` open may stay as it is today if making it fit costs more than it's
   worth: say so in the plan.
3. **Closing with ✕, the backdrop or Escape** gives the same history as Back (no extra Detail entry left behind, so one
   Back after closing still leaves Detail).
4. **After a join**, You're in (or the live room) replaces the sheet's entry: Back from You're in lands on Detail without
   the sheet (F40's rule kept), never on the sheet and never on a second Detail.
5. **Money stays safe:** closing the sheet by Back mid-join changes nothing about the join in flight. One key per
   action, its retry reuses it, and an unconfirmed join doesn't go on by itself after the sheet closes (review Q6: the
   reset that `setSheet(null)` does today must also happen when Back closes the sheet).
6. **Back from the waiting room after a join lands on Detail, not You're in** (the owner, 3 Dec 2026: "Yes, the drop
   page"). Today: Detail → join → You're in → Go to waiting room → Back → You're in. Wanted: … → Back → Detail (without
   the sheet). The likely fix is that You're in hands over to the waiting room in place (replace), so You're in leaves
   history once the user moves on. The waiting room's own Back control and phone Back must agree. Its fallback
   (`/me/drops/`, when there's no history, e.g. opened from a link) stays. The same for a live join: the room after
   the join toast, if it shows the same pattern.

Out:
- Other screens' sheets (the room opens none; Me's sheets) unless the plan finds the same bug: list them for the owner.
- New copy.

## Acceptance criteria
1. A Playwright test in a real browser (mock build, en): Home card → Join → the sheet → `page.goBack()` → Detail with no
   sheet → `page.goBack()` → Home. The same from Detail's own Join button, and for bid prices and share.
2. ✕ then Back leaves Detail in one step; join → You're in → Back → Detail without the sheet; join → You're in → Go to
   waiting room → Back (phone and the screen's own) → Detail without the sheet.
3. Unit tests: the Q6 reset (and the refusal cleared) when Back closes the join sheet; a join in flight keeps its key
   across a Back and a reopen; a 201 after Back closed the sheet still leaves Detail under You're in.
4. Each test seen failing first; `pnpm verify` green; no BLOCKER or MAJOR open. Reviewers: quality, spec, money,
   design-match.

## Notes
- Size S (~1.5 h with scope 6).
- Next.js 16 keeps `useSearchParams` in step with `window.history.pushState`/`replaceState`, and F40's record patches
  both. Either the router or the history API can carry the sheet: the plan picks one and says why.
