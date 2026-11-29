# F36 report: V2 acceptance pass and V1 removal

## Review brief
- **Part 1, the acceptance pass (this commit range):** every box of 06-acceptance §1–§6, §8, §9 below with its proof
  (a named test or a `checkScreen()` screenshot, en and am at 360×800), or "out" with its decision; the corrections
  that win (design-spec §2): English default, targets ≥ 48 px, no refund to telebirr (O1), "not charged" only after a
  definite refusal (§2.14).
- **`e2e/acceptance.spec.ts`:** the journey in two halves (the sim resets the mock): sign-up to Home's first visit, then
  Home → Detail → Join → Waiting → Live → Result → Claim; and a signed-out visitor from a drop link through Detail's
  "Log in or sign up" back to the drop; en and am; a `checkScreen()` at each of 13 steps. The mock's
  sign-up now makes the new account (`mocks/areas/auth`), or Home after sign-up read as the sample user's return.
- **Fixed here:** §8 becoming the leader read to screen readers (`features/live/room-screen.tsx`); new proofs for §1
  (a number with and without an account alike; Call me sends a voice code), §2 (Home's order), §5 (H6's timeline on a
  status change; the bid log's server times), §6 (no withdraw).
- **The owner's three (29 Nov 2026):** Get started's practice step ticks once a round is finished on this phone, and at
  2 of 2 the card goes (`features/practice/practice-done.ts`, a flag through `state/storage.ts`; `home/get-started.tsx`);
  "You were outbid while away" once, on the server's next `you` after the return (the resync's, or the new socket's
  after a long hide), only if leading when the page hid and that answer says not leading (`features/live/
  use-outbid-away.ts`); a signed-out visitor's Detail bar "Log in or sign up" →
  `/welcome/?next=<the drop>` (`features/drop/detail-bar.tsx`). Copy: `copy.md`.
- **Budget and deploy:** `.size-limit.js` at 290 KB per route (every exported route); `deploy/nginx/miniapp.conf`.
- **Left, with the owner's decisions:** the two-line check (BACKLOG), the share preview and `/d/<code>` (drop-backend
  B23), the 1-minute reminder (out); My drops against the real backend (F30d, contract 0.13.24).
- **Part 2, V1's removal (after F38, main 254e302; plan D10):** 18 unused `@drop/ui` components and their tests, the
  barrel's V1 exports and icons, F35's V1 practice variants (with `Banner`, `StatusLine`, `BidButton`); every V1
  token and theme entry, the last uses renamed (`packages/ui/{tokens,styles}.css`, the V1 code that stays);
  `tokens.test.ts`' V1 pins and `v1-files.txt` → one "no V1 name" scan; `e2e/v1-exempt.ts` gone (`checkScreen()`'s
  best practice on every page, the demo tab a named skip); `scripts/check-i18n.mjs`' `unusedKeys` and 137 keys and
  the `how` namespace removed; `/drops` and `/me` headings. **Kept:** V1 Detail, unrouted, as the host of its 158
  money tests until F04g (the PM, 7dd5927), so the components only it uses; safer play's and the top-up sheet's behind
  their flags; `RoutePlaceholder` and `IdRoute` for `/drop/joining` (phase 2). Best practice on every page caught the
  room's two "Latest bids" landmarks: its scroll area is named as the room now. The renamed V1 code is flag-hidden or
  unrouted but for `States`, `generic-error`, `session-gate` and `not-found`: their colours keep their values, their
  type and radius take the nearest (`text-body` 15/24 → `text-v2-para` 15/22, `text-display` 26/34 → `text-h1` 26/33,
  `rounded-btn` 16 → `rounded-v2-btn` 18; Amharic gains 1.5). Part 2 had its own panel (spec, quality, design-match:
  all PASS, MINORs; fixes not re-reviewed).
- **The panel's fixes:** the mock's new account from `createDemoAccount` (its own money, inbox, claim, results); the
  journey's claim as a phone user's typed name; "while away" on the server's `you` (any not-leading tone, paused
  included); the polite leading line held through a stale spell; the journey's bid loop waits for each answer; nginx
  cache and security headers. Findings table below.
- **Risk:** the journey's live half (~2.6 min a locale); the leading announcement's timing (both server answers); the
  race between a rival's bid and the resync's `sub` is the server's to order (its answer decides).

