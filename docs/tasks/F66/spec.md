---
id: F66
title: "All the fixes in one task (the owner, 3 Dec 2026): the QA fixes, the gate's hardening (was F65), the quick-return ticket (was F57d), the flaky tests (was F67)"
status: in_progress # split at the plan: F66a (items 1–6), then F66b (items 7–9) # todo → in_progress → planned → verifying → done | blocked | superseded
lane: A # after F63, before F62 (the PM, 3 Dec 2026: the owner's "All fixes in one task")
depends_on: [F63] # the lane's order only. Lane B's F57c also touches the join and the waiting room: whichever merges second merges main and keeps both
frames: ["V2Auth", "V2Join", "V2Waiting", "E1Confirm", "E3Status", "V2MyDrops"]
touches_money: true # the join's double tap; the refund chip's wording
touches_live: true # the waiting room's offline state; the live client's timers (was F57d)
touches_ui: true
touches_api: false
touches_security: true # privacy rule 9: the user's own number's format
owns:
  - apps/miniapp/src/features/me/** # log out's destination
  - apps/miniapp/src/lib/session-gate.tsx # only if log out's `next` comes from here
  - apps/miniapp/src/features/drop/drop-detail.tsx # the join's double tap → You're in
  - apps/miniapp/src/features/join/** # the same
  - apps/miniapp/src/features/claim/** # E1's phone format and the keyboard; E3's own mask
  - apps/miniapp/src/features/my-drops/** # "refunded" only above ETB 0
  - apps/miniapp/src/features/wait/** # the offline sign
  - e2e/{auth,join,claim,my-drops,wait-room}*.spec.ts
  - apps/miniapp/src/lib/back.tsx # (was F65) SIGN_IN_PAGES shared
  - apps/miniapp/src/lib/{session-gate,back}.test.tsx
  - apps/miniapp/src/features/{bid-log,result}/*.test.tsx # (was F65) the non-player tests
  - packages/live/src/client.ts # (was F57d) re-arm the stale and replace timers on a cadence change
  - packages/live/src/*.test.ts
  - apps/miniapp/src/features/auth/{login-screen,code-screen}.test.tsx # (was F67) fake timers
  - e2e/acceptance*.spec.ts # (was F67)
  - e2e/api-calls*.spec.ts # (was F57d) Home's 20 s return: 0 tickets
  - e2e/live-backend.smoke.ts # (was F65) the liveTicket helper
  - docs/tasks/F66/**
---
# F66 — All the fixes in one task

The owner, 3 Dec 2026, asked "All fixes in one task". This task is the QA fixes (1–5 below) plus three tasks folded in:
F65 (6), F57d (7) and F67 (8). Their specs stay for their detail and are marked superseded.

**Read first:** the QA report (PM's gap hunt, 3 Dec 2026: QA1–QA3 and its notes, below); `docs/handoff/03-flows.md` §1b
and §3; `docs/handoff/02-rules.md` §12–§13; CLAUDE.md rule 9; BACKLOG §4 "From F59" (the ETB 0 chip); F43/F43b (the
connection-loss states).

## Scope
1. **QA1 (MAJOR): log out leaves a `next`.** Today Log out goes to `/welcome/?next=%2Fme%2F`, so the next sign-in, a
   new account included, lands on Me instead of Home (03-flows §1b: "Create account → Home (first visit)"; an existing
   account → Home). Log out goes to plain `/welcome`. A `next` only comes from a link or a protected page the user
   opened.
2. **QA2: a double-tapped "Pay ETB 10 & join".** One charge (one key, as today), but You're in is skipped, the user lands
   in the waiting room, and Back goes to `/drop/?code=…&sheet=join`. With one tap the flow is right. A double tap must
   behave like one tap: You're in, then Back → Detail without the sheet (F58's history rule).
3. **QA3: the claim's own number.**
   - E1's phone field shows the user's own number grouped (`912 345 142` after `+251`), as E2 already does (02-rules §12).
   - With the keyboard open (a 360 × 460 viewport), Confirm stays reachable: it scrolls into view or the bar sits above
     the keyboard.
   - E3 (Prize status, the user's own screen) shows their number the own-screen way (`… 142`, `Me.phoneMaskedOwn`'s
     format; rule 9, 02-rules §13), not the masked-for-others way (`+251 9•• ••• •42`).
4. **"Cancelled · refunded" only above ETB 0** (F59 M3, BACKLOG §4): My drops says "refunded" only when money came back.
   Otherwise "Cancelled". The existing approved lines are used; no new copy unless a line is missing (then a draft via
   the PM).
5. **The waiting room's offline sign:** QA saw no sign after 4 s offline, while the live room shows "Reconnecting… your
   bids are safe". Check against F43/F43b's rule for the waiting room (the clock freezes and dims; the offline banner when
   the device is offline). Fix it if it's missing; record it if it's only slower by design.

6. **(was F65) The gate fails closed on encoded and dot segments.** `/practice/..%2Fme/` and the like are protected.
   Add the route table test over every route in `ROUTES`, the extra `next` cases in `isInAppPath`'s tests, and
   `SIGN_IN_PAGES` shared with `back.tsx` if it removes a duplicate. Add the non-player result and bid-log tests of a
   finished drop (both public, O5) and the smoke's `liveTicket` helper (waits out the 30-a-minute ticket limit). F60's
   branch `task/F60-sign-in-first` (b8d5bbd5) has these: cherry-pick or rebuild. Detail: `docs/tasks/F65/spec.md`.
7. **(was F57d) No ticket on a return under 30 s.** The live client re-arms its stale and replace timers when the ping
   cadence changes, so a quiet socket survives a short hide. A socket that stops answering is still replaced after
   `pongsMissedDead`. Detail: `docs/tasks/F57d/spec.md`.
8. **(was F67) Tests that don't flake under load.** Fake timers for the sign-in tests' long waits; the acceptance journey
   drives the sim's clock instead of waiting 150 s of real time; the claim screens wait on state, not time.
   `flake-triager` before and after. Detail: `docs/tasks/F67/spec.md`.

9. **A drop's start and status aren't static** (drop-backend's PM, 3 Dec 2026, from F64's smoke):
   - F57b keeps `GET /drops/{id}` for 10 min as "the static part", but `startAt`, `postponedFromStartAt` and `status`
     change;
   - a Detail opened within B31's ≤ 5 s shared window after a postpone keeps the old start for those 10 min, because its
     lifecycle-only socket never sees a move that already happened;
   - fix: a non-final drop's read gets the drop lists' lifetime (60 s; a final drop's stays forever);
   - drop the cached drop on the socket's `postponed`, `started`, `closed` and `cancelled` (check what exists and fill
     the gaps), and whenever another read (waiting room, My drops, the lists) shows a different `startAt` or status for
     it;
   - the server side (evicting its shared copy on an admin change) is drop-backend's, after F64's contract request.

Out:
- The owner's open questions from the QA (product specs in Amharic come from the API; Winners search by nickname).
- Phase 2.

## Acceptance criteria
1. Tests, each seen failing first:
   - log out then sign in lands on Home;
   - a double-tapped join shows You're in and Back lands on Detail without the sheet, with one registration request;
   - E1's number is grouped;
   - E3 shows the own-screen format;
   - an ETB 0 cancel says "Cancelled", not "refunded";
   - the waiting room shows its offline state (or the report says why not);
   - encoded and dot segments are protected, and the route table test covers every route;
   - a quiet socket hidden for 20 s isn't replaced, and Home's 20 s return makes 0 calls (the ticket included);
   - the named flaky tests pass 10/10 alone and 10/10 with `--workers=4`;
   - a Detail read just before a postpone shows the new start once the socket's `postponed`, or another read's newer
     `startAt`, arrives, and a non-final drop's read is re-read past 60 s.
2. `checkScreen()` on the changed screens in en and am; `pnpm verify` green; no BLOCKER or MAJOR open. Reviewers:
   money, live-clock, security, quality, spec, design-match.

## Notes
- Size L (~4–5 h; the owner's call to keep it as one task). Split at the plan only if it passes ~6 h, and say so. Screenshots of the QA run: the PM's scratchpad `qa/shots/` (j1-12, j2en-04/05, j2en-13, cl-06,
  j2en-07).
