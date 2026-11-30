---
id: F12b
title: "Devices, telebirr UAT and the real-backend journeys"
status: todo # todo → in_progress → planned → verifying → done | blocked | superseded
depends_on: [F12a, F12c, F12e, F12f] # not F11: the mini-app ships first (the owner, 29 Nov 2026); drops come from drop-backend's seed, not the admin
frames: ["all"]
touches_money: true
touches_live: true
touches_ui: true
touches_api: true
touches_security: true
---
# F12b — Devices, telebirr UAT and the real-backend journeys

**Depends on:** F11 (the admin), F12a (the re-review)  
**Read first:** docs/tasks/F12/spec.md (the parent: its scope and device notes), F36's report (what it covered)

## Scope
- Full journeys against a local drop-backend (not mocks): join → top-up → bid → win → claim; joining while live
  (ADR-F10); a cancelled drop's refunds. Paid bids only (ADR-F09).
- telebirr UAT on real devices; Amharic on a real Android and iPhone; low-end Android profiling (4× CPU, slow 3G:
  TTI < 4 s, live room input-to-spinner < 100 ms); Lighthouse CI; a manual screen-reader pass of the live room.
- The parent's device notes: F05c (HTTP/2, the WebView honouring a ticket abort), F05d (`SESSION_TIMING` under
  telebirr's prompt), F05e (SEC5, L4, N2, SEC7, C7, `performance.now()` while asleep).
- nginx: a syntax test on a real nginx for `deploy/nginx/miniapp.conf`, and its CSP (F36 SEC1's follow-up).
- BACKLOG's F12 rows (`api-mode check --expect live`, the https base); whatever F12a leaves of the parent's two
  hand-over notes (F02e: focus after a remount, SEC-E2).

Out: what F36 covered (axe in every `checkScreen()`, no TODO(am) in shipped messages, the copy and banned-words read,
reduced motion, the 290 KB size-limit, `e2e/acceptance.spec.ts` on the fake server, the nginx `try_files` config).

## Acceptance criteria
1. Budgets met on a low-end Android (size-limit and a Lighthouse CI report attached).
2. The journeys green against the real backend; the telebirr UAT run recorded.
3. Each device note answered (fixed, or recorded as the device's behaviour).

## Notes
- **Split again (the PM, 30 Nov 2026):** F12e takes what a laptop can prove (the real-backend journeys, the budgets
  under a low-end profile, `nginx -t` and the release checks in scripts); F12b keeps what needs a real device or
  telebirr, and F12e trims this scope when it lands.
- Split from F12 at its plan (29 Nov 2026). F14 left out of `depends_on`: deferred and superseded by V2.
