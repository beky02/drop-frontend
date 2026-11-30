# F43b report: connection loss on the other live screens

## Review brief
- **What:** F43's scenarios 9–12 end to end on the fake live server, in `e2e/connection-screens.spec.ts` (new):
  - The waiting room, scenario 9: the start passes while cut off; the start moves while cut off.
  - Detail, scenario 10: the clock goes stale; a start during the outage; a pause and then an end during outages.
  - Home's live cards, scenario 11: the clocks freeze, dim and resume; the device offline puts the banner over them.
  - You're in, scenario 12: the drop starts during the outage.

  Today's controls only: `refuse` + `drop`, `reply`, `context.setOffline`, the mock db. No fake-server change (lane A's
  files untouched). Each outage lasts until the test ends it.
- **Three fixes, each red first:**
  - `features/drops/live-clock.tsx` `useCardClock`: the cards' clock (and Your drops' mini clock) ticks only while
    `live.connection === "live"`; otherwise it shows the remembered value, frozen and stale. The stale mini clock dims
    with `text-3` at medium weight, not `opacity-60` (axe found 3.4:1; D7).
  - `features/drop/detail-stage.tsx`: Detail's lobby clock holds the value it showed when the socket stopped speaking
    and phase (state set only on that change), dimmed, until live again.
  - `features/wait/wait-screen.tsx`: the drop is read again when the socket's SCHEDULED snapshot has another start than
    REST's and no `postponed` was heard (a move made while cut off), so the moved banner shows (D3, D9).
