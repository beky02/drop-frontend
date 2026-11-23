# F06f — Live-room polish — report

## Review brief
- **L2 (live, money's answer):** `RoomGate` in `apps/miniapp/src/features/live/live-room-screen.tsx` holds the
  stopped screens (4409 → `RoomReplaced`, NOT_FOUND → `RoomNotFound`) for the bid's `hold`, as `leaveFor` already
  did, only while the room has a snapshot to show. Risk: a room kept up ≤ 15 s + 8 s on a socket that is gone.
- **C1 (money, rule 7):** `RoomBar` keeps what C1's button named when it opened (`c1Named`: free, or the fee) and
  closes C1 in the same render when the room's button stops matching. A bar tap that opens a sheet hushes the
  sheet's answers for `TAP_LATCH_MS`; `onConfirm` ignores taps while hushed.
- **SEC1 (security):** tests only (`bid.test.tsx`), plus `handOver()` and `sent` in `apps/miniapp/src/test/live-room.tsx`.
- **Amharic layout (UI):** the app bar is a grid (badge beside the title, subtitle full width); `FeedRow`
  (`packages/ui`) wraps the age before cutting the handle; the ended header "Ended · 1,284 joined" (`live.endedSub`,
  en + am), driven by the bar's `over` (`onOver` → `Room` → `RoomHeader`).
- **User's decisions (plan gate):** G1 SEC1 proven by breaking guards; G2 the ended copy; G3 the 0.10.2 sync later.
- **Not done:** the backlog's other live-room rows; the contract sync; the window after a same-person hand-over
  before `/me` answers (Gaps).

## Tests proven
Each new test was seen red, then green. L2, C1 and the header are bugs on main: their tests fail on main's code
(`bd0a238`) for the reason they guard. SEC1 guards F06b's behaviour (plan G1): each guard was removed once in
`use-bid.ts`, the tests run, and the file restored.

| test | what was broken | result |
| --- | --- | --- |
| bid › "L2: close 4409 while a bid is in flight: its answer first, then the generic error" | main's gate (no hold before `stopped`) | red: "Something went wrong" replaced the room at once |
| bid › "L2: the socket's NOT_FOUND while a bid is in flight: its answer first, then not found" | main's gate | red: "This drop isn't available" at once |
| bid › "SEC1: a hand-over to someone else mid-bid: their room isn't locked, and the answer isn't theirs" | owner filter matching any owner (`variables.owner !== null`) | red |
| bid › "SEC1: a hand-over to someone else mid-bid…" | `haptic("placed")` without `as.current()` | red (`vibrate` called) |
| bid › "SEC1: the resend never goes out for the next identity" | `...as.middleware` removed from the bid's request | red: 2 bid requests, the second with the next identity's token |
| bid › "SEC1: the resend never goes out…" | owner filter matching any owner | red |
| bid › "SEC1: a hand-over back to the same person keeps the lock and the answer" | owner filter dropped (identity only) | red: the bar not `sending` |
| bid › "C1 closes when the free bid it named stops being free under it (F06d M2/L3)" | main's `sheetFits` | red: "Got it, bid ETB 2" on the open C1 |
| bid › "a double tap on the bar's first bid doesn't confirm the C1 it opened (F06d)" | main's `onBid`/`onConfirm` (no hush) | red: 1 bid sent by the second tap |
| live-room › "C8: the ended room's header says Ended, without the phase badge (F06b D4)" | main's header | red: "Live · 1,284 joined" |
| live-room › "Amharic: the ended header is translated" | main's header | red: "ቀጥታ · 1,284 ተቀላቅለዋል" |
| bid › "TOO_LATE before the phone's clock reaches 0:00: the header says Ended too (F06b D4)" | the header's first version (its own tick, plan D6) | red: "Live · 1,284 joined" |

Review fixes (`3ad1780`), each broken once after it was green:

| test | what was broken | result |
| --- | --- | --- |
| bid › "L2: the room kept up for the answer is locked: no bid on a stopped socket (review L1)" | `shownConnection` returning `live.connection` (and on `c65596c`, before the fix) | red: "you're leading" on the toast, the bar `back`, a second bid sent |
| bid › "L2: close 4409 while a bid is in flight…" (A1, M1 checks added) | the banner's `live.stopped === null` removed | red: "Reconnecting… your bids are safe" during the toast |
| bid › both L2 tests (M1: the exact toast) | `shownConnection` returning `live.connection` | red: "Bid #5 placed.ETB 10 · you're leading" |
| bid › "C1 closes when the fee it named changes under it (review M2)" | C1's pin without the fee (`"fee"`) | red: C1 still open |
| bid › "a tap at 0:00 sends nothing and shows ended…" (Q4 checks added) | the bar reporting only `over === true` | red: the header stuck on "Ended" after the reset |
| bid › "C1 closes when the free bid it named stops being free under it" (A2 check added) | `Sheet` not giving focus back to its opener | red: focus not on the bid button |

Q3 (the next identity's exact token and a well-formed key) strengthens an assertion; the bug it guards (a tap sent
with no token or another one) can't be produced without breaking the session, so it wasn't broken separately.

Changed tests (plan D3): bid › "the max from the API before the first bid…", "once per user and drop…" and "a first
bid: the ask, then C1…" tapped "Got it" 10 ms after the bar opened C1, which is now the double tap; each waits out
`TAP_LATCH_MS` first. Same in `e2e/live-room.spec.ts` and `e2e/live-demo.spec.ts` (600 ms, as the first already did
before its second tap).

## Self-review
- Server is right: L2 shows the server's answer before the stopped screen; C1 closes rather than sending what the
  user didn't agree to; nothing is patched or shown before the server says.
- Money: no amount added or moved; `formatEtb` untouched; no `/ 100`, `toFixed`, `parseFloat` in the diff.
- Clock: no new timer or `Date.now()`; the header's "over" is the bar's (one `EndWatch` on the shared ticker).
- Idempotency: unchanged; SEC1 asserts the next identity's tap is a new key with its own token.
- New values: `c1Free` read by `sheetFits` and C1's `free` only; `barOver` by `RoomHeader` only.
- Async tests: L2/SEC1 assert after the held bid is released and the timers run; the toast checks follow the
  answer's arrival (`bids(room)` first).
- Static export: no route, config or server feature touched.
- Boundaries and privacy: no new import across packages; no phone number shown.
- Copy: `live.endedSub` in en and am; no banned words.
- Screens: the live room's states (all but loading and offline, which have no app bar or feed), the demo panel and
  the FeedRow stories re-taken (68 PNGs, `pnpm screens --grep …`); the changed ones looked at (Screens).
- Docs: the plan's Files and AC → tests match the code (D6 updated while implementing).

## Automated gate
| Check | Result | Command |
| --- | --- | --- |
| typecheck, lint (boundaries), unit (api 444, config 57, telebirr 15, core-ts 140 incl. golden 12, i18n 19, live 217, ui 449, miniapp 765, root 118), i18n keys, contract types, format, static export (source) | PASS | `pnpm check` (in `pnpm verify`) |
| static export build (live and mock) | PASS | `pnpm build`, `pnpm build:mock` |
| size-limit | PASS | `pnpm size` |
| Playwright: live build 14, static (mock, e2e + axe) 242, dev 2, stories 234 | PASS, first run, no retries | `pnpm verify` |

`pnpm verify` on `808b7c1`: exit 0. Size: `/drop/live` 266.89 kB gz (F05g: 266.57), `/drop` 265.84, `/` 257.88,
others ≤ 244.91; budget 300 kB.

**Final gate:** `pnpm verify` on `3ad1780` (after the review fixes): exit 0, first run, no retries. Unit: miniapp 767
(+2), the rest as above; Playwright live 14, static 242, dev 2, stories 234. Size: `/drop/live` 266.95 kB gz,
`/drop` 265.84, `/` 257.88; budget 300 kB.

## Acceptance criteria
| AC | Status | Evidence |
| --- | --- | --- |
| 1 — L2 | met | bid › "L2: close 4409 while a bid is in flight…", "L2: the socket's NOT_FOUND while a bid is in flight…", "L2: the room kept up for the answer is locked…": red on main / before `3ad1780`, green after |
| 1 — SEC1 | met (G1) | bid › "SEC1: a hand-over to someone else mid-bid…", "SEC1: the resend never goes out for the next identity", "SEC1: a hand-over back to the same person keeps the lock and the answer": each red with its guard broken (4 guards), green as built |
| 1 — C1's label | met | bid › "C1 closes when the free bid it named stops being free under it (F06d M2/L3)", "C1 closes when the fee it named changes under it (review M2)", "a double tap on the bar's first bid doesn't confirm the C1 it opened (F06d)": red on main, green after |
| 2 — Amharic layout | met | screens below (am, en); live-room › "C8: the ended room's header says Ended…", "Amharic: the ended header is translated"; bid › "TOO_LATE before the phone's clock reaches 0:00…" |
| 3 — `pnpm verify` | met | exit 0 on `808b7c1` and on `3ad1780` after the review fixes (Final gate) |

## Screens
All at 360 × 800 in `e2e/screenshots/`, re-taken after the review fixes (`pnpm screens --grep …`, 68 passed). No
frames are exported: compared with design-spec §3 and §5.

| frame | state | am | en | matches? |
| --- | --- | --- | --- | --- |
| C5 | the feed ("(you)" rows) and the app bar | live-c5-outbid-am.png | live-c5-outbid-en.png | yes, with Deviations 1–2: the subtitle on one line, the handle whole |
| C8 | ended: "Ended · 1,284 joined", grey dot, no badge | live-c8-ended-am.png | live-c8-ended-en.png | yes (G2 copy) |
| C8 | too late: the header ended with the bar | live-c8-too-late-am.png | live-c8-too-late-en.png | yes |
| C1 | the sheet over the bar | live-c1-sheet-am.png | live-c1-sheet-en.png | yes, unchanged |
| C4, C6, C7, C9a–c, C10, C11, spectator, paused… | the app bar (badge, subtitle) in every room state | live-*-am.png | live-*-en.png | yes: one subtitle line, the badge 4 px off the top (review D1) |
| — | FeedRow stories | DesignSystem-feedrow-feed-am.png | DesignSystem-feedrow-feed-en.png | yes: one line when it fits |

## Review findings
One pass by eight reviewers (spec, quality, money, live-clock, security, design-match, a11y-i18n, perf-budget;
contract-keeper not run: no API call, handler or fixture changed). Fixes in `3ad1780`, each proven red then green
(Tests proven). **No re-review** (the user's rule: no BLOCKER was raised).

| id | reviewer | severity | summary | decision |
| --- | --- | --- | --- | --- |
| L1 (= SEC note, M note, A1) | live-clock (also security, money, a11y) | MAJOR | after NOT_FOUND (and 4409 for ≤ 3 s) the room kept up for the bid's answer looked live: "you're leading", the bar biddable again after the settle, a second bid sent, the hold re-armed; "Reconnecting…" announced though nothing reconnects | fixed in `3ad1780`: `shownConnection` (stale once `stopped`) for the bar, feed, clock and toast; no C10 banner once stopped |
| M1 | money | MINOR | the L2 tests checked only "Bid #5 placed." | fixed: exact toast "Bid #5 placed.ETB 10" (it caught L1's "you're leading") |
| M2 (= Q5) | money, quality | MINOR | C1 pinned free-or-paid, not the fee; the kept label never showed (the close is what guarantees it) | fixed: `c1Named` pins the fee too; the label is the room's, the close guarantees it; test added |
| Q2 | quality | MINOR | the header copied the clock's ended rule | fixed: one `isOver` for both |
| Q3 (= SEC1) | quality, security | MINOR | "their token" asserted as "not the tapper's" | fixed: `Bearer mock-access-2` and a well-formed key |
| Q4 | quality | MINOR | the header back to "Live" after a reset untested | fixed: asserted in the B9/L1 test |
| L3 | live-clock | MINOR | the header flipped one frame after the bar (effect) | fixed: `useLayoutEffect` |
| A2 | a11y-i18n | MINOR | no focus check after C1 closes under the user | fixed: focus back on the bid button |
| D1 | design-match | MINOR | the badge flush with the top edge | fixed: `pt-1` (the bar stays 52 px) |
| S1 | spec-verifier | MINOR | the report lacked AC, Screens, Deviations and Gaps | fixed: this report |
| S2 | spec-verifier | MINOR | the plan said two changed C1 tests (three) | fixed |
| P2 | perf-budget | MINOR | `/` and `/drop` sizes swapped in the report | fixed |
| Q1 (= P1) | quality, perf-budget | MINOR | `over` reported up through an effect re-renders the whole room once per flip | follow-up: the flip happens about once per drop (a few ms); lifting the clock state into `Room` is a larger change than this task's; L3 removed the frame lag |
| L2 | live-clock | MINOR | the ask's Yes → C1 isn't hushed | rejected: the ask and C1 share the sheet's primary button, whose own latch drops that tap — covered by F06d's "a double tap on Yes doesn't confirm C1" |
| L4 | live-clock | MINOR | the held 4409 room's button reads "Reconnecting…" though nothing reconnects | follow-up: a stopped room's own hint is new copy; the banner (the announced part) is gone (A1), the button is locked |
| D2 | design-match | MINOR | an Amharic "(you)" row wraps to three lines (~71 px vs §5's 46 px) | Deviation 2 (plan D5, approved); follow-up: a short Amharic age for the copywriter |
| D3 | design-match | MINOR | the title still reads "Live drop" after the end | not changed: it is the room's name in every state (design-spec §5), and G2 covered the subtitle; a new ended title would be new copy (the user's call) |
| D4 | design-match | MINOR | "Leading now" over an ended drop (older than F06f) | follow-up (backlog) |
| SEC2 | security | MINOR | the same-person hand-over window before `/me` | Gaps (out of scope, plan) |

Notes: perf found no new timer, dependency or request; +0.32 kB on `/drop/live`. Security found no token, phone or
cross-identity leak. Money's worked ladder checks (ETB 168 = 10 + 158; bid #5 at ETB 10) agree with the tests.

## What changed
- A bid's answer is shown before the "replaced" (4409) or "not available" screen; the room kept up for it is locked
  and never says "you're leading" or "Reconnecting…".
- C1 never changes its button under the user's finger: it closes when the free bid or the fee it named changes, and
  the second tap of a double tap on the bar can't confirm it.
- Tests for a hand-over mid-bid: the answer, the lock and the resend stay with the tap's identity.
- Amharic at 360 px: the app bar's subtitle on one line, feed handles whole, and "Ended · 1,284 joined" once the drop
  is over.

## Deviations from the design
1. **The app bar's badge sits beside the title**, not centred on both lines (plan D4): the subtitle runs the bar's
   full width so Amharic fits on one line. Source: design-spec §5 lists the bar's content, not its arrangement.
2. **An Amharic feed row can be taller than 46 px** (plan D5): when the handle, "(you)", `#seq` and the age don't fit,
   the age wraps under them rather than cutting the handle. The user's own rows with a 4-digit seq wrap (~71 px).
3. **The ended header** ("Ended · 1,284 joined", grey dot, no badge) has no design source; English approved at the
   plan gate (G2), Amharic drafted for the copywriter.

## Contract requests
None. The contract sync to 0.10.2 (wording only) is its own PR (G3).

## Gaps
- **The same-person hand-over before `/me` answers:** the owner isn't known yet, so the lock lifts for that moment
  and a tap would send a second request with a new key (F06d D2's window). The server refuses it (`expectedBidNumber`
  → 409 FEE_CHANGED): no double charge. Tested after `/me` only (review SEC2).
- **jsdom's click doesn't focus:** A2's focus check focuses the button before the tap, as a browser tap does; the
  real focus return is Playwright's (F06b A4).
- **An Amharic feed row near the wrap point** can change height as its age ticks ("ከ9" → "ከ10"); not seen in the
  screens (design note).
- No exported frames: screens compared with design-spec only. The real backend wasn't used (the fakes send the
  contract's messages and close codes).
- The review fixes weren't re-reviewed (the user's rule); each is proven by its test.

## Follow-ups
- Q1/P1: one owner for "over" in `Room` (no effect hop), or memoised room parts.
- L4: a stopped room's own hint while the bid's toast shows (new copy).
- D2: a short Amharic age for the feed (copywriter), so the user's rows stay on two lines.
- D4: "Leading now" → the result's wording once the drop has ended.
- D3: an ended title for the app bar, if wanted (copy).
- `contracts: sync 0.10.2` (G3).
