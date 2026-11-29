---
id: F36
title: "V2 acceptance pass and V1 removal"
status: verifying # todo → in_progress → planned → verifying → done | blocked
depends_on: [F20, F21, F22, F23, F24, F25, F26, F27, F28, F29, F30, F31, F32, F33, F34, F35, F37, F38]
lane: alone
backend: [B16, B16a, B17, B18, B19, B20, B21, B22, B23, B24, B25, B26]
owns:
  - packages/ui/src/** # V1 components deleted; the barrel index.ts
  - packages/ui/tokens.css # the V1 aliases removed
  - packages/i18n/src/messages/common/*
  - packages/i18n/src/messages/{en,am}.json # V1 leftovers, if any
  - apps/miniapp/src/components/{RoutePlaceholder,IdPlaceholder,IdRoute}.tsx
  - apps/miniapp/src/routes.ts # the placeholder `titleKey`s, once every row has its `headingKey`
  - .size-limit.js
  - deploy/nginx/miniapp.conf # new
  - e2e/acceptance.spec.ts
  # plan D9 (the lead's spec fixes): the fixes and proofs the acceptance pass needs, and part 2's guards
  - scripts/check-i18n.mjs
  - apps/miniapp/src/** # class renames (part 2), the acceptance fixes and the owner's three (D5, D6a)
  - packages/api/src/{queries,mocks}/** # the mock's new account (D4)
  - e2e/{v1-exempt,check-screen}.ts
frames: ["V2Auth", "V2AuthPhone", "V2AuthPhoneError", "V2AuthCode", "V2AuthCodeError", "V2AuthCodeResend",
  "V2AuthProfile", "V2Home", "V2HomeFirst", "V2Story", "V2Practice", "V2PracticeQuiz", "V2PracticeDone", "A5Intro",
  "A5Practice", "A5Result", "V2Detail", "V2DetailLow", "V2DetailJoined", "A3cLive", "A3bPrices", "V2Join",
  "V2JoinLive", "V2JoinLow", "V2Joining", "V2Joined", "V2Waiting", "V2LiveJoined", "V2Live", "V2LiveLeading",
  "V2LiveLoading", "V2LiveFinal", "V2LiveLowBal", "V2Drops", "V2MyDrops", "V2MyDropsFinished", "V2MyDropsEmpty",
  "V2Winners", "V2Result", "D1Won", "D3Cancelled", "D4NoWinner", "A8BidLog", "V2Share", "V2Me", "V2MeStates",
  "V2MeLanguage", "V2Wallet", "V2Transactions", "V2TransactionsEmpty", "V2Notifications", "V2NotificationsEmpty",
  "E1Confirm", "E2CallBack", "E3Status", "F3HowItWorks", "F4Fairness", "F6Help", "States"]
touches_money: true # true → money-reviewer
touches_live: true # true → live-clock-reviewer
touches_ui: true # true → design-match + a11y-i18n
touches_api: true # true → contract-keeper
touches_security: true # true → security-reviewer
---
# F36 — V2 acceptance pass and V1 removal

**Design frames:** every board named in docs/v2/routes.md for a built route (above)  
**Depends on:** F20 to F35 and F37 (every V2 task merged into `main`)  
**Read first:** CLAUDE.md; docs/v2/plan.md §4–§6; docs/design/design-spec.md §2; docs/v2/routes.md;
docs/handoff/06-acceptance.md; docs/tasks/F12/spec.md; each V2 task's `report.md` (open MINORs, unreviewed fixes).

## Goal
V2 is done by the handoff's own checklist, in English and Amharic at 360 px, and nothing of V1 is left: one kit, one
set of token names, one set of namespaces, every route built, the bundle in budget and every reviewer green.

## Scope
- **Acceptance pass:** every box of 06-acceptance §1–§6, §8 and §9, each with its proof (a named test or a
  `checkScreen()` screenshot, en and am at 360×800) in `report.md`. Read with the corrections that win (design-spec
  §2): English is the default (§8's first line), targets are ≥ 48 px (§8's last), there is no refund to telebirr
  (§6's last line, O1). Out of this pass: §7 (safer play, O20), the starter rows (§2 starter card and step 3, §9's
  starter link; O2), and the phase-2 rows behind `flags.telebirrLogin` and `flags.topup` (telebirr one-tap sign-in,
  low-balance top-ups, presets, the telebirr confirmation), each listed in `report.md` as "out, phase 2" or "out, P5".
  A box that fails becomes a fix here when it is under an hour, else a BACKLOG row with its owner task.
- `e2e/acceptance.spec.ts`: the journey Welcome → phone → code → new account → Home (first visit) → Detail → Join →
  Waiting → Live → Result → Claim on the fake server, en and am, with `checkScreen()` at each step.
- **V1 removal:**
  - delete every `packages/ui` component that no app file imports, with its tests; the safer-play code behind
    `flags.saferPlay` stays (design-spec §2.10), so a component only it imports stays; the barrel
    `packages/ui/src/index.ts` exports the V2 kit and those only;
  - remove the V1 token aliases from `packages/ui/tokens.css` and rename any use left;
  - remove leftover namespaces and keys: every message key is used by the code (a script lists unused keys: none);
  - delete `RoutePlaceholder`, `IdPlaceholder` and the placeholder `titleKey`s in `routes.ts` once every row has its
    `headingKey`;
    remove the `?id=` fallback (`IdRoute`) only if the synced contract makes `code` required (B19), else a BACKLOG row.
- **F12's non-device parts:** zero axe violations on every state (`checkScreen()`); no `TODO(am)` and no draft marker
  left in `packages/i18n`; an English and Amharic copy read of every namespace (consistency, the banned words "bet,
  chance, luck, jackpot, win big" in both languages); reduced motion on every animated state; no money-copy.md line
  marked `pending` is used by the code; `deploy/nginx/miniapp.conf` serving `out/` with
  `try_files $uri $uri.html $uri/ =404`. Device profiling, the telebirr UAT run and the real-backend journeys stay in
  F12.
- **Budget:** no route over 290 KB first load (gzipped) in `pnpm size`; `.size-limit.js` lists every V2 route.

Out (do not build here):
- New screens or product changes; safer play (P5), the starter drop (O2), top-ups (F04g, phase 2), the admin app
  (F11).

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. `report.md` has every 06-acceptance box of §1–§6, §8, §9 ticked with its proof, or marked "out" with the decision
   (O1, O2, O20 or phase 2) that removes it.
2. `acceptance.spec.ts` passes in en and am; its screenshots are in the report.
3. `grep` for each deleted V1 component name and alias across `apps/` and `packages/` is empty; the unused-key script
   prints nothing; `RoutePlaceholder` is gone.
4. `pnpm size`: every route under 290 KB first load, printed in the report with the change since F35.
5. axe: zero violations over every `checkScreen()` state; `grep -rn "TODO(am" packages/i18n/src/messages` (admin out) is empty; the banned
   words grep (en and am) is empty; no `pending` money-copy key is referenced.
6. `pnpm verify` green on `main` merged in; every reviewer (spec-verifier, quality, money, live-clock, security,
   design-match, contract-keeper; a11y-i18n and perf-budget are tests now, the owner 26 Nov: `checkScreen()` and
   size-limit) reports no BLOCKER or MAJOR, or each is fixed.

## Notes
- The amended CLAUDE.md rules (7 for O38, 8 for O8, 9's mask copy, 11) are the owner's edit; list any still
  unamended in `report.md`.
- Gate: docs/v2/plan.md §4. Copy: English and Amharic in the task's own namespace; money lines only from
  docs/v2/money-copy.md (pending lines don't ship).
