---
id: F107b
title: "The desktop You're in pop-up (split from F107, 10 Dec 2026): F95's DeskJoinDone and the kit's DeskJoinDoneKit boards"
status: todo # todo → in_progress → planned → verifying → done | blocked | superseded
lane: B
depends_on: [F107]
frames: ["Desktop · Join · you're in", "Desktop · Join · you're in (kit)"]
touches_money: true # the entry paid and the balance after, from the join answer (or a fresh read after a replay)
touches_live: false
touches_ui: true
touches_api: false
touches_security: false
owns:
  - docs/tasks/F107b/**
  - apps/miniapp/src/features/join/**
  - apps/miniapp/src/features/drop/drop-detail.tsx # goOn: where a desktop join lands
  - "packages/i18n/src/messages/join/**: new strings from the boards"
  - e2e/desktop-join*.spec.ts
---
# F107b — The desktop You're in pop-up

**Split from F107** (its scope 3) on the lead's scope and F107's plan S1, 10 Dec 2026.

**Read first:** `docs/tasks/F107b/design/DkJoin.dc.html` (`step="done"`, `drop="kit"`), `DeskJoinDoneKitEN.png` /
`DeskJoinDoneKit.png`; F95's `docs/tasks/F95/design/DeskJoinDoneEN.png` (the same step for a single product); F95's
plan C10; `features/join/joined-screen.tsx` (today's You're in page and its money rules: the join answer's numbers, a
fresh balance read after a possibly replayed answer, the double-tap hold).

## Why it is its own task
F95 built no done step inside the desktop join pop-up: a join lands on `/drop/joined`, the phone page in the 480 px
column on desktop (F95 plan C10). The boards draw "You're in!" as the pop-up's last step over the drop page. Building it
means a new step that carries `joined-screen.tsx`'s money rules, for every drop (a kit-only step would split joins into
two flows), and sized F107 past the owner's ~4 h line.

## Goal
At 1024 px and wider a successful join shows the boards' "You're in!" step in the pop-up over the drop page: the check,
the title, "<name> · <when>", today's reminder line, the chip "Paid ETB X · balance ETB Y" (the join answer's numbers),
the primary button and "Back to drops". Below 1024 px nothing changes (the sheet, then `/drop/joined`).

## Open questions for the PM / owner (answer before the plan)
1. **The kit board's button** is "See my drops" (to My drops); F95's single-product board's is "Go to the waiting room".
   Is the difference about kits, or about a drop that starts days away? Or one button for every drop?
2. **The reminder line**: the boards promise "We'll remind you 10 minutes before it starts." Today's page promises an
   SMS only while drop alerts are on (and only for a join more than 15 minutes before the start). Keep today's lines
   (F107's spec said so)?
3. **Live joins** land in the room with the toast today: unchanged?
4. `/drop/joined` on desktop (a reload, a direct link): keep the phone page in the column, or draw the pop-up over an
   empty desktop page?

## Acceptance criteria (draft)
1. Both boards matched at 1440, 1280 and 1024 px, en and am; `checkScreen()` passes.
2. Money: the chip's paid and balance are the join answer's; after a possibly replayed answer the balance is read again
   (today's rule, unit test); nothing shown before the server's 201.
3. One idempotency key per tap, unchanged; Escape and ✕ close to the drop page, which shows the joined state.
4. Below 1024 px the sheet and `/drop/joined` are unchanged (their e2e specs stay green).
5. Every route stays under the 300 kB gate.
