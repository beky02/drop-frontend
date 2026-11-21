# F03b — plan

Branch `task/F03b-live-room-kit` (from `main` at `9b800d8`). Phase 0: `.claude/launch.json` (a `storybook`
preview entry) stays uncommitted in the working tree, never staged (user's answer); contract drift (0.2.0 →
drop-backend 0.3.0) is left for its own `contracts: sync` PR — F03b calls no API (user's answer).

**Plan gate (21 Nov 2026): approved** as written — Q1: "Top up ETB 100 to bid" (`live.topupAmountBtn`); Q2:
`{count}` from the ladder's length with the Amharic rephrased around the number; Q3: existing tokens (ring
`--c-danger-bg`, disabled = F03a's disabled Button, grey capsule `--c-offline`), listed under Deviations. The spec's
F03a review notes are settled as recommended (decisions 1–5 below).

## Understanding

F03b builds the parts of the live room's pinned bottom bar and feed in `packages/ui`, in every state of design-spec
§3/§5, so F06 only wires `useLiveDrop` and the bid mutation into them. The clock capsule shows the server's remaining
time (core-ts `remainingMs` + `formatCountdown`, the caller's server offset, the one shared `useNow(250)` ticker) and
can't drift or show `0:00` early; the bid button always carries its price, locks while sending and can't fire twice;
the status line, spend bar, feed and leader rows say where the user stands from santim props and API-masked phone
numbers only. Like F03a/F03c, everything is presentational — props in, fixed copy from `packages/i18n`, every state a
Storybook story checked by the F03a harness (axe, 48 px targets, Amharic text, 360 px) in am and en.

## Doc conflicts and decisions

**To answer at the gate:**

- **Q1 — The C9a top-up button vs rule 7.** The design's `topup` button reads "Top up to bid" (`live.topupBtn`), but
  tapping it starts a telebirr payment of the chosen chip's amount — a chargeable action, and CLAUDE.md rule 7 wants
  its amount on the button (A4b's equivalent is "Top up ETB 100 & join"). **Proposal:** `topup` takes `amountSantim`
  (the selected chip, F06/F07's) and reads "Top up ETB 100 to bid" — new key `live.topupAmountBtn` "Top up {amount}
  to bid" / am draft "ለመጫረት {amount} ይሙሉ" (the words of `live.topupBtn`). Alternative: keep "Top up to bid".
- **Q2 — "All 10 bids used" (spec note).** `live.allUsedBtn`, `live.allUsedStatus` (and C1's `live.sheetBids`) write
  a literal 10, but the ladder comes from the API with 1–10 fees (`ladderSantim` `maxItems: 10`, core-ts
  `validateLadder`). Amharic can't take a bare placeholder here: "10ሩንም" carries a suffix that depends on the number.
  **Proposal:** `{count}` from the ladder's length, rephrased in Amharic around the number (drafts for the copywriter):
  `allUsedBtn` "All {count} bids used" / "ሁሉም {count} ቢዶች ተጠቅመዋል"; `allUsedStatus` "You've used all {count} bids.
  Wait for the result." / "ሁሉንም {count} ቢዶች ተጠቅመዋል። ውጤቱን ይጠብቁ።"; `sheetBids` "{count} bids, at most" / "{count}
  ቢዶች፣ ቢበዛ". Alternatives: drop the number ("All bids used"), or keep the literal 10.
- **Q3 — Colours the spec doesn't give (spec note; boards not exported).** **Proposal**, with existing tokens only
  (no new token, so `tokens.css` stays §2 1:1): the final ring's pink = `--c-danger-bg` `#FDECEC` (pale pink on the
  `--c-final-bg` capsule); the grey of the disabled bid states = F03a's disabled `Button` (`--c-line` fill,
  `--c-text-2` text, 5.5:1); the grey clock capsule = `--c-offline` fill with white digits (3.3:1, passes for 56 px
  bold text). Each listed under Deviations; `design-match` re-checks once DesignSystem/DesignSystem2 are exported.
  Alternative: export the boards first (docs/design/README.md) and I wait.

**F03a review notes in the spec, settled here (recommendations, part of the plan you approve):**

1. **`useNow` in static HTML** (live-clock L2): `useNow()` returns `number | null` — `null` is the server snapshot
   (the exported HTML and the hydration render). `ClockCapsule` renders a placeholder `–:––` (aria-hidden), FeedRow
   no time, G6's `BreakCountdown` the same placeholder. The type makes every caller handle it, instead of a
   `489900:00:00` waiting for the first client tick. (In practice these render only with client data; the type
   guards the day one doesn't.)
2. **"6 s ago" re-renders** (perf P2): each `FeedRow` reads `useNow(1000)` — all rows share one 1 s interval, so a
   row re-renders once a second and nothing above it does (the feed list and scroll area never re-render on a tick).
3. **`tabular-nums`** on the capsule's digits (design-match D8).
4. **Tap at 0:00** (fresh `Date.now()`): F06's `onBid` decides "send or show 0:00" with
   `remainingMs({ deadlineMs, clientNowMs: Date.now(), serverOffsetMs })`, not the last tick; `BidButton` stays
   presentational. Written into F06's spec notes.
5. **`--c-offline` never as text**: offline text in `StatusLine` is `text-text-2`; the icon is `text-offline`.

**Settled by a higher source or by precedent (no question):**

- No frames exported (`docs/design/frames/` is missing): as approved for F03a and F03c (F03 plan, C1), build from
  design-spec §2–§3 and §5, list every value chosen without the boards under Deviations, `design-match` re-checks
  after export.
- Tap-to-bid, not press-and-hold (PRD §5.1.6): replaced by TDD §0 #2 (design review) and design-spec §3.
- TDD §9's status colours → design-spec §2 (F03 plan, C2). TDD §9's `/drop/:id` routes → ADR-F01 (no routes here).
- design-spec §8.4 / rule 9: rows show the API's `phoneMask` exactly as given, or "Verified telebirr user · number
  hidden" (`live.verified`); `packages/ui` never masks a number itself.
- design-spec §8.5: max spend is the caller's `maxSpendSantim` (API), never 168.
- design-spec §8.6: no top-ups in the final phase → `topup` has a `paused` look (not tappable, no amount); F06 shows
  `live.finalTopupPaused` instead of the chips.
- TDD §9 accessibility: `role="timer"` `aria-live="off"` on the clock; outbid announced assertively; reduced motion
  → no pulse.

**Decisions and assumptions:**

1. **`ClockCapsule`** — a union by `mode`:
   `{ mode: "live" | "offline"; deadlineAt: string; serverOffsetMs: number; phaseIndex: number }`,
   `{ mode: "paused"; deadlineAt: string; pausedAt: string; phaseIndex: number }` (the `paused` event's `serverTime`),
   `{ mode: "ended" }`. Time left = core-ts `remainingMs({ deadlineMs: Date.parse(deadlineAt), clientNowMs: useNow(250),
   serverOffsetMs })` → `formatCountdown` (rounds up: `0:00` only at the deadline); paused freezes it at
   `remainingMs({ deadlineMs, clientNowMs: Date.parse(pausedAt), serverOffsetMs: 0 })` (core-ts README, "Clock
   inputs"); ended shows `0:00`. **Looks** (`data-look`): `live` — indigo, white digits, a 3 px ring in the phase
   colour (`--c-phase-1…4` by `phaseIndex`); `final` — live with 0 < left ≤ 10 000 ms: `--c-final-bg`, the pink ring
   (Q3), the digits pulse 1 → 1.06 each second (`motion-safe:animate-clock-pulse`, 1 s infinite: none under reduced
   motion); `grey` — offline (C10 "dim", still counting from the last deadline), paused (stood still), ended, and live
   at 0 (the clock has run out; the server's answer follows). Min 196 × 76, pill, `text-clock` + `tabular-nums`.
   `role="timer"`, `aria-live="off"`, an sr-only "Time left" (`live.clockLabel`) before the digits. Only the capsule
   re-renders on a tick.
2. **`PhaseBar({ count, current, offline? })`** — `count` = the drop's `phases.length`, `current` its `phaseIndex`.
   One segment per phase, 6 px high, current `flex-[2.2]` and full colour, past ones 40 % opacity, future ones
   `--c-line`, offline all `--c-offline` (a bar, not text). `role="img"` named by the current phase's name
   (`detail.phases.N`). **Assumption:** PRD §4.3 has four phases (boundaries configurable, the count isn't) and the
   design names and colours four; the contract doesn't bound `phases`, so 1–4 render and anything else throws
   `RangeError` (bad input, like core-ts). Follow-up: a contract request for `phases` `maxItems: 4` if drop-backend
   agrees.
3. **`PhaseBadge({ phaseIndex, resetS })`** — a phase-colour dot + "Hot · 1:00": new `live.phaseBadge` "{phase} ·
   {reset}" (no words) with `detail.phases.N` and `formatCountdown(resetS × 1000)`. Static (no ticker). Same 1–4 rule.
4. **`BidButton`** — a union by `state`, always one `<button>` (so the tap latch survives a state change):
   | state | look | label | tappable |
   | --- | --- | --- | --- |
   | `ready` `{ feeSantim, onBid }` | mint | "Bid · ETB 2" `live.bid` | yes |
   | `back` `{ feeSantim, onBid }` | mint | "Bid back · ETB 10" `live.bidBack` | yes |
   | `sending` | mint-busy, spinner, `aria-busy` | "Placing bid…" `live.loading` (C2) | no |
   | `leading` | white, 2 px `--c-leading` outline, check, `--c-leading` text | "You're leading" | no |
   | `topup` `{ amountSantim, onTopup }` | indigo, plus icon | "Top up ETB 100 to bid" (Q1) | yes |
   | `topup` `{ paused: true }` | grey, plus icon | "Top up to bid" `live.topupBtn` | no (§8.6) |
   | `allused` `{ maxBids }` | grey, lock | "All 10 bids used" (Q2) | no |
   | `daily` | grey, lock | "Daily limit reached" | no |
   | `off` | grey, refresh icon | "Reconnecting…" | no |
   | `ended` | grey | "Drop ended" | no |
   | `practice` `{ onBid }` | mint | "Bid · practice" (no ETB: nothing is charged) | yes |
   56 px, full width. Not tappable = `aria-disabled` (keeps focus and name, like F03a's `Button`); taps ignored.
   **A second tap before the state changes does nothing**: the F03a latch (`TAP_LATCH_MS`, 500 ms) covers the gap
   before the caller sets `sending`, and `sending` blocks until the server answers. The latch moves from `Button`
   into a shared `useTapLatch` hook (same behaviour; Button's tests unchanged) so `BidButton` can draw its own looks.
   "Chargeable" = `ready`, `back`, `topup`: each shows its amount from santim props via `useFormatEtb()`.
5. **`StatusLine`** — a union by `status`: `notYet`, `practice`, `leading`, `outbid { by }`, `topup { balanceSantim,
   nextFeeSantim }`, `allUsed { maxBids }`, `daily { limitSantim }`, `ended`, `offline`. Looks (design-spec §3):
   outbid — `--c-outbid` on `--c-outbid-bg` with an up arrow; leading — `--c-leading` on `--c-leading-bg` with a check;
   neutral (notYet, practice, topup, allUsed, daily, ended) — `text-text-2` with an info icon; offline — `text-text-2`,
   wifi-off icon in `--c-offline`. Copy: `live.notYet`, `live.practiceStatus`, `live.leading`, `live.outbid`,
   `live.topupStatus`, `live.allUsedStatus`, `live.dailyStatus`, `live.endedStatus`, `live.offStatus`. **Announcing**
   (TDD §9 "announce only phase changes, outbid and result"): an always-mounted sr-only `aria-live="assertive"` region
   holds the outbid text only while outbid (the visible line is `aria-hidden` then, so it is read once); other changes
   aren't announced by the line (F06's toast slot and banner region carry those).
6. **`SpendBar({ bidsLeft, spentSantim, maxSpendSantim, todaySpentSantim?, dailyLimitSantim? })`** — "Bids left 6"
   (`live.leftLabel`) · "Spent ETB 28 / ETB 168" (`live.spentLabel` + new `live.spentOf` "{spent} / {max}", both
   amounts through `formatEtb` — the design's "/ 168" without "ETB" would need a second formatter: Deviation) · a 6 px
   bar (`aria-hidden`; the text says it), amber (`--c-outbid`) when `spent ≥ max`. The today line (`live.today`)
   shows when both today props are given and `today × 5 ≥ limit × 4` (≥ 80 %, integers), amber; red (`--c-phase-4`,
   4.9:1) when `today ≥ limit`. The bar's width is the only division (a display ratio, clamped to 100 %, never shown
   as a number).
7. **`FeedRow({ handle, phoneMask, seq, at, serverOffsetMs, you?, bot? })`** — an `<li>` (the caller's `<ul>`), ≥ 46
   px: the handle's initial in a circle (`aria-hidden`), the handle, "(you)" (`live.you`) on a highlighted row
   (`--c-practice-bg`), "#12" (new `live.seq` "#{seq}", no words) and "6 s ago" on the handle's line, the phone line
   below at the row's full width (Phase 2: a right-hand column squeezed Amharic onto three lines). Phone line: `bot` →
   "Practice bot" (`live.bot`, F08); else the API's `phoneMask` through the privacy guard (decision 9), or
   `live.verified`. "Ago": new core-ts `agoParts({ atMs, clientNowMs, serverOffsetMs })` → `{ minutes, seconds }`
   (whole, never below 0) on `useNow(1000)`: 0 → "now" (`live.now`), under a minute "6 s ago" (`live.ago`), then
   "4 min ago" (new `live.agoMin`). The phone line may wrap rather than truncate.
8. **`LeaderRow({ handle, phoneMask, bidCount, you })`** — 64 px: "Leading now" (`live.leaderLabel`), initial, handle
   (+ "(you)"), phone line (same guard), and the drop's bid count over "bids" (`live.bidsLabel`, a stat label, so no
   plural). `you` → `--c-leading-bg` with `--c-leading` label (design-spec §5 "green bg when it's you"). F06 omits
   the row when there is no leader.
9. **Privacy guard** `shownMask(phoneMask)` (`packages/ui/src/phone-mask.ts`): returns the API's string only if it
   looks masked — contains "•" and at most 6 digits (`+251 9•• ••• •42` has 6) — with no-break spaces so it never
   splits; otherwise `null` → "number hidden". Defence in depth: a backend bug that sends a full number shows the
   hidden copy, never the number (rule 9).
10. **Haptics** `haptic("placed" | "outbid")` (`packages/ui/src/haptics.ts`): `navigator.vibrate(30)` /
    `navigator.vibrate([30, 80, 30])`, only where `navigator.vibrate` is a function; never throws. F06 calls it
    on the `201` and on the outbid `you` event (Deviation: the ms are chosen, the design gives none).
11. **Icons added**: `ArrowUpIcon` (outbid), `RefreshIcon` (off), `PlusIcon` (topup); drawn like F03a's (Deviations).
12. **Stories** are titled `DesignSystem/<Component>` and named after the state; ticking stories (live, final,
    offline) derive a deadline that re-arms itself 1 s before it runs out, so a state holds while the harness checks
    it. PhaseBar stories have no text of their own (an image named by its phase): `NO_TEXT` in `stories.test.tsx`.
13. **Merge order**: nothing else in flight touches `packages/ui` (F03a, F03c, F02c are merged).

**Changed in review (Phase 3, report › Review findings):** `ClockCapsule` — `phaseIndex` only on `live`; `paused`
takes `pausedAt: string | null` (null: no digits, L1); the face is memoised. `StatusLine` — only *becoming* outbid is
announced, the region clears after 3 s and the visible line is never `aria-hidden` (A1); amounts in wrapping text use
no-break spaces (`no-break.ts`, D2), also in `SpendBar`. `SpendBar` — `today={{ spentSantim, limitSantim }}` (Q6);
amber with no bids left (M2). `FeedRow` — `kind: "bidder" | "bot"` (Q5), memoised (P2), `#seq · age` on the handle's
line. `LeaderRow` — no phone line and no `phoneMask` prop, so it keeps 64 px (D1); "1 bid" plural. `shownMask` — any
numeral (`\p{N}`), and at most 3 after the country code (SEC1/SEC2). `BidButton` — paused top-up shows a lock (D6);
exhaustive switch (Q2); the latch drops on hide (Q1). `{count}` copy is `{count, plural, …}` (M1/A3).

## Design

No API, no socket, no idempotency keys, no query keys, no error codes handled: `packages/ui` is presentational (lint
bans fetch and data libraries there). Where F06 plugs these in:

- **`useLiveDrop` fields → props** (F05/F06): `snapshot.deadlineAt` → `ClockCapsule.deadlineAt`; `serverOffsetMs`
  (pong) → `serverOffsetMs`; `paused.serverTime` → `pausedAt`; `connection === "stale"` → `mode: "offline"`, `PhaseBar
  offline`, `BidButton off`, `StatusLine offline`; `phaseIndex`/`resetS`/`phases.length` → `PhaseBar`/`PhaseBadge`;
  `you.isLeader` → `leading`; `you.nextFeeSantim` → `feeSantim`; `you.balanceSantim` → `StatusLine topup`;
  `you.spentSantim`, `snapshot.maxSpendSantim`, `ladderSantim.length − you.bidsUsed` → `SpendBar`;
  `you.todaySpentSantim`/`dailyLimitSantim` → the today line and `daily`; `recentBids[]` (`bidRow`: `seq`, `handle`,
  `phoneMask`, `at`) → `FeedRow`; `leaderHandle`/`leaderPhoneMask`/`bidCount` → `LeaderRow`. Events that change them:
  `snapshot`, `bid`, `phase.soon`, `paused`/`resumed`, `closed`, `you`, `pong`.
- **Error codes → states** (design-spec §6, F06): `TOO_LATE` → `ended`; `ALREADY_LEADING` → `leading`;
  `NO_BIDS_LEFT` → `allused`; `INSUFFICIENT_FUNDS` → `topup` (+ `StatusLine topup`); `LIMIT_REACHED_DAILY` → `daily`;
  network/stale → `off`.
- **ETB amounts shown** (all santim props → `useFormatEtb()` at render): BidButton `feeSantim` ("Bid · ETB 2", "Bid
  back · ETB 10"), `amountSantim` ("Top up ETB 100 to bid"); StatusLine `balanceSantim` + `nextFeeSantim`,
  `limitSantim`; SpendBar `spentSantim` / `maxSpendSantim`, `todaySpentSantim` / `dailyLimitSantim`. No amount literal
  in `packages/ui`; stories pass sample santim.
- **Time**: ClockCapsule — `remainingMs` + `formatCountdown`, `useNow(250)`; FeedRow — new `agoParts`, `useNow(1000)`;
  PhaseBadge — `formatCountdown(resetS × 1000)`. No `setInterval` outside `useNow`.
- **i18n keys** — new: `live.clockLabel` "Time left" / "የቀረው ጊዜ", `live.phaseBadge` "{phase} · {reset}",
  `live.spentOf` "{spent} / {max}", `live.seq` "#{seq}", `live.agoMin` "{n} min ago" / "ከ{n} ደቂቃ በፊት",
  `live.topupAmountBtn` (Q1); changed: `live.allUsedBtn`, `live.allUsedStatus`, `live.sheetBids` (Q2). Used:
  `live.bid`, `bidBack`, `bidPractice`, `loading`, `leading`, `outbid`, `notYet`, `practiceStatus`, `ended`,
  `endedStatus`, `topupStatus`, `topupBtn`, `dailyStatus`, `dailyBtn`, `today`, `offStatus`, `offBtn`, `leftLabel`,
  `spentLabel`, `leaderLabel`, `bidsLabel`, `you`, `bot`, `verified`, `now`, `ago`; `detail.phases.0–3`. Drafts go to
  `packages/i18n/README.md` for the copywriter.

## Screens and states

Frames DesignSystem and DesignSystem2 (not exported; checked against design-spec §2–§3 and §5). Each row is reached by
its story; screenshot `e2e/screenshots/DesignSystem-<component>-<state>-{am,en}.png` (360 × 800, `pnpm screens --grep
DesignSystem`). Story ids are checked against `storybook-static/index.json` in Phase 2.

| Frame | Component | State | Story id | Screenshot |
| --- | --- | --- | --- | --- |
| DesignSystem2 | ClockCapsule | live (0:52, Hot ring) | `designsystem-clockcapsule--live` | `DesignSystem-clockcapsule-live` |
| DesignSystem2 | ClockCapsule | live in each phase colour | `--phases` | `DesignSystem-clockcapsule-phases` |
| DesignSystem2 | ClockCapsule | final ≤ 10 s (red, pink ring, pulse) | `--final` | `DesignSystem-clockcapsule-final` |
| DesignSystem2 | ClockCapsule | offline (grey, still counting) | `--offline` | `DesignSystem-clockcapsule-offline` |
| DesignSystem2 | ClockCapsule | paused (grey, stood still) | `--paused` | `DesignSystem-clockcapsule-paused` |
| DesignSystem2 | ClockCapsule | ended (0:00 grey) | `--ended` | `DesignSystem-clockcapsule-ended` |
| DesignSystem2 | PhaseBar | warm-up / heating / hot / final current | `designsystem-phasebar--warm-up` … `--final` | `DesignSystem-phasebar-{warm-up,heating,hot,final}` |
| DesignSystem2 | PhaseBar | offline (all grey) | `--offline` | `DesignSystem-phasebar-offline` |
| DesignSystem2 | PhaseBadge | the four phases | `designsystem-phasebadge--all` | `DesignSystem-phasebadge-all` |
| DesignSystem2 | BidButton | ready "Bid · ETB 2" | `designsystem-bidbutton--ready` | `DesignSystem-bidbutton-ready` |
| DesignSystem2 | BidButton | back "Bid back · ETB 10" | `--back` | `DesignSystem-bidbutton-back` |
| DesignSystem2 | BidButton | sending | `--sending` | `DesignSystem-bidbutton-sending` |
| DesignSystem2 | BidButton | leading | `--leading` | `DesignSystem-bidbutton-leading` |
| DesignSystem2 | BidButton | topup | `--topup` | `DesignSystem-bidbutton-topup` |
| DesignSystem2 | BidButton | topup paused (final phase) | `--topup-paused` | `DesignSystem-bidbutton-topup-paused` |
| DesignSystem2 | BidButton | all used | `--all-used` | `DesignSystem-bidbutton-all-used` |
| DesignSystem2 | BidButton | daily | `--daily` | `DesignSystem-bidbutton-daily` |
| DesignSystem2 | BidButton | off | `--off` | `DesignSystem-bidbutton-off` |
| DesignSystem2 | BidButton | ended | `--ended` | `DesignSystem-bidbutton-ended` |
| DesignSystem2 | BidButton | practice | `--practice` | `DesignSystem-bidbutton-practice` |
| DesignSystem2 | StatusLine | not yet / practice / leading / outbid / topup / all used / daily / ended / offline | `designsystem-statusline--not-yet` … `--offline` | `DesignSystem-statusline-<state>` |
| DesignSystem2 | SpendBar | start (0 spent) | `designsystem-spendbar--start` | `DesignSystem-spendbar-start` |
| DesignSystem2 | SpendBar | midway | `--midway` | `DesignSystem-spendbar-midway` |
| DesignSystem2 | SpendBar | maxed (amber) | `--maxed` | `DesignSystem-spendbar-maxed` |
| DesignSystem2 | SpendBar | near limit ≥ 80 % (C11, amber) | `--near-limit` | `DesignSystem-spendbar-near-limit` |
| DesignSystem2 | SpendBar | at limit 100 % (red) | `--at-limit` | `DesignSystem-spendbar-at-limit` |
| DesignSystem2 | FeedRow | feed (masked, hidden, you, now, minutes ago) | `designsystem-feedrow--feed` | `DesignSystem-feedrow-feed` |
| DesignSystem2 | FeedRow | practice bots | `--bots` | `DesignSystem-feedrow-bots` |
| DesignSystem2 | LeaderRow | someone else | `designsystem-leaderrow--other` | `DesignSystem-leaderrow-other` |
| DesignSystem2 | LeaderRow | you (green) | `--you` | `DesignSystem-leaderrow-you` |

## Files

| File | Why |
| --- | --- |
| `packages/ui/src/clock-capsule/ClockCapsule.tsx` + `.stories.tsx` + `.test.tsx` | new (decision 1) |
| `packages/ui/src/phase/PhaseBar.tsx`, `PhaseBadge.tsx`, `phases.ts`, `PhaseBar.stories.tsx`, `PhaseBadge.stories.tsx`, `Phase.test.tsx` | new (decisions 2–3); `phases.ts` holds the index → colour/name map and the 1–4 check |
| `packages/ui/src/bid-button/BidButton.tsx` + `.stories.tsx` + `.test.tsx` | new (decision 4) |
| `packages/ui/src/button/use-tap-latch.ts`, `Button.tsx` | the latch moves into a hook both buttons use (no behaviour change; Button's tests unchanged and green) |
| `packages/ui/src/status-line/StatusLine.tsx` + `.stories.tsx` + `.test.tsx` | new (decision 5) |
| `packages/ui/src/spend-bar/SpendBar.tsx` + `.stories.tsx` + `.test.tsx` | new (decision 6) |
| `packages/ui/src/feed-row/FeedRow.tsx`, `LeaderRow.tsx`, `Avatar.tsx`, `FeedRow.stories.tsx`, `LeaderRow.stories.tsx`, `FeedRow.test.tsx` (both rows) | new (decisions 7–8); the initial circle shared by both |
| `packages/ui/src/phone-mask.ts` + `.test.ts` | new: the privacy guard (decision 9) |
| `packages/ui/src/no-break.ts` | new (review D2): an amount never splits from its "ETB" in wrapping text |
| `packages/ui/src/feed-row/FeedRow.render.test.tsx` | new (review Q4/P2): a tick re-renders only the age; a new bid only the new row |
| `packages/ui/src/haptics.ts` + `.test.ts` | new (decision 10) |
| `packages/ui/src/hooks/use-now.ts`, `use-now.test.tsx` | `number \| null` (spec note 1) |
| `packages/ui/src/states/States.tsx`, `States.test.tsx` | G6 renders the placeholder for a `null` now |
| `packages/ui/src/icons.tsx` | `ArrowUpIcon`, `RefreshIcon`, `PlusIcon` |
| `packages/ui/styles.css` | `--animate-clock-pulse` + keyframes |
| `packages/ui/src/index.ts` | exports |
| `packages/ui/src/stories.test.tsx` | `COVERAGE` and `STATE` rows for the new components |
| `packages/ui/README.md` | the new components |
| `packages/core-ts/src/clock.ts`, `clock.test.ts`, `index.ts`, `index.test.ts`, `README.md` | `agoParts` (decision 7) |
| `packages/i18n/src/messages/en.json`, `am.json` | the keys in Design |
| `packages/i18n/README.md` | the new drafts for the copywriter |
| `e2e/stories.spec.ts` | the final pulse under reduced motion / no preference in Chromium (the bid button's focus on lock is a jsdom test: the stories are static) |
| `.claude/skills/frontend-patterns/SKILL.md` | "Live room": compose the bar from the kit (asks first) |
| `docs/tasks/F06/spec.md` | notes: the fresh-`Date.now()` tap rule, the props mapping, topup paused in phase 4, the leader's mask after `bid` events |
| `docs/tasks/F03b/spec.md`, `docs/tasks/README.md`, `docs/tasks/F03/spec.md` | status (F03 is done when F03b is) |
| `docs/tasks/F03b/plan.md`, `report.md` | this plan; the report |

## Acceptance criteria → tests

| AC | Test | How it proves it |
| --- | --- | --- |
| 1 every state, am + en | `packages/ui/src/stories.test.tsx` › "every state in the coverage table has a story" + "<title> › <story> renders in am / en" + `STATE` checks | a missing story, a render error, `TODO(am)` on screen, or a story whose DOM isn't its state (`data-look`, `aria-busy`, the fee text, the today line) fails |
| 1 screenshots | `e2e/story-screens.spec.ts` → the PNGs in the Screens table | looked at against design-spec §3/§5 (report › Screens) |
| 2 axe | `e2e/stories.spec.ts` › "<title> › <story> in <locale>" › "no axe violations" | WCAG 2.2 A/AA in Chromium on every new story |
| 3 targets, Amharic | same test › "touch targets are at least 48 × 48 px" / "Amharic text is at least 13 px…" / "nothing is wider than the 360 px screen" | the bid buttons; every Ethiopic text node (status, spend, feed, badge) |
| 4 server time | `ClockCapsule.test.tsx` › "shows the server's time left: the offset is applied" / "0:00 only at the deadline, 0:01 a millisecond before" | fake timers, a fixed +3 s offset; exact `0:49`, `0:48`; `0:01` at −1 ms |
| 4 one ticker | `ClockCapsule.test.tsx` › "clocks share the one 250 ms ticker" | two capsules → `vi.getTimerCount() === 1` |
| 4 final + reduced motion | `ClockCapsule.test.tsx` › "final from 10 s left, not at 10.001 s; it pulses only where motion is allowed; grey at 0" / "paused stands still at the pause's server time, grey, and doesn't pulse" / "paused with no pause time (a snapshot during a pause): no digits at all, grey, no ticker" / "live → paused → live on one clock…" / "final → live when a bid moves the deadline out…" / "offline keeps counting from the last deadline, grey…" / "ended reads 0:00, grey"; `e2e/stories.spec.ts` › "Clock pulse with prefers-reduced-motion: no-preference / reduce" | `data-look` per case; `animation-name` `clock-pulse` vs `none` in Chromium |
| 4 static HTML | `ClockCapsule.test.tsx` › "renders a placeholder, not a huge time, from the server snapshot"; `use-now.test.tsx` › "is null in the exported HTML (the server snapshot), never a 0 a clock would count from"; `States.test.tsx` › "in the exported HTML it shows a placeholder, never a countdown from 0" | `renderToString` → `–:––`, no digits |
| 5 price on the button | `BidButton.test.tsx` › "every chargeable state shows its amount from santim: Bid · ETB 2, Bid back · ETB 10, Top up ETB 100 to bid" / "in Amharic too" / "practice says practice and no ETB: nothing is charged" | exact strings |
| 5 aria-busy | `BidButton.test.tsx` › "sending: aria-busy, locked, keeps focus, says Placing bid…" | attributes + focus after a re-render |
| 5 never twice | `BidButton.test.tsx` › "two taps before the state changes call onBid once" / "after the answer, a tap is a new action — but not the second half of a double tap" / "the top-up tap calls onTopup once; paused (final phase) never" / "a latch cut short by hiding (React Activity) doesn't leave the button dead when it shows again" / `<state>: "<label>", locked, focusable, no ETB` (one per locked state) | `onBid` call counts with fake timers across ready → sending → leading → back |
| 6 santim only | `SpendBar.test.tsx` › "bids left and Spent ETB 28 / ETB 168 from santim" / "the today line: hidden at 79 %, amber at 80 %, red at 100 % (integers)" / "amber bar at max, not a santim before" / "amber when no bids are left, even under the max…"; `StatusLine.test.tsx` › "topup and daily read their amounts from santim, all used the drop's own ladder" / "Amharic: the amount stays with its ETB…" | exact strings at the integer boundaries, amounts joined by a no-break space |
| 6 masks | `FeedRow.test.tsx` › "the initial, the handle, the API's mask as given (on one line), #seq and the age" / "no mask → Verified telebirr user · number hidden" / "a mask that isn't masked is hidden, never shown" / "no other number on the row than the mask, #seq and the age" / "practice bots say Practice bot, never a number…"; `FeedRow.test.tsx` › LeaderRow › "two lines of text and no phone line, so it keeps its 64 px; no number but the bid count"; `phone-mask.test.ts` › all three | digits on screen = only those allowed |
| Outbid announcement | `StatusLine.test.tsx` › "becoming outbid is announced once, assertively; then the region clears…" / "a new leader while you're still outbid isn't announced again" / "outbid → offline → outbid (a reconnect) isn't announced again; leading → outbid is" / "mounted already outbid (a reload) announces nothing" | region text across status changes, fake timers |
| FeedRow age, render scope | `FeedRow.test.tsx` › "now, 6 s ago, 4 min ago — on the server's clock" / "the server offset is applied…" / "rows share one 1 s ticker"; `FeedRow.render.test.tsx` › "a tick re-renders only the age, not the row" / "a new bid above it doesn't re-render a row whose props didn't change"; `clock.test.ts` › agoParts (4 tests) | fixed offset, fake timers; render counts |
| Haptics | `haptics.test.ts` › "one short pulse when a bid is placed, two when outbid" / "no vibrate (iOS, a desktop browser), no call and no throw" / "a WebView whose vibrate throws doesn't break the bid" | stubbed `navigator.vibrate` |
| Button unchanged | `Button.test.tsx` (existing, all green after the latch moves) | regression guard for `useTapLatch` |

## Risks

- **Money:** every amount comes from santim props through `useFormatEtb()`; no literal (168, 10, 2) in `packages/ui`;
  thresholds are integer comparisons (`today × 5 ≥ limit × 4`); the bar width is the one display ratio. Max spend is
  the API's. Tests assert exact strings at the boundaries. `money-reviewer` (`touches_money`).
- **Live/clock:** core-ts only (`remainingMs`, `formatCountdown`, new `agoParts`); offset from the caller; one
  `useNow` per interval (250 ms clock, 1 s feed); no `setInterval` of their own; `0:00` only at the deadline; paused
  freezes at the server's pause time; `useNow` can't hand a 0 to a clock any more. The tap-at-0 rule is F06's (spec
  note). `live-clock-reviewer` (`touches_live`).
- **Privacy/security:** rows show only the API's mask through a guard that hides anything not masked; no storage, no
  network, no `dangerouslySetInnerHTML`; handles render as text. `security-reviewer` (`touches_security`).
- **Accessibility:** `aria-disabled` keeps focus on the locked bid button; `aria-busy` + visible "Placing bid…";
  `role="timer"` `aria-live="off"` with an sr-only label; outbid assertive once; reduced motion → no pulse; offline
  colour never as text; axe in Chromium on every story.
- **Bundle:** no app imports the new parts yet; `sideEffects` keeps them out of the JS; the CSS grows a little
  (Tailwind scans `packages/ui/src`). F03c's figure is the baseline; `pnpm size` records the new one.
- **Size of the PR:** ~1,700 changed lines with stories and tests, one area (the live-room kit, itself a split of
  F03), so no further split.

## Out of scope

Wiring to `useLiveDrop` and the bid mutation, the bottom bar's layout, the hint line ("Next bid ETB 10 · then ETB
15"), the C1 first-bid sheet, the toast and phase-banner content, the quick top-up chips' behaviour (F06/F07); the
practice engine (F08); exporting the frames; visual-regression baselines.
