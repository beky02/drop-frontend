# F80 report: V3 Home, part 3 — the signed-in Home's top

## Review brief
- **Next up (features/home/next-up/):**
  - `pick.ts`: the pure pick, in this order: outbid, claim, leading, waiting, join, or none. There's no starter.
  - `next-up.tsx`: the section. It follows each running drop the player is in through the card slots and reads Home's
    existing reads. It's lazy, in its own chunk.
  - `next-up-card.tsx`: the card. It has one layout and five bodies.
  - Outbid and leading come from `rowState()`. Your drops kept that rule and My drops uses it, so all three agree.
- **Greeting** (`greeting.tsx`): the device's time of day, the handle from `/me`, and the counts from the live list and
  `/me/drops`. A first visit shows its own line instead of the counts.
- **Get started** (`get-started.tsx`): V3's card. It has 2 steps and a progress bar, and no fold. "Don't show on Home"
  stays.
- **Your drops** (`your-drops.tsx`, `small-card.tsx`): F77's small cards. A running drop shows "Live now". The cards
  follow nothing now.
- **Copy:** `home` messages. The handoff's lines are pasted with placeholders. V2 lines are copied where the same words
  exist. The four new lines (plan D10) were approved by the owner as drafted.
- **Where the risk is:**
  - live: `you` over the row, plus the follower's done flag (overdue, ended, a list's ended row);
  - money: Bid back's fee and the spend line, all from the server;
  - the size gate.
- **Decisions:** plan D1–D17 (auto-approved, chain and lane mode). D10's new copy: the owner's "Approve as drafted"
  (via the PM, 5 Dec 2026).
- **Not done:** the hero (F78), the starter, kits (F83), the vote (F81), analytics.
- **Files outside `owns`:** `small-card.tsx`, `e2e/home.spec.ts`, `home-screen.test.tsx`.

