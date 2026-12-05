---
id: F80
title: "V3 Home, part 3: the signed-in Home's top — the greeting, the Next up card (outbid, leading, claim, waiting, join; no starter), Get started in 2 steps, and Your drops as small cards"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: B
depends_on: [F77, F79]
frames: ["V3 Home (Next up outbid)", "V3 Home · first visit (starter drop)"]
touches_money: true # "Bid back · ETB X", "spent ETB X of Y", "Join · ETB X": the server's numbers only
touches_live: true # the Next up clock, phase line and outbid/leading from the room's `you`
touches_ui: true
touches_api: false # no new reads
touches_security: false
owns:
  - docs/tasks/F80/**
  - apps/miniapp/src/features/home/signed-in-home.tsx
  - apps/miniapp/src/features/home/next-up/** # new
  - apps/miniapp/src/features/home/greeting* # new
  - apps/miniapp/src/features/home/get-started*
  - apps/miniapp/src/features/home/your-drops*
  - apps/miniapp/src/features/home/shows-get-started.ts
  - packages/i18n/src/messages/home/** # its own keys only (F78 adds the hero's)
  - e2e/home-signed-in*.spec.ts
---
# F80 — V3 Home, part 3: the signed-in Home's top

**Read first:**
- `docs/v3/plan.md`, especially "Owner calls" (no starter drop);
- the handoff's `FRONTEND.md` §4 (items 1–5) and `BACKEND.md` §5 (Next up's order);
- `strings/*.json` `home`;
- the screens `Home (Next up outbid).png` and `Home · first visit (starter drop).png`. The latter shows the starter
  card, which isn't built here;
- `docs/tasks/F77/report.md` (its cards, `small-card.tsx`, `signed-in-home.tsx`, and its follow-ups).

## Goal
A signed-in player opening DROP sees:
- a greeting;
- one Next up card with the single most useful step, live while it matters;
- on a first visit, Get started;
- their own drops as small sideways cards;
- then F77's Starting soon and winners.

It all comes from what Home already reads and follows.

## Scope
1. **Greeting:**
   - "Good morning / afternoon / evening, {handle}" by the device's time;
   - sub-line: "N drop(s) live · you're in N more", from the live list and `/me/drops?tab=active`;
   - first visit: "Welcome to DROP. Here's a good first step.".
2. **Next up** (one card in F77's card style). The first match in this order (V3-2's default, BACKEND §5):
   1. **outbid:** a LIVE drop I'm in, where I have bids and `you.isLeader` is false.
      - The card shows the LIVE pill and bidding count, the name, the big clock, the phase line from the drop's phases
        ("Hot · each bid puts the clock back to 1:00"), the picture, and the yellow strip "Outbid by {leaderHandle}".
      - **Bid back · ETB {`you.nextFeeSantim`}** opens the live room. No bid from Home and no sheet (CLAUDE.md rule 7).
      - Under it: "{left} of {maxBids} bids left · spent ETB {spentSantim} of {maxSpend}", from `you` and the drop.
   2. **claim:** `Me.pendingClaim`. Yellow strip, "Claim your prize" → `/claim`.
   3. **leading:** a LIVE drop I'm in where `you.isLeader`. Green strip "You're leading", "Back to the live drop".
   4. **waiting:** a joined drop starting within 15 min. The countdown, then "Go to waiting room".
   5. **join:** the next drop I haven't joined, live first. The short card's content, then "Join · ETB {fee}".

   Nothing matches → no card. **No `starter` type** (the owner, 5 Dec 2026: the starter drop stays parked).

   The card changes in place on the room's `you` and lobby messages. No read on outbid; the server's numbers only.
   Copy for the undrawn types: FRONTEND §4.3's words, reusing the V2 keys where the same words exist in both languages.
   Truly new copy goes to the owner through the PM.
3. **Get started** (first visit only):
   - two steps, ✓ Signed in and Free practice · 1 min (Go ›);
   - "{done} of {total} done" with its progress bar;
   - no "Join the starter drop".

   It hides as today (`onboarding.checklistHidden`, a real join).
4. **Your drops** (returning players): F77's small cards, sideways: picture, "Tonight · 8:00 PM", name, "✓ You're in".
   "See all" → My drops.
5. **Order:** header, greeting, Next up, Get started, Your drops, then F77's Starting soon and winners. F83 (kits) and
   F81 (the vote) slot in later.

Out:
- the hero (guest only, F78);
- the starter;
- kits (F83);
- the vote (F81);
- analytics;
- any change to the live room.

## Acceptance criteria
1. Unit tests, red first:
   - Next up's pick for each type and its order;
   - none when nothing matches;
   - outbid ⇄ leading switching on a `you` message with no request;
   - Bid back's amount from `nextFeeSantim`;
   - the spent line from `you`;
   - Get started at 2 steps.
2. Screens at 360×800 in en and am match the boards (outbid and first visit, without the starter card). The other types
   follow the drawn layout. `checkScreen()` is green.
3. No new requests, and no socket beyond the drops Home already follows (`?readlog=1` against main).
4. `pnpm verify` green on AC, all routes under the 290 kB gate.

## Notes
- Size M–L (~3 h).
- Reviewers: spec-verifier, quality-reviewer, design-match, money-reviewer, live-clock-reviewer.
- Not re-reviewed fixes from F77 and F79 are listed in their reports.
