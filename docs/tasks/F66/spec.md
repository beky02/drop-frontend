---
id: F66
title: "QA fixes (3 Dec 2026): log out → Welcome without a `next`; a double-tapped join keeps You're in and clean history; the claim's own number; the ETB 0 refund chip; the waiting room's offline sign"
status: todo # todo → in_progress → planned → verifying → done | blocked | superseded
lane: B # after F57c (the PM, 3 Dec 2026)
depends_on: [F57c] # the lane's order only (F57c touches the join and the waiting room)
frames: ["V2Auth", "V2Join", "V2Waiting", "E1Confirm", "E3Status", "V2MyDrops"]
touches_money: true # the join's double tap; the refund chip's wording
touches_live: true # the waiting room's offline state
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
  - docs/tasks/F66/**
---
# F66 — QA fixes from the 3 Dec walk-through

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
   - the waiting room shows its offline state (or the report says why not).
2. `checkScreen()` on the changed screens in en and am; `pnpm verify` green; no BLOCKER or MAJOR open. Reviewers:
   money, live-clock, security, quality, spec, design-match.

## Notes
- Size M (~1.5–2 h). Screenshots of the QA run: the PM's scratchpad `qa/shots/` (j1-12, j2en-04/05, j2en-13, cl-06,
  j2en-07).
