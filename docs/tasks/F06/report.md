# F06a — report

(F06's first sub-task; F06b and F06c follow with their own reports.)

## Review brief
- **What:** `/drop/live?id=` built from the server's state only — no bid is sent yet (F06b). Derivation is pure and
  unit-tested: `features/live/user-state.ts` (one server answer per field: live `you`, else the newer of the last
  `you` and `GET /drops/{id}/me` + `/wallet` + `/me`), `room-state.ts` (every C-state's button, status, hint, spend).
  Screen: `live-room-screen.tsx` (gate → header, notices, feed, pinned bar; error boundaries `room-boundary.tsx`;
  hook `use-room-user.ts`). Route `app/drop/live/page.tsx`, `routes.ts` heading.
- **Kit (`packages/ui`):** `BidButton` `syncing` / `paused` / `monthly`, `StatusLine` `paused` / `monthly`, new
  `ProductRow`; stories and coverage. **i18n:** `live.phaseBanner` with placeholders, five new keys, Amharic drafted
  for them and for `live.spectator` / `live.finalTopupPaused` (native review pending, §7).
- **Test infra:** fake live server control `reply` (`e2e/fake-live-server.ts`, `e2e/live.ts`), `e2e/live-room.ts`
  (18 states), `screens.spec.ts`, `a11y.spec.ts`, `live-room.spec.ts`; harness `apps/miniapp/src/test/live-room.tsx`.
- **Risk:** leading shown only when the user state **and** the snapshot's leader agree (D2); the button's fee and the
  bid number F06b will send come from one object (D1/AC 6); C9a/C9c derivations (free token pays → no limit, no
  top-up); the clock via the kit with the server offset; navigation on end (D5).
- **User's decisions (plan gate):** split F06a/b/c; stay on contract 0.5.0; Q1 monthly limit = C9c look + monthly copy;
  Q2 paused and "Checking your bids…" copy as drafted. Stopped the stale `pnpm dev` fake live server (PID 32480) at
  the user's choice.
- **Not done (deliberately):** the bid send, C1 sheet, free-token ask (F06b); C9a's tap, F7 (F06c); "Full bid log" link
  (no screen exists); the pause reason. The ready/back and C9a buttons are tappable but do nothing until F06b/F06c.
- **Review:** the panel ran while `pnpm verify` was running (to save time); one pass, no re-review of fixes
  ([[no-re-review-for-bug-fixes]]).

## Automated gate
| Check | Result | Command |
|---|---|---|
| typecheck, lint (boundaries), unit, golden, i18n, contract types, format, static export | PASS | `pnpm check` (inside verify) |
| static export build (live), size-limit | PASS | `pnpm build`, `pnpm size` |
| Playwright live project | PASS (14) | `playwright test --project=live` |
| Playwright static (smoke, a11y/axe incl. 36 room states, mocks, session, welcome, live-socket, live-room) | PASS (208) | `playwright test --project=static` |
| Playwright dev | PASS (2) | `E2E_DEV=1 playwright test --project=dev` |
| Storybook stories (axe, 48 px, Amharic, 360 px) | PASS (232) | `E2E_STORIES=1 playwright test --project=stories` |

Final `pnpm verify` on `448305a`: exit 0, no flaky retries. Unit tests: api 425, telebirr 15, core-ts 140 (golden CSVs
unchanged), i18n 19, live 170, ui 445, miniapp 635, scripts/e2e 114. The first run (on `b87b452`) failed 25 axe checks
on the room — fixed in `4e1000a`, see Review findings.

**Size-limit (gzipped, budget 300 kB):** `/drop/live` 260.75 kB (the placeholder was ≈ 244 kB), `/` 257.1 kB,
`/drop` 264.56 kB (first run); every other route ≈ 244–248 kB.

## Self-review
- Server is right: nothing shows leading, spent, bids left or a balance but the server's answers; no write in F06a.
- Money: santim end to end, `formatEtb` (+ `noBreak`) at render only; max spend `snapshot.maxSpendSantim`, fees from
  `you`/`dropMe` and the ladder (`feeFor`); no `/ 100`, `toFixed`, `parseFloat` or fee literal outside tests.
- Clock: `ClockCapsule` (core-ts + server offset), the C6 banner and `EndWatch` on the shared `useNow(250)`; no
  `Date.now()` or `setInterval` in `features/live`.
- Idempotency: no chargeable action in F06a (F06b).
- New values: the button's fee and bid number from one `UserState`; the hint's "then" from the ladder; today/limit from
  the same `UserState`; C9a amount `presetFor(fee − balance)`.
- Async tests: each assertion follows `run()` after the message it checks; AC 3 samples nine instants.
- Static export: `useSearchParams` inside `<Suspense>`; no dynamic segment; `check-static-export` OK.
- Boundaries and privacy: feed masks only via the kit's `shownMask(phoneMask)`; the leader row has no phone line.
- Copy: every string via `packages/i18n`, am + en; no banned word.
- Screens: 18 states × am/en shot and looked at; fixes made (Amharic header dot, test data).
- Docs: plan Files and AC → tests match the code.

## Tests proven
| Test | What was broken to see it fail |
|---|---|
| `BidButton.test` › syncing … aria-busy, locked | `busy` only for `sending` |
| `StatusLine.test` › monthly: "You've reached your monthly limit (ETB 2,000)" | monthly read the daily copy |
| `BidButton.test` › paused / monthly locked rows | written before the states existed: "no look for {state}" |
| `room-state.test` › isLeader alone …: outbid; no handle known yet: not leading | leading without the handle check |
| `user-state.test` › `you` wins; fee and bid number come from one object (AC 6) | `nextFeeSantim` taken from the fallback while `you` is there |
| `room-state.test` › C9b hint only at the max | `hintAll` always |
| `room-state.test` › a usable free token pays: no limit | limits checked on the full fee with a token |
| `user-state.test` › the newer of the last `you` and the REST answer wins | the last `you` always wins |
| `room-state.test` › final phase: paused | the final-phase check removed |
| `live-room.test` › a newer bid by someone else shows outbid at once, with one outbid haptic (AC 2) | the outbid haptic removed |
| `live-room.test` › the clock reads deadlineAt − serverNow within 250 ms (AC 3) | the clock given offset 0 (the phone's clock) |
| `live-room.test` › a spectator gets no bid bar (AC 4) | spectators given the player bar |
| `live-room.test` › closed → the result; cancelled → the result (AC 5) | closed / cancelled sent to the detail page |
| `live-room.test` › a malformed row keeps the clock and the button (AC 7) | the boundary around the feed removed |
| `live-room.test` › 'Reconnecting…' is read in the always-mounted live region (AC 8) | the region mounted together with the banner |
| `live-room.test` › two phase.soon within 3 s each show 3 s (AC 8) | the banner's `key` removed |
| `live-room.test` › before the user's own state answers: 'Checking your bids…' | syncing shown as `sending` |
| `StatusLine.test` › none: no line, the region stays; none → outbid is announced (A3) | before the `none` status existed (red), then green |
| `live-room.test` › the outbid `you` before the public bid: still announced, still one haptic (A3) | red before the fix; red again with the haptic's interim reset restored |
| `live-room.test` › two phase.soon within 3 s (the alert's text stays as announced, A2) | red with the ticking banner; green frozen at mount |
| `live-room.test` › a failed read of the user's state: the error and Try again (Q1) | the `failed` branch removed |
| `live-room.test` › a malformed phase.soon loses the banner, not the room (Q2) | the banner's boundary removed |
| `live-room.test` › after a resubscribe, the last `you` stays until both refetches are newer (Q4, M1) | `setLast` removed; and separately, the REST age taken from `dropMe` alone |
| `room-state.test` › no handle known yet: never "outbid by" the user's own handle (L1) | the handle check in `other` and the syncing wait removed |
| `user-state.test` › a REST answer that came later but counts fewer bids doesn't win (L2) | the bids check removed |
| `e2e/live-room.spec.ts` › C4 → … (the polite regions are displayed while empty, S1) | `empty:hidden` put back on the notices' `ToastSlot`: "not.toContain('none')" failed |
| `e2e/a11y.spec.ts` › live room * (25 states) | failed in the first gate (scroll region, C10 contrast); green after `4e1000a` |

## Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| 1 | met | `e2e/screens.spec.ts` › `live-<state>-<am\|en>`: 18 states × 2, all shot and looked at; `e2e/live-room.spec.ts` › "C4 → C5 → C6 → C10 → live again…" passes; axe on all 36 |
| 2 | met | `room-state.test` › leading needs isLeader and the user's handle (4 cases, + L1); `live-room.test` › outbid at once with one haptic, in either order (A3) |
| 3 | met | `live-room.test` › the clock reads deadlineAt − serverNow within 250 ms (7,340 ms offset, 9 instants) |
| 4 | met | `live-room.test` › a spectator gets no bid bar; screen `live-spectator` |
| 5 | met | `live-room.test` › closed / cancelled / postponed events and CLOSED / AWARDED / NO_WINNER / CANCELLED / POSTPONED / SCHEDULED snapshots; `live-room.spec` › a closed drop sends the room to its result |
| 6 | met | `user-state.test` › fee and bid number come from one object; `room-state.test` › hint next and then. The hint's "next" is the button's fee (`you`/`dropMe`), only "then" is from the ladder — the AC's wording, corrected in the plan (S7) |
| 7 | met | `live-room.test` › a malformed row keeps the clock and the button; › a malformed phase.soon loses the banner, not the room |
| 8 | met | `live-room.test` › 'Reconnecting…' in the always-mounted region; `live-room.spec` asserts the regions are displayed while empty (S1); › two phase.soon within 3 s each show 3 s |

## Screens
All in `e2e/screenshots/live-<state>-<am|en>.png` (360 × 800; not committed). No frames are exported
(`docs/design/frames/` is empty), so they were checked against design-spec §5 only.

| Frame | State | am | en | Matches design-spec §5? |
|---|---|---|---|---|
| C1 | c1-not-yet | ✓ | ✓ | yes (no sheet: F06b) |
| C4 | c4-leading | ✓ | ✓ | yes |
| C5 | c5-outbid | ✓ | ✓ | yes |
| C6 | c6-phase | ✓ | ✓ | copy "drops to 0:30" (Deviations) |
| C7 | c7-final | ✓ | ✓ | yes |
| C8 | c8-ended | ✓ | ✓ | yes (no toast: F06b) |
| C9a | c9a-topup, c9a-final | ✓ | ✓ | yes (§8.6 in phase 4) |
| C9b | c9b-all-used | ✓ | ✓ | yes |
| C9c | c9c-daily, c9c-monthly | ✓ | ✓ | monthly is Q1's |
| C10 | c10-reconnecting | ✓ | ✓ | greyscale, not 55 % opacity (Deviations) |
| C11 | c11-near-limit | ✓ | ✓ | yes |
| Spectator | spectator | ✓ | ✓ | yes |
| — | paused, syncing | ✓ | ✓ | Q2's copy (no frame) |
| G1, G3 | loading, offline | ✓ | ✓ | yes |

## Review findings
One pass (spec-verifier, quality-reviewer, money-reviewer, live-clock-reviewer, a11y-i18n), on `b87b452` / `4e1000a`
while the first gate ran. Fixes were not re-reviewed (user's rule): each is proven by its test above.

| Id | Reviewer | Severity | Summary | Decision |
|---|---|---|---|---|
| A1 / S2 | a11y-i18n, spec-verifier | BLOCKER (axe) / MAJOR | C10's 55 % opacity puts the feed's text under WCAG contrast; greyscale instead is a design deviation | fixed in `4e1000a` (greyscale); the deviation is **for the user to accept** (Deviations) |
| A2 | a11y-i18n | MAJOR | the C6 alert's time ticked: re-read every second | fixed in `448305a`: the time is taken when it appears |
| A3 | a11y-i18n (+ live-clock note, spec note) | MAJOR | outbid `you` before the public `bid`: no announcement, no haptic | fixed in `448305a`: `StatusLine status="none"` keeps the region; the haptic keeps "led" through the interim |
| Q1 | quality | MAJOR | a failed REST read left "Checking your bids…" for good | fixed in `448305a`: the error with Try again |
| Q2 | quality (+ spec, live-clock notes) | MAJOR | header badge, notices, phase bar outside any boundary | fixed in `448305a`: their own boundaries (`fallback={null}`), the clock too |
| Q3 | quality | MAJOR | G3's Try again reloaded while offline | fixed in `448305a`: reloads only when online (not unit-tested: jsdom has no reload) |
| Q4 / M1 / L2 / Q6 | quality, money, live-clock | MAJOR | the last-`you` wiring untested; an old wallet or an in-flight `/drops/{id}/me` could replace a newer `you` | fixed in `448305a`: REST age = the older of `dropMe` and `wallet`; REST wins only with at least the `you`'s bids |
| L1 | live-clock | MAJOR | before `/me`, a leader read "outbid by" their own handle | fixed in `448305a`: syncing until the handle is known; no "outbid" without it |
| S1 | spec-verifier | MAJOR | `empty:hidden` took the live regions out of the accessibility tree | fixed in `448305a`; Playwright asserts them displayed |
| Q10 / S6 | quality, spec | MINOR | navigation tests missed status cases | fixed in `448305a` |
| S5 | spec | MINOR | c9a-final didn't check the paused look | fixed in `448305a` |
| S3, S7, S8, S9, M5 | spec, money | MINOR | plan wording (inline haptic hook, the skills edit, the hint's "next", spectator, C6 copy, D3 order) | fixed in the plan (`F06: verified`) |
| S4 | spec | MINOR | drafted Amharic not listed | listed below |
| A4 | a11y-i18n | MINOR | am phase banner inserts the phase name | follow-up (ICU `select`), on the native-review list |
| A5 | a11y-i18n | MINOR | focus lost when a part's boundary shows its error | follow-up |
| Q5 | quality | MINOR | `useRoomUser` runs in feed and bar, each with its own last `you` | follow-up (F06b: one owner) |
| Q7 | quality | MINOR | `EndWatch` sets `ended` one commit after 0:00 | follow-up: F06b's tap checks a fresh `remainingMs` (spec note) |
| Q8 | quality | MINOR | an unknown drop id or a refused ticket shows G1 for good | follow-up |
| Q9 | quality | MINOR | the gate unmounts the bar when leaving: F06b's hold must sit above it | noted in F06b's spec |
| M2, M3, M4 | money | MINOR | free-bid label (F06b), `/me` not refetched for the month line, exact-string room tests | M2 in F06b's spec; M3, M4 follow-ups |
| L3, L4, L5, L6 | live-clock | MINOR | paused + stale look, banner key on the raw `at`, banner offset test, fake-server resubscribe test | follow-ups |

Notes: security-reviewer — `componentDidCatch` logs the raw error in live builds (one line, no user data in it);
perf — `RoomGate` reads `useLiveDrop` per message (cheap: it renders the memoised room); `SCHEDULED → /drop/wait`
could loop with F07 if the waiting room moved on its own clock (it should wait for `started`).

## Gaps
- design-match, contract-keeper, perf-budget and security-reviewer weren't run (the user asked to limit review time);
  the screens were checked by me against design-spec §5, size-limit ran in the gate.
- No exported frames: no pixel comparison.
- The ready/back and C9a buttons are tappable but do nothing until F06b / F06c.
- Q3's offline guard has no test (jsdom has no `location.reload`).
- Drafted Amharic awaits the native copywriter (design-spec §7):

| Key | am (draft) |
|---|---|
| `live.phaseBanner` | {phase} ምዕራፍ በ{time} ይጀምራል። ሰዓቱ ወደ {reset} ያጥራል። |
| `live.syncing` | ቢዶችዎን በማረጋገጥ ላይ… |
| `live.pausedBtn` | መጫረት ለጊዜው ቆሟል |
| `live.pausedStatus` | ጨረታው ለጊዜው ቆሟል። ሰዓቱ አይቆጥርም። |
| `live.monthlyStatus` | የወር ገደብዎ ({limit}) ላይ ደርሰዋል |
| `live.monthlyBtn` | የወር ገደብ ደርሷል |
| `live.spectator` | መቀላቀል ተዘግቷል — በቀጥታ እየተመለከቱ ነው |
| `live.finalTopupPaused` | በመጨረሻው ምዕራፍ መሙላት ለጊዜው ቆሟል |

## What changed
- `/drop/live?id=` is the live room: app bar, product, leader, the last five bids and the pinned bar, every state
  from the server's state (`you`, else the REST fallback), never from a tap.
- The kit gained `BidButton` syncing / paused / monthly, `StatusLine` paused / monthly / none, `ProductRow`.
- The fake live server can `reply` to a drop's subs; Playwright reaches 18 room states in am and en, with axe.
- Five majors from the review fixed with proven tests (announcements, boundaries, errors, recency, handle).

## Deviations from the design
- **C10:** the stale feed is greyscale, not 55 % opacity (design-spec §5): 55 % took its text under WCAG AA contrast
  (axe in `pnpm verify`; 2.45:1 for text-2). **Waiting for the user's yes** (CLAUDE.md: a design conflict is asked).
- **C6:** "The clock drops to 0:30." instead of "30 sec." — the reset as m:ss like the phase badge (plan D6, approved).
- **"Full bid log" link** left out: no screen for it (plan D7).
- The scroll area is a focusable named region (axe: a scrollable region needs keyboard access).

## Contract requests
None in F06a. F7's reality-check flag is F06c's (`/contract-request` there).

## Follow-ups
A4, A5, Q5 (F06b), Q7 (F06b), Q8, M3, M4, L3, L4, L5, L6 above; the frontend-patterns skill's live-room section
(asks first: `.claude/`); a native review of the Amharic above.