## Automated gate
| check | result | command |
|---|---|---|
| unit (home, my-drops, me) | PASS: 19 files, 222 tests | `pnpm vitest run src/features/home src/features/my-drops src/features/me` |
| build (live) | PASS | `pnpm build` |
| size-limit | PASS, all routes under 290 kB. `/` **285.61** (main 285.73; first try with Next up in the first load: 290.17, so Next up moved into its own chunk); `/drop` 289.39 (+0.02); `/drop/live` 289.61 (+0.02); `/drop/wait` 285.36 (+0.39, the `home` keys); `/drops` 278.57; `/me` 286.84; `/me/drops` 280.39 | `pnpm size` |
| area e2e | PASS: `home-signed-in.spec.ts` 10/10, `home.spec.ts` 40/40 after the fixes below | `playwright test --project=static e2e/home-signed-in.spec.ts e2e/home.spec.ts` |
| `pnpm check` | run 1 FAIL in the i18n key check: am `home.greetMine` was `{mine, number}`, en a plural. Fixed (am a plural with only `other`, the approved words unchanged, as F77's `livePill`); key check OK, its test 23/23, greeting 6/6. Every unit suite passed in run 1 (mini-app 136 files) | `pnpm check`; `node scripts/check-i18n.mjs` |
| more e2e | PASS: 147 (`api-calls`, `acceptance`, `back`, `me`, `my-drops`) | `playwright test --project=static …` |
| final `pnpm verify` | (at the end) | `pnpm verify` |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | PASS | `pick.test.ts` (13): each type, the order, none, `you` over the row, the window, joined unknown. `next-up.test.tsx` (5): outbid from the room with Bid back · `you.nextFeeSantim` and the spend line from `you`; outbid ⇄ leading on `you` messages with `mock.log` unchanged; claim above leading; overdue is no live step; one `sub`. `get-started.test.tsx`: 2 steps, 1 of 2 done. `greeting.test.tsx` (6) |
| 2 | PASS | `e2e/home-signed-in.spec.ts` `home-signed-in-{outbid,leading,claim,waiting,first}-{en,am}`, each through `checkScreen()` |
| 3 | PASS | `next-up.test.tsx` "follows only what Home followed before": the only `sub` is Galaxy's, once. `e2e/api-calls.spec.ts`: F75's per-endpoint budgets |
| 4 | (at the end) | `pnpm verify` |

## Tests proven
Each was broken once (the test failed), then restored.
- "outbid first…": the outbid step disabled.
- "claim comes before leading…": the claim step removed.
- "outbid's fee is the room's you.nextFeeSantim…" and "outbid ⇄ leading follows the room's you…": `rowState` given no
  `you` (2 failed).
- "is 15 minutes on the server's clock…": `<=` changed to `<`.
- "no waiting and no join while 'joined' is still unknown": the guard removed.
- "outbid ⇄ leading on the room's you messages, with no request":
  - the follower reporting no `you`;
  - the spend line read from the row;
  - Bid back priced from the row's fee.
- "a drop past its deadline is no live step…": overdue left out of `done`.
- Get started "2 steps…": the total changed to 3.
- greeting "morning 05:00–11:59…": morning moved to start at 06:00.
- greeting "no live drop: only what the player is in": that part dropped.
- Your drops "a live drop: Live now…": the `live` flag not passed.

## Screens
`e2e/screenshots/home-signed-in-<state>-{en,am}.png`, 360 × 800.

| frame | state | am | en | matches? |
|---|---|---|---|---|
| V3 Home (Next up outbid) | outbid | ✓ | ✓ | yes: greeting, NEXT UP · LIVE · 1,284 bidding, name, 0:51, phase line, picture, "Outbid by Meron_19", Bid back · ETB 10, "6 of 10 bids left · spent ETB 28 of 168", Your drops' small cards |
| V3 Home | leading | ✓ | ✓ | the drawn layout, green strip and Back to the live drop (FRONTEND §4.3) |
| V3 Home | claim | ✓ | ✓ | the drawn layout: yellow strip "You won!", Claim your prize, the trophy on the stage (D5) |
| V3 Home | waiting | ✓ | ✓ | the drawn layout: ✓ You're in, Starts in 9:59, Go to waiting room |
| V3 Home · first visit (no starter) | first | ✓ | ✓ | "Welcome to DROP…", Next up join (Join live · ETB 10), Get started 1 of 2 with its bar; "Don't show on Home" is extra (D12) |
| V3 Home (F77's) | returning, returning-leading, first, … | ✓ | ✓ | re-shot with F80's top |

## Review findings
(after the review)

## Self-review
- Server is right: outbid and leading only from `you`, or the row until `you` comes. Bid back is a link with no bid,
  and nothing is patched.
- Money:
  - integer santim throughout, `formatEtb` at render;
  - the only arithmetic is bids left, an integer count;
  - no literal fees.
- Clock: the live clock goes through `useCardClock` (server offset, one ticker). Waiting's countdown uses core-ts
  `remainingMs` with the slots' offset. The greeting reads the device's hour, which is the spec's rule and not a
  countdown.
- Idempotency: no new write. The hide keeps F26a's key.
- New values: Bid back's fee comes from `pick.feeSantim` (`you` else the row), the spent amount from `you` else the
  row, and the maximum from the snapshot else the row. Each is shown in one place.
- Async tests: each waits on its data. The fake-live tests advance the timers after each push.
- Static export: no route or config change.
- Boundaries and privacy: handles only, never a mask.
- Copy: in both languages through `home`. D10's four lines were approved as drafted; the stored Amharic was compared
  with the sent lines character by character (all four equal).
- Screens: every state in am and en.
- Docs: the plan's file list matches, plus `home-screen.test.tsx` (one assertion scoped to Starting soon).

## Gaps
- The live join card's "join closed" skip (the socket's `joinOpen: false`) is covered by the pick's skip list in code,
  but by no test of its own.
- A `you` that comes before any snapshot has no leader handle, so the strip says "Outbid" alone (`home.mOutbid`).

## Deviations from the design
- "Don't show on Home" is under Get started (D12).
- The claim card shows a trophy in place of the prize's picture (D5).

## Owner decisions
- D10, the four new copy lines (`greetMorning`, `greetAfternoon`, `greetSub`/`greetLive` plurals, `greetMine`), en and
  am: **"Approve as drafted"** (the owner, via the PM, 5 Dec 2026).

## Contract requests
None. There are no new reads.

## Follow-ups
- `home-ui.ts`'s `checklistFolded` is unused since V3's card has no fold. The store can go with its test lines.
- The kit's `MiniDropCard` is no longer used by Home (My drops doesn't use it either). Remove it if nothing else does.
