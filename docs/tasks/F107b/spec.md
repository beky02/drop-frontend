---
id: F107b
title: "The desktop You're in pop-up (split from F107, 10 Dec 2026): F95's DeskJoinDone and the kit's DeskJoinDoneKit boards"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: A # next after F108 (the owner saw the phone page after a join on staging)
depends_on: [F107, F108]
frames: ["Desktop · Join · you're in", "Desktop · Join · you're in (kit)"]
touches_money: true # the entry paid and the balance after, from the join answer (or a fresh read after a replay)
touches_live: true # Answered 5: the waiting room's clock before the first pong
touches_ui: true
touches_api: false
touches_security: false
owns:
  - docs/tasks/F107b/**
  - apps/miniapp/src/features/join/**
  - apps/miniapp/src/features/drop/drop-detail.tsx # goOn: where a desktop join lands
  - "apps/miniapp/src/features/wait/desktop/** and features/wait/components/start-boxes.tsx: the countdown before the first pong (Answered 5)"
  - "apps/miniapp/src/shell/desktop-pages.ts: `/drop/joined` only, if Answered 4 needs it"
  - "packages/i18n/src/messages/join/**: new strings from the boards"
  - e2e/desktop-join*.spec.ts
  - "packages/i18n/src/messages/wait/**: `wait.connecting` (Answered 5; the lead's scope)"
  - "apps/miniapp/src/features/wait/wait-room.test.tsx, e2e/wait-room.spec.ts, e2e/desktop-wait.spec.ts: the Connecting… state"
  - "apps/miniapp/src/lib/page-messages.ts: `/drop` lists `join.joined` and `join.desk` (plan)"
  - "e2e/desktop-detail.spec.ts: AC8's URL after Pay (plan)"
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

## Answered (the PM, 10 Dec 2026, after the owner saw the phone page on staging after a join)
The owner, on staging at 1440 px: "still after sucessful join the i can see the mobile version". So this task goes next
in lane A, after F108.
1. **One button for every drop:** primary **Go to the waiting room** (today's phone page and F95's board), secondary
   **Back to drops**. The kit board's "See my drops" is the designer's variant, not a rule.
2. **The reminder line:** keep today's lines (an SMS only while drop alerts are on, and only for a join more than
   15 minutes before the start). No new "10 minutes before" promise.
3. **Live joins:** unchanged (into the room with the toast).
4. **`/drop/joined` at 1024 px and wider** (a reload, a direct link): never the phone page. Open the drop page
   (`/drop?code=…`) in its joined state with the "You're in!" pop-up over it. With no join answer after a reload, the chip
   shows the paid entry and a fresh balance read (today's replay rule), never a guessed number.
5. **Also in this task: the waiting room's countdown before the first pong.** On staging the desktop waiting room drew a
   giant "–:––" and "Checking your balance…" until the socket's first pong arrived, which looks broken. While the
   offset is unknown, the desktop clock box (and the phone's start boxes, if they do the same) shows a quiet
   "Connecting…" state in the board's clock box instead of the huge dashes. Still never device time (rule 4). Owns
   `apps/miniapp/src/features/wait/desktop/**` and `features/wait/components/start-boxes.tsx` for this.

## Acceptance criteria (draft)
1. Both boards matched at 1440, 1280 and 1024 px, en and am; `checkScreen()` passes.
2. Money: the chip's paid and balance are the join answer's; after a possibly replayed answer the balance is read again
   (today's rule, unit test); nothing shown before the server's 201.
3. One idempotency key per tap, unchanged; Escape and ✕ close to the drop page, which shows the joined state.
4. Below 1024 px the sheet and `/drop/joined` are unchanged (their e2e specs stay green).
5. Every route stays under the 300 kB gate.
6. (Answered 4, the lead's scope) At 1024 px and wider `/drop/joined?code=` replaces to `/drop?code=…&sheet=joined`; after a
   reload the chip shows the entry from `GET /drops/{id}/me` and a fresh `GET /wallet` read; nothing of the phone page
   draws before the replace (unit test + e2e reload case).
7. (Answered 5) While the server offset is unknown, the desktop clock box and the phone's start boxes show "Connecting…",
   never device time; digits replace it on the first pong (unit tests + screens).
