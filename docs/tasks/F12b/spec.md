---
id: F12b
title: "Devices and telebirr UAT"
status: todo # todo → in_progress → planned → verifying → done | blocked | superseded
depends_on: [F12a, F12c, F12e, F12f] # not F11: the mini-app ships first (the owner, 29 Nov 2026); drops come from drop-backend's seed, not the admin
frames: ["all"]
touches_money: true
touches_live: true
touches_ui: true
touches_api: true
touches_security: true
---
# F12b — Devices and telebirr UAT

**Depends on:** F12a, F12c, F12e (not F11: the mini-app ships first)  
**Read first:** docs/tasks/F12/spec.md (the parent: its scope and device notes), F36's report (what it covered)

## Scope
What a laptop can prove is F12e's: the real-backend journeys, the budgets under a low-end profile, `nginx -t` and the
release checks in scripts (`pnpm smoke`, `pnpm budgets`, `pnpm predeploy`, `pnpm build:release`). F12b keeps what needs
a real device or telebirr:
- telebirr UAT on real devices (sign-in through telebirr's bridge and, once phase 2 turns them on, its top-ups).
- Amharic on a real Android and iPhone.
- The budgets on a real low-end Android (TTI < 4 s, the live room's input-to-spinner < 100 ms), beside F12e's numbers
  from the laptop's profile.
- The live room on the real backend over `wss:` (staging, or drop-backend's dev gateway once it serves `wss:`): F12e's
  smoke bids through the API, because a live build takes only `wss:` tickets (F12d SEC2). It needs no device: once drop-backend's dev gateway serves `wss:`, F12e's smoke can take it back (the PM, 30 Nov).
- A manual screen-reader pass of the live room.
- The parent's device notes: F05c (HTTP/2, the WebView honouring a ticket abort), F05d (`SESSION_TIMING` under
  telebirr's prompt), F05e (SEC5, L4, N2, SEC7, C7, `performance.now()` while asleep).
- Whatever F12a leaves of the parent's two hand-over notes (F02e: focus after a remount, SEC-E2).

Out: what F36 covered (axe in every `checkScreen()`, no TODO(am) in shipped messages, the copy and banned-words read,
reduced motion, the 290 KB size-limit, `e2e/acceptance.spec.ts` on the fake server, the nginx `try_files` config), and
what F12e covered (above).

## Acceptance criteria
1. Budgets met on a real low-end Android, recorded beside F12e's laptop numbers.
2. The telebirr UAT run recorded; the live room proven on the real backend over `wss:`.
3. Each device note answered (fixed, or recorded as the device's behaviour).

## Notes
- **Split again (the PM, 30 Nov 2026):** F12e takes what a laptop can prove (the real-backend journeys, the budgets
  under a low-end profile, `nginx -t` and the release checks in scripts); F12b keeps what needs a real device or
  telebirr, and F12e trims this scope when it lands.
- Split from F12 at its plan (29 Nov 2026). F14 left out of `depends_on`: deferred and superseded by V2.
