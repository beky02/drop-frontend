# F43b report: connection loss on the other live screens

## Review brief
- **What:** F43's scenarios 9–12 end to end on the fake live server, in `e2e/connection-screens.spec.ts` (new):
  - The waiting room, scenario 9: the start passes while cut off; the start moves while cut off.
  - Detail, scenario 10: the clock goes stale; a start during the outage; a pause and then an end during outages.
  - Home's live cards, scenario 11: the clocks freeze, dim and resume.
  - You're in, scenario 12: the drop starts during the outage.

  Today's controls only: `refuse` + `drop`, `reply`, the mock db. No fake-server change (lane A's files untouched).
- **Three fixes, each red first:**
  - `features/drops/live-clock.tsx` `useCardClock`: the cards' clock (and Your drops' mini clock) ticks only while
    `live.connection === "live"`; otherwise it shows the remembered value, frozen and stale. The stale mini clock dims
    with `text-3`, not `opacity-60` (axe found 3.4:1; D7).
  - `features/drop/detail-stage.tsx`: Detail's lobby clock holds the value it showed when the socket stopped speaking
    (state set only on that change), dimmed, until live again.
  - `features/wait/wait-screen.tsx`: the drop is read again when the socket's SCHEDULED snapshot has another start than
    REST's and no `postponed` was heard (a move made while cut off), so the moved banner shows (D3, D9).
- **Where the risk is:**
  - Live and clock: the freeze must hand back to ticking on `live`; PAUSED keeps the pause figure (the held value is
    the pause's).
  - The waiting room's new read must not fire for a heard `postponed` (F29b Q2: pinned by the existing unit test) or
    loop (deps are the two parsed starts).
  - Me's outbid smart button reads `useCardClock`: it shows "–:––" while cut off now (D8).
- **Decisions:** auto-approved plan (D1–D6), plus D7–D9 found while building (plan.md).
- **Not done:** the live room (F43); an outbid alert on other screens ("Bell and room only"); `context.setOffline`
  (the offline banner is already proven: D5); the Drops page's cards separately (the same `LiveCardClock` as Home's).

## Self-review
- **Server is right:** nothing new is claimed. The changes only stop a clock, or ask REST again; no screen leaves or
  changes on its own clock (proven by the breaks above).
- **Money:** not touched.
- **Clock:**
  - The held values come from `live.remainingMs` on the shared ticker (`useNow`).
  - No `Date.now()` in the app diff and no new interval.
  - PAUSED holds the pause's figure.
- **Idempotency:** not touched.
- **New values:** `heldMs` is shown only on Detail's stage. `useCardClock`'s rule reaches the cards, Your drops' mini
  clock, My drops' mini clocks and Me's outbid button (D8). Grepped: no other reader.
- **Async tests:** every outage assertion waits for the client's own state (`connection` polled) before checking the
  screen. The frozen checks compare after 2.5 s.
- **Static export, boundaries, privacy:** no change.
- **Copy:** none added.
- **Screens:** all six in am and en.
- **Docs:** plan's Files and decisions match the diff.

## Automated gate
| check | command | result |
|---|---|---|
| unit + lint + types + golden + i18n | `pnpm check` | PASS (miniapp 1,841 tests, packages 248, i18n key check OK) |
| live build | `pnpm build` | PASS |
| size | `pnpm size` | PASS, every route under 290 kB; the largest 284.55 kB (the diff adds a few lines, no dependency) |
| this task's e2e | `playwright test --project=static e2e/connection-screens.spec.ts` | PASS, 10 tests (mock build) |
| the areas' e2e | `… e2e/{detail,drops,home,my-drops,wait-room}.spec.ts` | PASS, 165 tests |
| final | `pnpm verify` | (after review) |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | done | Ten tests in `connection-screens.spec.ts`, one or more per scenario. Each was red first, or red with its rule broken (Tests proven). |
| 2 | done | Frozen-clock assertions on Detail (2.5 s unchanged, `data-stale`) and Home (every live clock). "Never left, not even for a moment" (every path recorded) on the waiting room and You're in. "Starts in 0:00" and no Join live on Detail while cut off. Still paused with no result link while the end is unread. |
| 3 | pending | the final `pnpm verify`; the panel (live-clock, quality, spec, design-match) |

## Tests proven
| test | how it went red |
|---|---|
| `conn-detail-stale-{en,am}` | before the fix: the clock ticked through the outage (0:48 → 0:45) |
| `conn-home-stale-{en,am}` | before the fix: no `[data-stale]` after the cut (the cards kept ticking) |
| `conn-wait-moved-{en,am}` | before the fix: no `[data-moved]` after reconnect (the snapshot's new start, no banner) |
| wait-room.test "a move only a fresh snapshot carries…" | the re-read removed: 1 drop read, not 2; no banner |
| "the start passes while cut off…" (9) | the waiting room claiming LIVE on the ticker once REST's start passed: 2,263 navigations recorded in the outage |
| "the drop starts during the outage…" (12) | the same break in You're in: 2,498 navigations |
| "a start during the outage…" (10) | Detail's bar claiming live on its clock (`cta.ts`): Join live showed while cut off |
| "a pause and an end during the outage…" (10) | Detail's re-read on the socket's status or end removed: the pause never showed after reconnect |

Found while proving: a retrying `toHaveURL` passed a screen that flashed the room and bounced back. The outage checks
now record every path the page shows.

## Screens
| frame | state | am | en | matches |
|---|---|---|---|---|
| V2Waiting | moved during the outage | `conn-wait-moved-am.png` | `conn-wait-moved-en.png` | yes: the moved banner (approved line), the new time in the boxes and on the button |
| V2Detail | live, cut off | `conn-detail-stale-am.png` | `conn-detail-stale-en.png` | yes: the stage's clock dimmed at its last value, phase chip kept |
| V2Home | live, cut off | `conn-home-stale-am.png` | `conn-home-stale-en.png` | yes: the card's panel dimmed; Your drops' mini clock in the caption colour (D7) |

No new copy. No frame has a reconnecting state; the dim is the existing stale treatment (TDD §9).

## Review findings
(after the panel)

## Gaps
- The Drops page's cards aren't driven separately: they render the same `LiveCardClock` (`useCardClock`) as Home's.
- My drops' overdue rule isn't driven end to end. Its unit tests pin it (`my-drops.test.tsx`, F12c L1, F12d L1), and
  `useOverdue` already uses the clock only while live.
- `context.setOffline` isn't used. The device-offline banner is proven by `home.spec` home-offline and `drops.spec`
  offline-banner (D5); a dropped socket covers the same client path for the clocks.
- Timing: each outage outlasts the client's silence rule (up to 6 s idle). The spec runs in about 40 s and passed in
  every run here; with two lanes busy, the reconnect waits allow 25 s.

## Contract requests
None.
