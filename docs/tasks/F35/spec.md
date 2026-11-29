---
id: F35
title: "Practice and stories"
status: verifying # todo → in_progress → planned → verifying → done | blocked
depends_on: [F28, F33]
lane: A # lane A takes it (the PM, 29 Nov 2026); one task, no split (the owner)
backend: []
owns:
  - packages/practice/**
  - apps/miniapp/app/practice/{page.tsx,quiz/page.tsx,done/page.tsx,live/page.tsx}
  - apps/miniapp/app/story/page.tsx
  - apps/miniapp/src/features/{practice,story}/**
  - apps/miniapp/src/features/live/** # only the props that let the room take a practice source
  - packages/i18n/src/messages/{practice,story}/*
  - e2e/practice.spec.ts
  - apps/miniapp/src/routes.ts # the /practice* and /story rows only
  - apps/miniapp/src/features/welcome/** # the consent view's V2 lines (the owner, 29 Nov 2026) and Welcome's practice link
  # The PM's spec fixes (29 Nov 2026): the consent view, Welcome's and Home's practice entry points, their copy.
  - apps/miniapp/src/features/auth/{consent-view,welcome-screen}.tsx
  - apps/miniapp/src/features/auth/{consent-view,welcome-screen}.test.tsx
  - apps/miniapp/src/features/home/{get-started,stories-row}.tsx
  - packages/i18n/src/messages/{welcome,auth,home}/*
frames: ["V2Practice", "V2PracticeQuiz", "V2PracticeDone", "A5Intro", "A5Practice", "A5Result", "V2Story"]
touches_money: true # the owner, 29 Nov 2026: practice's money lines and real-drop rows (money-reviewer); nothing is charged
touches_live: true # true → live-clock-reviewer (the practice engine, its clock and phases, the room in practice mode)
touches_ui: true # true → design-match + a11y-i18n
touches_api: false # true → contract-keeper (practice calls no API; it takes config values as props)
touches_security: false # true → security-reviewer
---
# F35 — Practice and stories

**Design frames:** V2Practice, V2PracticeQuiz, V2PracticeDone (B3); A5Intro, A5Practice, A5Result (B3b); V2Story (B2)  
**Depends on:** F28 (the live room it reuses), F33 (Welcome, where the practice link returns)  
**Read first:** CLAUDE.md rules 4 and 6; docs/design/design-spec.md §2.5, §2.11, §2.17; docs/v2/routes.md (B2, B3,
B3b); docs/handoff/04-screens.md B2, B3, B3b; 02-rules.md §8; `packages/core-ts/README.md`; docs/tasks/F08b/spec.md.

## Goal
Anyone, signed in or not, learns how a drop works in about a minute: three short stories, a watched round, a quiz,
then a practice round on the real live screen against labelled bots, with no money, no prize and no network.

## Scope
- **`packages/practice`** (client-only; imports `core-ts`, `ui`, `i18n` only, rule 6): a local engine on `core-ts`
  (`newDeadline`, `phaseIndex`, `nextPhaseAt`) with an injected clock and a seeded random source; the phases and
  ladder are passed in by the app from `config.defaultDrop` (F25's fallback when offline) with a shortened start;
  3–6 bots named "Bot_1"… and labelled "Practice bot", bidding at random but bounded times; the user's bids free and
  never sent anywhere; the state shape the live-room components already render (leader, last 3 bids, phase, clock).
- **B3 `/practice` → `/practice/quiz` → `/practice/done`** (`features/practice/`): top bar back + Skip (→
  `/practice/done`), progress dots and "Free practice · step n of 3".
  - Watch: the scripted mini round (Abebe → Sara → Dawit → "Nobody bids for 30 s. Dawit wins") with a line under each
    beat; **Next: you try**.
  - Quiz: "Who wins?", tap the winner; the right tap shows the ✓ line; a wrong tap explains why (new copy) and
    shakes only without reduced motion; **Next: play a round**.
  - Done: "You've got it!", the recommended card (Free · About 1 minute) → **Practice on the live screen**
    (`/practice/live`); the "In a real drop" summary with money lines from money-copy.md. The starter button is
    parked (O2) and never renders.
- **B3b `/practice/live`:** F28's live-room components fed by the practice engine instead of `useLiveDrop` (the room
  takes its source as a prop; no `packages/live` import on this route): the A5Intro panel (no entry fee · no real
  prize · same rules · **Start practice**), the "Practice drop · no money, no prize" banner, "Practice · bots are
  bidding", **Bid · practice**, "Try a bid. Nothing is charged."; no balance, wallet chip, fee, top-up or limit state.
  At 0:00 the practice result (A5Result): won or not, the bid and max-spend lines from money-copy.md, **See real
  drops** (`/drops`) · **Practice again** (a new seed).
- **B2 `/story?id=how|prices|claim`** (`features/story/`): full screen, "n of 3", close × (→ the page it came from,
  else `/`), illustration, the big line with the other-language subtitle under it, body, **Next** · Skip, a tap on
  the right or left half moves; the phase line uses the real resets from `config.defaultDrop` (Hot → 1:00). An
  unknown `id` opens `how`. The `prices` story is about money: its lines come from money-copy.md, and the story is
  left out of the row while they are pending.
- **Entry points come back:** every practice link earlier tasks hid (Welcome's "Try a free practice first", Home's
  Get-started step 2, Me's Practice row, My drops' empty link, the waiting room's "Practise once more", How it works'
  "Try a practice drop") reads the `/practice` row of `routes.ts`; this task gives that row its
  `headingKey`. Where a screen hard-coded the hiding, edit that one line, never in a file F34 owns (it runs
  alongside).
- Delete V1 practice and story leftovers. (`e2e/stories*.ts` and `e2e/story-screens.spec.ts` were Storybook's; F20a
  deleted them.)

Out (do not build here):
- The starter drop and its sheet (parked, O2); a practice leaderboard or scores.

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. `engine.test.ts` (fake clock, fixed seed): a bid resets the clock to the phase's reset; phases follow
   `core-ts` for the given phases; bots never bid after 0:00, while leading or past the ladder's length (the real
   rules); a round always ends; the same seed gives the same round.
2. `pnpm check`'s boundaries lint shows `packages/practice` imports only `core-ts`, `ui` and `i18n`; a test shows
   `/practice/live` opens no socket and sends no request.
3. `practice.spec.ts` with the network offline: Watch, Quiz (right, wrong), Done, the live intro, mid-round
   (leading, outbid by a bot), the practice result (won, not won) — each `checkScreen()` en + am at 360×800; the am
   runs use reduced motion and nothing but `[data-essential-motion]` animates.
4. `practice-room.test.tsx`: no balance, fee, wallet chip or top-up renders in practice mode; the banner is always
   on screen.
5. `story.test.tsx`: Next, Skip, the halves and close move as specified; `?id=nonsense` opens `how`; the prices story
   is absent while its lines are pending. `practice.spec.ts` screenshots each story in en and am.
6. Every entry point above links to `/practice` once the row has its `headingKey`, and works signed out (test per entry).
7. Gate output (plan §4). F08b closes with this task (the PM, 29 Nov 2026). The waiting room's "Practise once more"
   was never built: a follow-up.

## Notes
- The handoff's `story` namespace holds only the "how" story; the `prices` and `claim` stories need copy (claim:
  drafted here; prices: money-copy.md).
- Gate: docs/v2/plan.md §4. Copy: English and Amharic in the task's own namespace; money lines only from
  docs/v2/money-copy.md (pending lines don't ship).
