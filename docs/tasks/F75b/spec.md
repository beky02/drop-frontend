---
id: F75b
title: "API calls at 10,000 players, part 2 (around the drop): Home, the lists and navigation read each thing once, private reads only on a user action, a return or a missing number, no ticket for an ended drop"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: B # beside F75 on lane A; no shared files (the PM, 4 Dec 2026)
depends_on: [F62]
frames: []
touches_money: true # the wallet's reads (F57's "read here" rule must still hold)
touches_live: true # Home's live cards' tickets
touches_ui: false # nothing a user sees changes
touches_api: true
touches_security: false
owns:
  - docs/tasks/F75b/**
  - apps/miniapp/src/features/home/**
  - apps/miniapp/src/features/drops/** # the lists and live-slots.tsx (Home's live cards)
  - apps/miniapp/src/features/me/**
  - packages/api/src/queries/me.ts
  - packages/api/src/queries/wallet.ts
  - packages/api/src/queries/config.ts
  - packages/api/src/queries/winners.ts
  - packages/api/src/query-client.ts
  - e2e/api-calls.spec.ts
  - apps/miniapp/src/features/drop/** # Detail: no REST read to confirm an end (review §4.5)
  - apps/miniapp/src/features/join/** # You're in: the same
  - apps/miniapp/src/features/my-drops/** # the same; one key for My drops
  - apps/miniapp/src/shell/** # the bell re-reads the wallet only for money notices (review §4.6)
  - "not F75's: lib/live.tsx, the room, the waiting room, the result page, queries/drops.ts, bids.ts, join.ts (lane A)"
---
# F75b — API calls at 10,000 players, part 2: around the drop

**Read first:** [F75](../F75/spec.md) (why: the owner's 10,000 players, and the shared moments) and its evidence
`docs/tasks/F75/staging-run-2026-12-04.txt`; the owner's rules (API calls only when needed, 2 Dec; server numbers, not
re-reads, 3 Dec); F57's "read here" rule (`apps/miniapp/src/lib/use-read-here.ts`); `e2e/api-calls.spec.ts`; the
contract's shared-cache lines (public reads carry `s-maxage` 5–10 s, `/config` `max-age=60` with an ETag).

## What the run showed (around the rooms)
- **Leaving a room for the lists, then the other room (48 s): 15 reads.** The wallet 4 times (two 0.3 s apart), My drops
  and the drop list twice each within 6 s, plus me, winners, by-code, drop, drop/me and config.
- **Home, then each result twice (28 s):** the lists twice again, and Home's live card took a ticket and opened a socket
  for the drop that had ended 50 s before, then closed it 0.5 s later. A ticket costs (30 a minute per user), and at
  10,000 players every wasted one is 10,000.
- Config was read 4 times in 21 min, each past its 5 min lifetime. Its answer is `max-age=60` with an ETag and rarely
  changes.

## Scope
1. **One read per thing per navigation.** Find why the wallet was read 4 times in 41 s and the lists twice in 6 s (two
   observers with different lifetimes, an invalidation followed by a mount, or keys that differ) and share them.
2. **Private reads (me, wallet, My drops) only on a user action, a return to the app, or a missing number.** Never on a
   timer and never at a shared moment. Each answer that carries a number (a bid's, a join's, a `you`) patches the cache
   (the owner's 3 Dec rule); F57's money copy still reads its own answer since its page opened.
3. **Config:** a lifetime that fits what it is (it rarely changes; the server says `max-age=60` with an ETag). Pick it
   in the plan, with why.
4. **Home's live cards:** no ticket for a drop that the cache or an event already says has ended, or that isn't live and
   on screen. If the list is stale, the card waits for the list's answer before taking a ticket.
5. `e2e/api-calls.spec.ts`: per-flow budgets, each red on today's code: leave a room for the lists and come back (each read
   ≤ 1), Home with a just-ended drop (0 tickets), Home → Drops → Home within a minute (0 repeat reads), a long session (no
   private read without an action or a return).
6. Out: the room, the waiting room, the result page and `lib/live.tsx` (F75). If the 20:14:30 burst's cause turns out to
   be in these files, lane A hands it over.

## From the architecture review (4 Dec 2026, `../F75/architecture-review.md`): binding on this task
- **R5. No REST read to confirm an end** (review §4.5): Detail and You're in stop re-reading the drop and drop/me after an
  end event (`drop-detail.tsx:207-233`, `joined-screen.tsx:258-268`); Home's cards and My drops stop re-reading both lists
  (`drop-card.tsx:117-121`, `my-drops-screen.tsx:519-523`). The event's facts are written by F75's one writer.
- **R6. The bell re-reads the wallet only for money notices** (§4.6, `shell/use-shell-data.ts:31-38`).
- **Duplicates** (§2e): My drops under one key, not two; `/me` with one rule for the bell and the screens; the three
  "read here" copies become `use-read-here.ts`'s one (`wait-screen.tsx:146`, `joined-screen.tsx:127`: F75 owns the
  waiting room, so agree the change with lane A).
- **Lifetimes that expire together** (§2b): don't let config and `/me` run out for everyone at the start; read config once
  per app open, and `/me` once a session plus the bell on return, jittered.
- **Scope 2's patching** calls F75's writer, `writeUserNumbers` in `apps/miniapp/src/lib/user-numbers.ts`; it doesn't build a second one.
- **R8. Cache classes for this task's reads** (review §5, the PM's decision of 5 Dec): config **once per app open**
  (re-read only on `FLAG_OFF` or `CONSENT_REQUIRED`); `/me` **once a session** plus the player's own writes and the bell
  on return, jittered; the lists and winners keep today's lifetimes but are patched by events, never re-read because of
  one; the ledger, notifications, awards and My drops are read when their screen opens. No persistence across app opens.
- Not here: the socket's lifetime and Home's cards' hide rule (F76).

## Acceptance criteria
1. The budgets in 5 hold, each proven red then green.
2. Every money number on screen still comes from an answer read since its page opened, a bid or join answer, or a `you`
   (F57; money-reviewer).
3. `pnpm verify` green; the smoke (API, money); no route grows past its gate.

## Notes
- Size M (~3 h). Reviewers: spec-verifier, quality-reviewer, money-reviewer; live-clock-reviewer for the live cards.
- Server-side scale (the socket's fan-out to 10,000, tickets, bid writes, an edge cache in front of the production API so
  `s-maxage` is honoured, a load test) is drop-backend's; the PM raised it with their PM on 4 Dec 2026.