- **Where the risk is:**
  - Live and clock: the freeze must hand back to ticking on `live`; PAUSED keeps the pause figure (the held value is
    the pause's).
  - The waiting room's new read must not fire for a heard `postponed` (F29b Q2: pinned by the existing unit test) or
    loop (deps are the two parsed starts).
  - Me's outbid smart button reads `useCardClock`: it shows "–:––" while cut off now (D8).
- **Decisions:** auto-approved plan (D1–D6), plus D7–D10 found while building and in review (plan.md). The PM agreed
  D1 and D2 (30 Nov 2026).
- **Not done:** the live room (F43); an outbid alert on other screens ("Bell and room only"); the Drops page's cards
  separately (the same `LiveCardClock` as Home's); My drops' overdue end to end (unit tests, D10).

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
| this task's e2e | `playwright test --project=static e2e/connection-screens.spec.ts` | PASS, 12 tests (mock build); after the review fixes 12/12, then 24/24 with `--repeat-each=2` |
| the areas' e2e | `… e2e/{detail,drops,home,my-drops,wait-room}.spec.ts` | PASS, 165 tests |
| final | `pnpm verify` (under the lock, after merging main 77124ad + fcc73e2) | PASS: unit 1,845 + 248, e2e 931 passed (none flaky) + 67 + 2, build, size |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | done | Twelve tests in `connection-screens.spec.ts`, one or more per scenario, and unit tests beside the fixes. Each was red first, or red with its rule broken (Tests proven). |
| 2 | done | Frozen-clock assertions on Detail (2.5 s unchanged, `data-stale`, checked again after the screenshot) and Home (every live clock, cut off and offline). "Never left, not even for a moment" (every path recorded) on the waiting room and You're in, whose start passes inside the outage; the waiting room's button "Starts in 0:00". On Detail, Join live and See the result watched over the outage (never shown). Still paused while the end is unread. |
| 3 | done | the final `pnpm verify` green; the panel (live-clock, quality, spec, design-match): one MAJOR (S1) fixed, every MINOR fixed or a follow-up (Review findings) |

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
| "a start during the outage…" (10), after review | the same `cta.ts` break: the flash watcher saw Join live while cut off |
| `conn-home-offline-{en,am}` | Home's banner never shown: not visible while offline |
| drop-detail.test "the lobby's clock freezes…" | main's `detail-stage.tsx` (no freeze): ticked; a freeze that holds nothing: "–:––", not the last value |
| drop-detail.test "a paused drop keeps the pause's figure…" | a freeze that holds nothing: "–:––" |
| live-cards.test "a followed card whose socket goes silent…" | main's `useCardClock` (no connection rule): kept ticking |

Found while proving: a retrying `toHaveURL` passed a screen that flashed the room and bounced back. The outage checks
now record every path the page shows.

## Screens
| frame | state | am | en | matches |
|---|---|---|---|---|
| V2Waiting | moved during the outage | `conn-wait-moved-am.png` | `conn-wait-moved-en.png` | yes: the moved banner (approved line), the new time in the boxes and on the button |
| V2Detail | live, cut off | `conn-detail-stale-am.png` | `conn-detail-stale-en.png` | yes: the stage's clock dimmed at its last value, phase chip kept |
| V2Home | live, cut off | `conn-home-stale-am.png` | `conn-home-stale-en.png` | yes: the card's panel dimmed; Your drops' mini clock in the caption colour at medium weight (D7) |
| V2Home | device offline | `conn-home-offline-am.png` | `conn-home-offline-en.png` | yes: the offline banner over the loaded lists (the approved line), the clocks as above |

No new copy. No frame has a reconnecting state; the dim is the existing stale treatment (TDD §9).

## Review findings
| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| S1 | spec | MAJOR | Home's offline banner over loaded cards untested (D5 cited the G-state) | fixed in 6ecf038: `conn-home-offline-{en,am}`, D5 corrected |
| S2 | spec | MINOR | plan promised a My drops e2e | fixed: D10 (unit tests), tables updated |
| S3 / Q7 | spec, quality | MINOR | the moved test didn't check the new time | fixed in 6ecf038: the days box reads 01 |
| S4 | spec | MINOR | AC 2's evidence wording | fixed (this table's AC 2 row) |
| S5 | spec | MINOR | D2 covered only the waiting room's countdown | fixed: D2 covers every countdown to a fixed start (same reason); told the PM |
| S6 | spec | MINOR | the Drops page's cards not driven | follow-up (Gaps): the same component; Drops' banner is proven by drops.spec |
| Q1 / L1 | quality, live-clock | MINOR | 6 s outages could end before the screenshot | fixed in 6ecf038: outages last until `restore`; stale re-checked after checkScreen |
| Q2 | quality | MINOR | the start may pass before the cut | fixed in 6ecf038: starts 15 s out, asserted inside the outage |
| Q3 | quality | MINOR | `holdReads` duplicated `holdRequests` | fixed in 6ecf038: `holdRequests` (one path; `""` for You're in) |
| Q4 | quality | MINOR | a same-page query change counted as leaving | fixed in 6ecf038 |
| Q5 / L4 | quality, live-clock | MINOR | "never" checks were single looks | fixed in 6ecf038: a 3 s wait, and Join live / See the result watched for flashes |
| Q6 / L3 | quality, live-clock | MINOR | no unit tests for the freezes | fixed in 4683968: Detail (silent → fresh lobby, PAUSED, opened refused) and a card |
| L2 | live-clock | MINOR | the hand-back only checked "different" | fixed in 6ecf038: a fresh lobby with a moved deadline, the clock reads 4:xx |
| L5 | live-clock | MINOR | Detail's phase chip kept moving while the clock was held | fixed in 4683968: held with the clock |
| D1 | design-match | MINOR | the stale mini clock dimmed too little | fixed in 4683968: medium weight as well as `text-3` |

Notes (no decision needed):
- D2 (design): three stale looks (panel opacity, mini clock colour, Me's "–:––"); one rule in the design system later.
- D3 (design): the phase chip doesn't dim with the digits (ClockPanel in packages/ui).
- D4 (design): My drops' and Me's stale states have no screenshot.
- L6 (live-clock): the re-read compares parsed starts; at most one extra read per change.
- The end half of the pause test shares the pause half's rule (the status mismatch re-read); it wasn't broken on its own.

## Gaps
- The Drops page's cards aren't driven separately: they render the same `LiveCardClock` (`useCardClock`) as Home's.
- My drops' overdue rule isn't driven end to end (D10). Its unit tests pin it (`my-drops.test.tsx`, F12c L1, F12d L1),
  and `useOverdue` already uses the clock only while live.
- Timing: each outage lasts until the test ends it, and the reconnect waits allow 25 s (the client's backoff reaches 8 s
  steps). The spec runs in about 40 s. One full run on a loaded machine (load average 5, 9 minutes) failed 8 tests at
  the reconnect waits and two locators since fixed; the runs after it passed 12/12 and 24/24.

## Follow-ups (for the PM's backlog)
- The Drops page's live cards driven end to end (S6), cut off and offline.
- One stale look across the app (design D2/D3): the panel's opacity, the mini clock's colour and weight, Me's "–:––",
  and the phase chip dimming with the digits (ClockPanel, packages/ui), a design-system rule shared with F43's room.
- Stale screenshots for My drops' mini clocks and Me's outbid button (design D4).

## Contract requests
None.