## Automated gate (lean, before the panel)
| check | result |
|---|---|
| `pnpm check` | PASS (typecheck, lint with boundaries, unit and golden tests, i18n keys, contract types, prettier, static export) |
| `pnpm build` | PASS (31 exported routes) |
| `pnpm size` | PASS at 290 KB per route: the largest `/drop/live` 284.64 kB; since F35 `/` 282.7 (+0.2), `/drop` 283.88 (+0.13), `/drop/live` 284.64 (+0.3), `/practice/live` 275.7 (+0.24), the rest within 0.1 |
| **final `pnpm verify`** (part 2, main 2d286e7 merged, under the lock) | **PASS first try** at 61a09fe (code as at the report's commit): check, build, size (largest `/drop/live` 282.98 kB), live 31, static 878, dev 2 |
| real-backend smoke (`make seed-drop`, then `DROP_PORT_BASE=4173 pnpm smoke --grep-invert F32b`, drop-backend at 0.13.24) | PASS 17 (each run's own fresh number; F32b left out: the seed winner +251900000005's daily code cap, the PM's word). F30d's My drops step comes with F30d's branch |
| e2e | PASS `e2e/acceptance.spec.ts`, all 6 (signup, drop, visitor × en, am) on the static mock build of the final code (after the panel's fixes; 2.6 min); the earlier lean gate's static and live projects (878) before the owner's three. The full `pnpm verify` runs after part 2 |
| unit after the panel | PASS `packages/api` 1,665; `room.test.tsx` 49; `get-started`, `wallet` 20; `pnpm check-changed` |

## Acceptance (06-acceptance §1–§6, §8, §9)
Proofs: unit tests by file and title; e2e by test, `→` its `checkScreen()` name (shots `e2e/screenshots/<name>-<en|am>.png`).
"drop-backend" marks what only the server can prove (the client's half is proven here).

### §1 Sign in / sign up
| box | status | proof |
|---|---|---|
| telebirr one-tap, no code | out, phase 2 (`flags.telebirrLogin`) | `features/auth/welcome-screen.test.tsx` "flag off: the title, the two facts, the phone login as the main action, no telebirr; …" |
| new player → New account; returning → Home | met | `code-screen.test.tsx` "a new number gets a sign-up token, kept in memory only, and goes to A4"; e2e `auth.spec.ts` "a new number: A2, A3, A4, signed up and Home", "the sample user's number: A2, A3, signed in, and on to next"; `acceptance-signup` → `acceptance-home-first` |
| phone formats shown as `911 234 142` | met | `phone.test.ts` "%s shows 911 234 142 and sends +251911234142"; `login-screen.test.tsx` "sends the number in the body only — never the URL — …" |
| not 9/7 or 9 digits: red error, Send disabled | met | `login-screen.test.tsx` "a number that can't be one: the red line, Send code locked; …", "a short number shows the red line once the field is left …"; → `login-error` |
| SMS autofill; a paste fills every box | met (the device's autofill: F12) | `otp-input.test.tsx` "WebOTP's code fills and submits; …", "a paste fills every box (spaces and dashes dropped) …" |
| submits on the 6th digit | met | `otp-input.test.tsx` "typed digit by digit: the last one submits, once; …"; → `acceptance-code` |
| wrong code: red, tries left, cleared, focus kept | met | `code-screen.test.tsx` "wrong codes in %s: the boxes empty, focus stays, triesLeft reads right"; → `code-wrong` |
| 3 wrong tries lock 10 min, server-side | met (the lock itself: drop-backend) | `code-screen.test.tsx` "the mock's own lock after the last wrong try", "locked: counts down to lockedUntil on the server's clock …"; → `code-locked` |
| resend after 60 s; Call me works | met | `code-screen.test.tsx` "resend only after resendAvailableAt; …", **F36** "Call me with the code asks for a voice code for the same number" (voice off in phase 1 by `/config`) |
| a code older than 5 min: "The code expired." | met (the expiry: drop-backend's `expiresAt`) | `code-screen.test.tsx` "an expired code: its line, and a new code on offer at once"; → `code-expired` |
| Create waits for 18+; nickname uniqueness | met | `signup-screen.test.tsx` "Create account waits for the tick and a free name; …", "each reason has its line: …"; → `signup-taken`, `signup-ticked` |
| never shows whether a number has an account before the code | met | **F36** `login-screen.test.tsx` "a number with an account and one without: the same request, the same answer, the same screen, both on to A3 — …" |
| Log out → Welcome; log out of every device from Help | met (every device: a Help report with "My account", the team ends the sessions; the owner, 29 Nov 2026) | e2e `auth.spec.ts` "Log out: POST /auth/logout, the stored session gone, then A1 signed out"; `help.test.tsx` "Lost your phone? opens the report with My account chosen" |
| practice works without an account | met | `practice-room.test.tsx` "opens no socket and sends no request, start to end (AC 2)"; e2e `practice.spec.ts` (every state signed out) |

### §2 Home and discovery
| box | status | proof |
|---|---|---|
| first visit: Get started (starter card); returning: Your drops | met (the starter card: out, O2) | `home-screen.test.tsx` "a first visit shows Get started above Your drops and the stories"; → `home-first`, `home-returning`, `acceptance-home-first` |
| checklist ticks itself; "Don't show on Home" hides for good | met (ticking: **F36**, the owner, 29 Nov 2026) | `home-checklist.test.tsx` "one PATCH with homeChecklistHidden and one key; …"; **F36** `get-started.test.tsx` "a practice round finished on this phone: 2 of 2, so no card and Home as a return …", "the card follows a round finished while Home is open …"; `practice-room.test.tsx` "…then the clock runs out and you win (seed 2)" (the result sets the flag) |
| starter card and step 3 go after a real join | out, O2 | — |
| live before upcoming; upcoming by start | met | **F36** `home-screen.test.tsx` "live drops come before upcoming ones, and upcoming ones by their start, soonest first"; `drops-filter.test.ts` "the order: running first, then the soonest start" |
| joined cards: "You're in · waiting room" / "Enter live drop" | met | `drop-card-action.test.ts` rows "live, joined", "upcoming, joined"; → `home-returning-soon` |
| countdown ticks each second without layout shift | met | `CountdownBoxes.test.tsx` "a timer that never announces its ticks; tabular indigo digits on paper"; `DropCard.test.tsx` "a tick re-renders only the clock, never the card …" |
| live card clock and phase with the server (±1 s) | met | e2e `home.spec.ts` "AC5: a live card's clock matches deadlineAt − serverNow within 1 s with the phone 5 minutes fast" |
| final-phase cards red, nothing else | met | `live-cards.test.tsx` "the panel turns red in FINAL and LAST only (keyed on the kind)"; `ClockPanel.test.tsx` |

### §3 Drop detail and join
| box | status | proof |
|---|---|---|
| entry, bid range, "max ETB 168" above the fold | met | → `detail-enough`, `detail-live`, `detail-live-joined` |
| sticky bar labels | met (Top up & join: out, phase 2) | `cta.test.ts` "enough balance, open: …", "joined: …", "live and open, not joined: …", "live and joined: …", "low with top-ups off (phase 1): …"; → `detail-*` |
| Bid prices: 10 prices, totals ending at ETB 168 | met | `bid-prices-sheet.test.tsx` "one row per bid of the drop's ladder, …ending at maxSpendSantim"; → `detail-prices` |
| the tick on the first join only | met | `drop-detail.test.tsx` "the tick gates Pay; …", "acknowledged once: no tick, Pay at once"; → `join-tick` |
| limit meter; blocked at the limit | out, O20/P5 | `drop-detail.test.tsx` "no limit meter while safer play is off; the meter with it on (F27 AC 8)" |
| "Pay ETB 10 & join" once (double tap, flaky network) | met | `use-join.test.tsx` "a double tap sends one request; …", "a lost answer is sent once more with the same key"; `acceptance-drop` (ETB 10 on the button, the max ETB 168 before paying and in the waiting room) |
| low balance → telebirr → joined; telebirr fails; top-up kept | out, phase 2 (`flags.topup`) | — |
| can't join the same drop twice | met | `cta.test.ts` "joined: the waiting room, with the start"; → `detail-joined`; `join.test.tsx` "200 ALREADY_JOINED (another device joined) is joined too: …" (the shared `useJoin`) |
| live join → the room with the toast, no sheet | met | `drop-detail.test.tsx` "a live join lands in the room with the 201's amount in the toast, and no sheet (F27 AC 7)"; → `live-joined-toast` |
| reminders 15 min and 1 min | met: the 15-min one (sending: drop-backend); the 1-min one out (the owner, 29 Nov) | `joined-screen.test.tsx` "alerts on but 15 minutes or less to the start …"; `drop-detail.test.tsx` "joined with alerts on: 'we'll remind you' only while …" |

### §4 Waiting room and live room
| box | status | proof |
|---|---|---|
| the waiting room moves to the room by itself | met | `wait-room.test.tsx` "started (twice: …) replaces the page once, with the live room"; e2e `wait-room.spec.ts` "started opens the live room once, …"; `acceptance-waiting` → live |
| an unpaid player can't open the room | met | `room.test.tsx` "the lobby (not paid): never the room — sent to the live join sheet (rule 11; F28a AC2)" |
| two phones within 1 s | met | `client.test.ts` "the offset estimate stays within ±50 ms …"; e2e `live-room.spec.ts` "AC7: the clock matches deadlineAt − serverNow within 250 ms, the phone's clock 5 minutes fast" |
| each bid resets the clock to the phase's value | met | `drop-state.test.ts` "a bid moves the clock, the leader, the count, the phase and the feed …"; → `live-placed` |
| the button locks until the answer; one tap charged once | met | `room-bid.test.tsx` "a delayed 201: sending until it lands, …", "bid:LOST: the resend gets the stored 201 back, …"; `use-bid.test.ts` "a double tap sends one bid with one key" |
| leading: "You're leading" disabled; outbid: "Bid back · ETB {next}" | met | `room-state.test.ts` "leading (both answers agree): …"; → `live-leading`, `live-outbid` |
| the button's price = the next ladder price | met | `room-state.test.ts` "outbid: Bid back with bid 5's fee and number, …" |
| "N of 10 bids left · spent ETB X of 168" | met | `room.test.tsx` "C5: outbid by Meron_19, …spent of the max, the last three bids"; → `live-placed` |
| no 11th bid; never past ETB 168 | met | `room-state.test.ts` "all bids used = the max reached: …"; → `live-all-used` |
| a bid after 0:00: rejected, not charged, "Too late" | met | `room-bid.test.tsx` "TOO_LATE: 'Too late.' with the seconds from lateByMs, …"; → `live-too-late` |
| low balance → telebirr top-up → back | out, phase 2 (the demo line: `room-state.test.ts` "top-ups off (phase 1), …") | → `live-demo-low` |
| "Reconnecting…", bidding off, resync | met | `room.test.tsx` "'Reconnecting…' is read in the room's always-mounted live region (AC 8)"; e2e `live-socket.spec.ts` "a dropped socket shows stale within 3 s, then live again on a fresh snapshot" |
| final phase: banner 1 min before, red panel, vibration | met | `phase-line.test.tsx` "before FINAL: …"; `ClockPanel.test.tsx`; `room-feedback.test.tsx` "entering %s: a vibration and the phase tone"; → `live-banner-final` |
| feed: last 3, newest first, "(you)", masks | met | `leader-feed.test.tsx` "the newest three, newest first", "three rows: '(you)' on the user's own, the masks as given, …" |
| 0:00 "Drop ended · result coming", then the result | met | `room.test.tsx` "C8: at 0:00 the room says the drop ended, result coming (F06b D4)", "closed → the result"; → `acceptance-result` |

### §5 Results, claim, fairness
| box | status | proof |
|---|---|---|
| winner: "You won…", "Extra to pay ETB 0", Claim; smart button and notification | met | `result.test.tsx` "won: the four rows — …Extra to pay ETB 0 — and Claim my prize while AWARDED"; `me.test.tsx` "the smart button: a prize to claim comes first …"; `notification-row.test.tsx`; → `acceptance-result`, `acceptance-claim` |
| claim: the name, the phone, a call request | met (a phone account types the name, design-spec §2.15) | `claim.test.tsx` "opens empty, says what's missing without sending, then sends the name trimmed and goes to H5", "a telebirr KYC name is read-only and never sent; …" |
| the timeline moves with the team's status | met | **F36** `claim.test.tsx` "the timeline moves when the team changes the claim: H6 asks again every 30 s"; `claim-view.test.ts` |
| cancelled: entry and bids back, the result, a Refund row | met (the credit: drop-backend) | `result.test.tsx` "cancelled: the reason, the refund and the balance now; …"; `transactions.test.tsx` "a cancelled drop's refunds read as one: …" |
| no winner: the no-winner result | met | `result.test.tsx` "no winner: the approved body, no refund line (O7)" |
| bid log: public, paged, server time, the room's | met | `bid-log.test.tsx` "a finished drop loads with no session, read without a token", "newest first by 50; …", **F36** "each row's time is the server's acceptedAt in Addis time, to the second" (the room's feed and the log are the server's same seq rows) |
| the daily SHA-256, reproducible | met (from the real logs: drop-backend) | `fairness.test.tsx` "the code is read only once opened: …"; `mocks/store.test.ts` "roots a day over its drops' final hashes …" |
| share card as an image (link preview) | half: the card met; the link preview: drop-backend B23 | `result.test.tsx` "lost: the share card from the result …"; `share.test.tsx` "signed in: the preview from the API, …" |

### §6 Wallet, transactions, notifications
| box | status | proof |
|---|---|---|
| presets, ETB 200, other amount | out, phase 2 | `wallet.test.tsx` "with flags.topup off: no preset, no top-up button, no PIN line" |
| the balance after telebirr; the chip everywhere | out, phase 2 (the chip: the demo journey's wallet chip) | `wallet.test.tsx` "follows the server: another balance reads as it is sent" |
| one row per money movement, with a reference | met (the ledger: drop-backend) | `mocks/store.test.ts` "takes the entry fee once: …"; `transactions.test.tsx` "each row's line: …the time and the reference; …" |
| filters, reference search, grouped by day | met | `transactions.test.tsx` "a chip sets ?group= …", "the search reaches the URL 400 ms after the last key, …", "days read Today and Yesterday, newest first; …" |
| each notification opens its screen; Mark all read | met | `notification-row.test.tsx` "links each type to its screen, …"; e2e `notifications.spec.ts` "a row's tap marks it read and opens its screen; Mark all read clears the dots and the bell" |
| no withdraw; self-exclusion back to telebirr | met (no withdraw); the return to telebirr: out, O1/P5 | **F36** `wallet.test.tsx` "no withdraw: nothing ever sends money back out" |

### §8 Language, dates, accessibility
| box | status | proof |
|---|---|---|
| English default (corrected), a switch at once and saved | met | `locale.test.tsx` "with no cache the first paint is English, then a saved Amharic wins", "the screen changes at once, then the choice is sent …"; e2e `session.spec.ts` "what the old Amharic default saved never turns Home Amharic, …" |
| every screen fits 360 px in Amharic, ≤ 2 lines | half: width on every Amharic `checkScreen()`; the cut-off / two-line check: BACKLOG (`checkScreen()`'s next edit) | e2e `check-screen.spec.ts` "width: an element wider than 360 fails, even where a box clips it (no scroll)" |
| the Ethiopian date beside the Gregorian | met | `ethiopian-date.test.ts`; `date-line.test.tsx` "adds the Ethiopian date when asked, …"; → `detail-*-am`, `join-*-am`, `wait-*-am`, `result-*-am` |
| labels; outbid, leading, phase and result announced; the clock never read each second | met | axe in every `checkScreen()`; `room.test.tsx` "the outbid `you` before the public bid …: still announced (A3)", **F36** "becoming the leader is read politely, once both answers agree; outbid empties it"; `phase-line.test.tsx`; `result.test.tsx` "the outcome is announced: …"; `ClockPanel.test.tsx` "…never announces its ticks; …" |
| targets ≥ 48 px (corrected) | met | e2e `check-screen.spec.ts` "touch target: a visible target under 48 × 48 fails; …", on every screen |

### §9 Cross-cutting edge cases
| case | status | proof |
|---|---|---|
| back from the background: resync; "You were outbid while away" | met (the line: **F36**, the owner, 29 Nov 2026) | `packages/live/src/react.test.tsx` "D5/P1b: a page hidden for 30 s closes its socket; visible again, …"; `client.test.ts` "a seq gap sends one sub and ends on the fresh snapshot …"; **F36** `room.test.tsx` "leading when the page hid, outbid by the resync's state: said once", "still leading on return: nothing said", "not leading when the page hid: an outbid on return isn't 'while away'" |
| two devices, one account | met | `room.test.tsx` "the user's leading `you` before their own public bid: …"; `join.test.tsx` "200 ALREADY_JOINED (another device joined) …" |
| the phone's time is wrong | met | e2e "AC7: …the phone's clock 5 minutes fast"; `leader-feed.test.tsx` "the age on the server's clock: …" |
| a very slow network | met (§2.14: "not charged" only after a refusal) | `home-screen.test.tsx` "loading: skeleton cards, then the slow note after SLOW_MS"; `use-bid.test.ts` "'Placing' until the ceiling + 1 s, 'Still checking' exactly then, …"; → `live-placing`, `live-checking` |
| cancelled mid-live | met | `room.test.tsx` "cancelled → the result" |
| leader exactly at 0:00 | met | `room-bid.test.tsx` "a tap at 0:00 sends nothing and shows ended, …"; `result-view.test.ts` "never reads the handle: …" |
| the starter link for a non-new player | out, O2 | — |
| a share link outside telebirr | half: a signed-out visitor's Detail bar met (**F36**, the owner, 29 Nov 2026); the `/d/<code>` page: drop-backend B23 | `share.test.tsx` "signed out: the Share button and the sheet work, …"; **F36** `drop-detail.test.tsx` "a signed-out visitor: the bar's one button is Log in or sign up, to A1 with the way back to this drop" |
| a prize unclaimed after the deadline | met (O17: 14 days, then re-dropped) | `claim.test.tsx` "Q3: an UNCLAIMED claim past its deadline opens on H6 with the notice, …"; → `claim-forfeited` |

Count, by the checklist's 77 boxes: **64 met** (9 of them by F36's proofs, fix or the owner's builds), **10 out** with
their decision (phase 2: 7, O2: 2, O20/P5: 1) and **3 half** (the met half proven; the rest BACKLOG or drop-backend B23).
None not met.

## The six boxes: the owner's decisions (29 Nov 2026, the PM's board fc2e4b6)
| # | box | decision | where |
|---|---|---|---|
| 1 | §2 Get started's practice step | built: ticks once a round is finished on this phone; the card goes at 2 of 2; no new copy | F36 |
| 2 | §9 "You were outbid while away" | built: once, after the resync, only if leading when hidden and outbid now (the server's state); en approved, am TODO(am-review) | F36 |
| 3 | §9 a signed-out visitor on Detail | built: "Log in or sign up" → `/welcome/?next=<the drop>`, back to the drop after sign-in | F36 |
| 4 | §8 the cut-off / two-line check | BACKLOG (`checkScreen()`'s next edit) | the PM |
| 5 | §5 the share preview image, §9 `/d/<code>` | drop-backend B23 | drop-backend |
| 6 | §3 the 1-minute reminder | out (the owner, 29 Nov) | — |

My drops against the real backend (contract 0.13.24, `features/my-drops/**`, Home's `your-drops.tsx` and
`home-data.ts`): **F30d** (lane A, after F38), not failed here.

## Screens (`e2e/acceptance.spec.ts`, `e2e/screenshots/`, 360×800, each through `checkScreen()`)
| step | frame | en | am |
|---|---|---|---|
| 1 | V2Auth | `acceptance-welcome-en.png` | `acceptance-welcome-am.png` |
| 2 | V2AuthPhone | `acceptance-phone-en.png` | `acceptance-phone-am.png` |
| 3 | V2AuthCode | `acceptance-code-en.png` | `acceptance-code-am.png` |
| 4 | V2AuthProfile | `acceptance-profile-en.png` | `acceptance-profile-am.png` |
| 5 | V2HomeFirst | `acceptance-home-first-en.png` | `acceptance-home-first-am.png` |
| 6 | V2Home | `acceptance-home-en.png` | `acceptance-home-am.png` |
| 7 | V2Join | `acceptance-join-en.png` | `acceptance-join-am.png` |
| 8 | V2Joined | `acceptance-joined-en.png` | `acceptance-joined-am.png` |
| 9 | V2Waiting | `acceptance-waiting-en.png` | `acceptance-waiting-am.png` |
| 10 | V2LiveJoined | `acceptance-live-en.png` | `acceptance-live-am.png` |
| 11 | the result (won) | `acceptance-result-en.png` | `acceptance-result-am.png` |
| 12 | E1 claim (a typed name, §2.15) | `acceptance-claim-en.png` | `acceptance-claim-am.png` |
| 13 | V2Detail, signed out (no board state; the owner's copy) | `acceptance-visitor-detail-en.png` | `acceptance-visitor-detail-am.png` |

## Size (`pnpm size`, 290 KB per route, gzipped first load)
Every exported route in the final verify (part 2 in), with its change since F35's main (the start of F36) and since
part 1. Every route shrank with V1's removal; the largest is `/drop/live`.

| route | kB | since F35 | since part 1 |
|---|---|---|---|
| `/` | 281.28 | -1.22 | -1.42 |
| `/claim` | 270.53 | -1.34 | -1.37 |
| `/claim/called` | 267.46 | -1.35 | -1.38 |
| `/claim/status` | 269.75 | -1.36 | -1.39 |
| `/drop` | 282.84 | -0.91 | -1.04 |
| `/drop/bids` | 271.25 | -1.15 | -1.22 |
| `/drop/joined` | 273.11 | -0.92 | -0.95 |
| `/drop/joining` | 259.06 | -0.94 | -0.96 |
| `/drop/live` | 282.98 | -1.36 | -1.66 |
| `/drop/result` | 274.92 | -2.72 | -2.78 |
| `/drop/wait` | 276.65 | -2.26 | -2.32 |
| `/drops` | 271.67 | -1.39 | -1.42 |
| `/fairness` | 262.82 | -0.87 | -0.90 |
| `/help` | 268.55 | -0.86 | -0.89 |
| `/how-it-works` | 264.92 | -0.89 | -0.92 |
| `/login` | 266.38 | -0.87 | -0.89 |
| `/login/code` | 266.85 | -0.87 | -0.90 |
| `/me` | 278.46 | -0.96 | -0.99 |
| `/me/drops` | 272.47 | -0.91 | -0.94 |
| `/me/limits` | 267.18 | -1.52 | -1.55 |
| `/me/notifications` | 268.50 | -0.91 | -0.94 |
| `/me/transactions` | 268.19 | -0.91 | -0.94 |
| `/me/wallet` | 267.63 | -1.00 | -1.02 |
| `/practice` | 265.33 | -0.87 | -0.90 |
| `/practice/done` | 265.01 | -0.86 | -0.89 |
| `/practice/live` | 274.14 | -1.32 | -1.56 |
| `/practice/quiz` | 265.31 | -0.87 | -0.90 |
| `/signup` | 267.17 | -0.87 | -0.89 |
| `/story` | 264.20 | -0.86 | -0.90 |
| `/welcome` | 266.30 | -0.89 | -0.92 |
| `/winners` | 269.76 | -0.91 | -0.94 |

## Part 2: V1's removal (AC 3)
What went, what stays and why (plan D10):

| area | removed | stays, and why |
|---|---|---|
| `@drop/ui` components | `Banner`, `BidButton`, `BottomNav`, `ClockCapsule`, `Confetti`, `DropCard`, `FeedRow`/`LeaderRow`/`Avatar`, `LedgerRow`, `PhaseBar`, `ProductRow`, `SettingsRow`, `SpendBar`, `StartCountdown`, `StatusLine`, `Stepper`, `Tabs`, `ToggleGroup`, `WinnerRow`, `BalanceChip`, `TagChip`'s export; icons `RefreshIcon`, `SettingsIcon` (and five off the barrel); F35's practice variants went with their components | `ActionBar`, `FeeTable`, `PhaseBadge`, `ProductPhoto`, `Toast`, `Switch`, `buttonClass` (only V1 Detail, the money tests' host until F04g); `Button`, `Sheet`, `LimitBar`, `Checkbox`, `AmountChips` (safer play, the top-up sheet, the join sheet's tick); `States`, the hooks, icons, `haptic`, `noBreak` (V2 screens) |
| tokens and theme | 19 V1 colours, `--e-toast`, `--e-v1-sheet`, `--lh-small`; `text-display/-title/-body/-small/-clock`, `rounded-chip/-btn/-card`, `shadow-toast/-v1-sheet`, `animate-confetti` | the four `v2-` names (D10) |
| guards | `v1-files.txt` and the V1/V2 file guard, the V1 value pins; `e2e/v1-exempt.ts` | one scan (`tokens.test.ts` "V1's names are gone"); `DEMO_TAB` (mock-only dev tooling) |
| copy | 117 keys in en and am outside `how` (V1's claim, settings, waiting room and room lines, F35's `live.practiceBanner`/`practiceStatus`, V1 Home's, the old placeholders; 6 of them after the review tightened the check), and the `how` namespace (27, V1's F3) | the empty handoff namespaces (V2's, unfilled) |
| app files | `components/back-header.tsx`, `features/home/card-action.ts` (V1, unused); `packages/api`'s V1 `shareQuery` (BACKLOG's F36 row; the deprecated mock stays while the contract lists it); `fairness-view.ts`' pre-0.13.9 `closedAt` fallback (`endedAt` is required) | V1 Detail and its helpers; `lib/public-links.ts` and `fairness-view.ts`' helpers (kept for per-drop verification, not V1: a follow-up) |
| routes | `/drop/live` and `/drop/result` rows: V2's frames and builders (F28a, F29a), not V1's (F06, F08a) | `RoutePlaceholder`, `IdPlaceholder`, `IdRoute` (its Suspense wrapper): `/drop/joining` (V2Joining, phase 2) is still a placeholder; `/me/limits`' `titleKey` (it sends to Me in phase 1). `/drops` and `/me` now name their headings. The `?id=` fallback (`lib/links.ts`, `lib/use-drop-id.ts`): `code` is required in 0.13.23, so the spec says remove it, but the rooms' links, ~40 e2e opens and links already shared read `?id=`: over the hour, a BACKLOG row (for the PM) |

The greps (`git grep -lw <name> -- apps packages e2e scripts`) for every deleted component, `V1_EXEMPT`, `v1-files`,
`practiceBanner` and `practiceStatus`: no use left. What still matches is V2's own code with the same name (the room's
`BidButton` in `features/live/components`, Drops' local `StartCountdown`, the bid feed's `FeedRow` type, the ledger's
`LedgerRow` type, Winners' local `WinnerRow`) or a kit comment naming what it replaced ("V2 of V1's ClockCapsule").
The V1 names: `tokens.test.ts` scans every source file (proven below). The unused keys: `node scripts/check-i18n.mjs`
prints none (in `pnpm check`), on this branch and on it with `task/F30d-my-drops-live` merged (`git merge-tree`,
checked by `unusedKeys` on the merged tree).

## F12's non-device parts
| check | result |
|---|---|
| axe: zero violations on every state | every `checkScreen()` runs axe and fails on a violation (`check-screen.spec.ts` "axe: a violation fails"); the static e2e passes |
| no `TODO(am)` and no draft marker in the shipped messages | `grep -rn "TODO(am" packages/i18n/src/messages` (admin out): none. The Amharic drafts live in the tasks' copy records (`docs/tasks/*/copy.md`, `TODO(am-review)`): the owner's native review, not blocking |
| the banned words (bet, chance, luck, jackpot, win big) | `grep -rniE` over `packages/i18n/src/messages` (en words, both languages' files, admin out): none. Their Amharic equivalents go to the native review |
| reduced motion on every animated state | every Amharic `checkScreen()` runs with `reducedMotion: "reduce"` (`e2e/fixtures.ts`) and fails on any running animation outside `[data-essential-motion]` (`check-screen.ts`) |
| no `pending` money-copy line used | `join.sheet.limitL/limitV/limitOk` render only with safer play on (P5, hidden in phase 1); the other pending keys aren't referenced |
| nginx | `deploy/nginx/miniapp.conf`: `try_files $uri $uri.html $uri/ =404`, the export's `404.html`, hashed assets cached a year, HTML not cached, the mock worker refused (not syntax-tested: no nginx here) |
| budget | `.size-limit.js` at 290 KB over every exported route (figures below) |
| My drops against the real backend | F30d (contract 0.13.24) |

## Tests proven
Each behaviour broken once, its test red, then restored (`proofs-f36-{auth,home,fixes,withdraw,home3,owner3,owner4}.json`):

| test | what was broken |
|---|---|
| login-screen "a number with an account and one without: … nothing tells them apart …" | the mock answering a known number differently |
| code-screen "Call me with the code asks for a voice code …" | Call me sending an SMS request |
| home-screen "live drops come before upcoming ones, … soonest first" | Home's upcoming list reversed |
| room "becoming the leader is read politely, …" | the leading line never put in the region |
| wallet "no withdraw: nothing ever sends money back out" | a Withdraw button on the wallet |
| claim "the timeline moves when the team changes the claim: …" | H6 never asking again |
| bid-log "each row's time is the server's acceptedAt in Addis time, …" | the row without its time |
| get-started "a practice round finished on this phone: 2 of 2, so no card …" | `useShowsGetStarted` ignoring the flag; the flag's parse reading `true` as not done |
| get-started "the card follows a round finished while Home is open …" | `markPracticeDone` not telling its listeners |
| practice-room "…then the clock runs out and you win (seed 2)" | the result not setting the flag |
| drop-detail "a signed-out visitor: the bar's one button is Log in or sign up, …" | the `signIn` bar returning nothing |
| room "leading when the page hid, outbid by the resync's state: said once" | the toast never pushed; the line said on the snapshot the page came back to (no resync wait) |
| room "not leading when the page hid: an outbid on return isn't 'while away'" | the leading-when-hidden check dropped |
| get-started (each test) | the flag now reset in `afterEach` (review Q6) |
| room "the decision is the resync's answer: a rival's bid folded in while it is awaited says nothing (review Q1)" | deciding before the server's next `you` (on the folded bid) |
| room "out of bids when outbid while away: still said, whatever the tone (review L1)" | an outbid user with no bid left not told |
| room "paused on return: an outbid before the pause is still said (review L3)" | a paused drop counted as over |
| room "hidden past the socket's sleep: the new socket's own answer decides, once (review L4)" | the toast never pushed |
| room "a spell with no answer while leading keeps the line: not read again on recovery (review L2)" | the polite line following the tone (emptied while stale) |
| room "becoming the leader is read politely, …; outbid empties it" | the line never emptied on outbid (after L2) |
| mocks auth "the new account's money is the demo credit alone; no notice, prize or result of the sample user's" | the sample's wallet kept; its inbox kept; its claim kept (three breaks, each red) |
| mocks auth "a 7… number's masks start with 7 …" | the mask's first digit fixed at 9 |
| mocks auth "makes the new account: …" | (new mock behaviour; its absence was the journey's failure: Home after sign-up showed the sample user's drops) |
| check-i18n "lists the keys nothing reads, and every key of a namespace nothing loads" (part 2) | four breaks, each red: no one-hop import, no template prefix, no full name, no top-level read |
| `node scripts/check-i18n.mjs` on the real messages (part 2) | `live.practiceBanner` put back in en and am: exit 1, named |
| tokens "V1's names are gone (F36): no token, theme entry or source file uses one" (part 2) | `text-small` put back in `generic-error.tsx`: red, the file and name listed |
| check-i18n "lists the keys nothing reads, and every key of a namespace nothing reads" (review Q1) | a namespace's name anywhere counted as reading it again (the old rule): red |
| check-i18n "a root `t` reads by full name, a template's included; …" (review Q2c) | full-name templates ignored: red |

## Review findings
| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| M1 / C1 / C2 / Q5 | money, contract-keeper, quality | MAJOR | the mock's sign-up kept the sample user's wallet (ETB 85), ledger, inbox (bell 2), claim and result "for the caller" | fixed: `newAccount` from `createDemoAccount` (ETB 1,000 `TEST_CREDIT` alone), inbox emptied, claims cleared, every result's `mine`/`refundedSantim` null; tested and proven |
| C3 / C4 / SEC note | contract-keeper, security | MINOR | the new account's `displayName`, `phoneMasked`, locale, SMS choice, consent version, checklist preference; the mask fixed at 9 | fixed: null KYC name, masks from the number (9 or 7), the body's locale, SMS and consent, `homeChecklistHidden` false; the user id stays the mock's one user's (nothing reads it across accounts) |
| D1 | design-match | MAJOR | the journey's claim showed the telebirr KYC name (read-only), never a phone user's typed name | fixed: the journey's drop half runs with no KYC name (phase 1 is phone login), so E1 asks for the name; shots retaken |
| Q1 | quality | MAJOR | "while away" could be said on a rival's bid folded in before the resync answered | fixed: the decision is the server's next `you` after the return (a resubscribe clears the one held) |
| L1 | live-clock | MAJOR | an outbid user out of bids (or short of the next fee) got another tone, so nothing was said | fixed: the decision reads the server's `you.isLeader`, not the tone's kind |
| L3 / Q2 | live-clock, quality | MINOR | a paused drop on return cleared the wait; the effect ran on every render (`tone` in deps); a stale wait could outlive the return | fixed: PAUSED counts as running; deps are `you` and status; the next hide clears the wait (defensive, untested) |
| L4 / Q3 | live-clock, quality | MINOR | the return tests covered only the short hide answered at once | fixed: the folded bid, out of bids, paused, and the long hide (socket asleep, its own `sub`) |
| L2 | live-clock | MINOR | the polite "You're leading" was read again after every stale spell while leading | fixed: the line holds through a spell with no answer (tone null), set during render |
| Q4 / L5 | quality, live-clock | MINOR | the journey's bid loop clicked without waiting for the answer and asserted the brief leading tone | fixed: each tap waits for the button to leave sending/checking; only `data-state="back"` is clicked; the loop runs to the result |
| M2 | money | MINOR | `hasText: "ETB 10"` also matched ETB 100; no max asserted; the §3 row overstated the journey | fixed: an exact amount pattern, ETB 168 asserted in the sheet and the waiting room; the row reworded |
| M3 | money | MINOR | the no-withdraw check missed "return balance" / "refund to telebirr" | fixed: the pattern widened |
| Q6 | quality | MINOR | a failed Get started test could leak the practice flag | fixed: `afterEach` resets it |
| SEC2 | security | MINOR | unhashed route payloads (`*.txt`) and the 404 page had no `Cache-Control` | fixed: `no-cache` (with `always`) on everything outside `/_next/static/`; text/plain gzipped; the duplicate `expires` dropped |
| SEC1 | security | MINOR | no security headers in the nginx file | partly fixed: `nosniff`, `Referrer-Policy`, `server_tokens off` in every location; TLS and HSTS noted as the load balancer's. The CSP is a follow-up: it needs the API and socket origins and the telebirr container's framing rules |
| S1 | spec | MINOR | the journey's shots predated the owner's three | fixed: the journey re-run on the final code (gate row) |
| S2 / S3 | spec | MINOR | no screens table; 4 of 31 routes printed | fixed: the Screens and Size sections |
| S4 | spec | MINOR | D9 not applied to the spec; the unamended-rules line missing | fixed: spec's `owns`, AC 5's grep, AC 6's panel; "CLAUDE.md rules still unamended: none" below. The README row's status is the PM's |
| S5 | spec | MINOR | the BACKLOG row (two-line check) and F30d don't exist yet | for the PM at close-out (lane mode: I don't edit BACKLOG or README) |
| Q7 | quality | MINOR | the sign-in-and-back link is spelled by hand in Detail (and Help, F34c) beside session-gate's own | follow-up: one exported helper for the three (touches F33's `session-gate.tsx` and Help) |
| C5 | contract-keeper | MINOR | the mock's join never sets `onboarding.dropJoined` / `stats.dropsJoined` (older code) | follow-up (mock, `join/handlers.ts`) |
| D2 | design-match | MINOR | the join sheet's cost card: the last row sits on the card's bottom edge (older, not this diff) | follow-up (V2Join) |
| D3 | design-match | MINOR | the dev "DEMO" tab shows in the journey's live shots | rejected: the journey starts the fast drop from that panel; the screens' own shots hide it |
| D4 | design-match | MINOR | no shot of Home at 2 of 2 itself | rejected: it is Home without the card (`home-returning`, `acceptance-home`), proven by `get-started.test.tsx` |

Notes: the practice flag is per phone, not per account (the owner's words: "on this phone"); the "outbid while away"
check runs only for a user leading at the hide, the room's other resyncs being the socket's (react.test D5/P1b).

### Part 2's panel (spec-verifier, quality, design-match: all PASS, no BLOCKER or MAJOR)
| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| Q1 | quality | MINOR | `unusedKeys` took any file naming a namespace (`"live"` as a status, the page lists) as a reader, so common keys (`title`, `error`) could pile up unseen | fixed: only `useT`/`useTranslations("ns")` reads a namespace; loading isn't reading; 6 more V1 keys found and removed; proven |
| Q2 | quality | MINOR | false "unused" for a key read two imports away, through a parent's `labelKey="…"`, or by a root `t`'s template; no way to mark one | fixed: a template starting a full name counts; a comment naming `"ns.key"` marks any other read (the error says so); tested. Transitive imports: not done (none today) |
| Q3 | quality | MINOR | the rewritten i18n and locale tests borrowed `placeholder.meWallet`, which no screen renders | fixed: `placeholder.dropJoining`, the one the app renders |
| Q4 | quality | MINOR | the CLI's unused-key branch has no test of its own; one test misnamed | renamed; the branch is proven by hand above (exit 1 on a re-added key); a fixture CLI run would need a sources-root argument: follow-up |
| Q5 | quality | MINOR | `contrast.test.ts` kept a dead V1 colour list, so the V1 scan skipped it | fixed: the list gone, the file scanned |
| Q6 / S6 | quality, spec | MINOR | stale V1 comments: `page-messages.ts`, the features README's `home/`/`wait/` rows; `my-drops-tabs.tsx` names the deleted V1 `Tabs` | fixed but `my-drops-tabs.tsx` (F30d's `features/my-drops/**`): for the PM |
| Q7 | quality | MINOR | the `DEMO_TAB` test only compared the constant with itself | dropped (the demo-tab test proves it) |
| Q8 / S5 | quality, spec | MINOR | the room's region rename uncommitted and unreported | committed (783e901); in the brief |
| D1 | design-match | MINOR | a busy V1 primary `Button` (G-states' Try again) took `mint-pressed`, darker than its resting mint; the kit keeps mint | fixed: busy keeps `bg-mint` |
| D2 | design-match | MINOR | the G-states (older): a 64 px white icon circle, an 18 px title and body in `text-3` where `States.dc.html` has 88 px on stage, 22/30 and `text-2` | follow-up (not this diff) |
| S1 | spec | MINOR | the report said `code` isn't required yet; 0.13.23 requires it, so the spec says remove the `?id=` fallback | corrected; the removal is over the hour (the rooms' links, ~40 e2e opens, shared links): a BACKLOG row for the PM |
| S2 | spec | MINOR | the size figures were part 1's | reprinted from the final verify |
| S3 | spec | MINOR | "kept their values" was wrong for type and radius | corrected (brief) |
| S4 | spec | MINOR | BACKLOG's "F36: remove the V1 `shareQuery`" undone | fixed: removed with its tests and key; the deprecated mock stays |
| S7 | spec | MINOR | the routes rows, the `closedAt` fallback and the key count weren't recorded | recorded; 117 + `how`'s 27 |

Notes: design-match found no visible regression on the V2 screens (the colours keep their values; paragraphs now at
05-design-system's 15/22). `phases.ts`' V1 colours took the nearest V2 ones (V1 Detail only, unrouted). The session
gate's error copy names telebirr sign-in (older; phase 1 signs in by phone): for the PM.

## For the PM (close-out)
- BACKLOG rows: the `checkScreen()` cut-off / two-line check (§8, the owner's decision 4); the nginx CSP (SEC1); one
  sign-in-and-back link helper (Q7); the mock's join setting `onboarding.dropJoined` (C5); the join sheet's cost card
  padding (D2).
- F30d: My drops against the real backend (contract 0.13.24) — the box this report lists as "F30d".
- CLAUDE.md rules still unamended: none (7, 8, 9 and 11 read amended).
- Part 2's follow-ups: the `?id=` fallback's removal (S1, `code` required since 0.13.23); `my-drops-tabs.tsx`'s comment
  on the deleted V1 `Tabs` (F30d, S6); the G-states against `States.dc.html` (D2); the session gate's telebirr
  sign-in copy in phase 1; `generic-error`, safer play and the top-up sheet onto the kit, then one `@drop/ui` entry
  (V1 Detail's components go with it in F04g); `lib/public-links.ts` and `fairness-view.ts`' helpers (kept for
  per-drop verification since F31a: use or remove); `unusedKeys` through transitive imports and a CLI fixture run
  (Q2, Q4).

## Contract requests
None (the 1-minute reminder and the share page are questions for the owner and drop-backend, item 5–6).
