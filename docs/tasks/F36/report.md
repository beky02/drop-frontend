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
  "You were outbid while away" once after the resync, only if leading when the page hid and outbid by the server's
  state now (`features/live/use-outbid-away.ts`); a signed-out visitor's Detail bar "Log in or sign up" →
  `/welcome/?next=<the drop>` (`features/drop/detail-bar.tsx`). Copy: `copy.md`.
- **Budget and deploy:** `.size-limit.js` at 290 KB per route (every exported route); `deploy/nginx/miniapp.conf`.
- **Left, with the owner's decisions:** the two-line check (BACKLOG), the share preview and `/d/<code>` (drop-backend
  B23), the 1-minute reminder (out); My drops against the real backend (F30d, contract 0.13.24).
- **Part 2, V1's removal:** waits for lane A's F38 (Storybook out) to merge (the PM).
- **Risk:** the journey's live half (~2.6 min a locale); the leading announcement's timing (both server answers); the
  outbid-while-away line waits for the resync's snapshot on a live connection (never the snapshot it came back to).

## Automated gate (lean, before the panel)
| check | result |
|---|---|
| `pnpm check` | PASS (typecheck, lint with boundaries, unit and golden tests, i18n keys, contract types, prettier, static export) |
| `pnpm build` | PASS (31 exported routes) |
| `pnpm size` | PASS at 290 KB per route: the largest `/drop/live` 284.64 kB; since F35 `/` 282.7 (+0.2), `/drop` 283.88 (+0.13), `/drop/live` 284.64 (+0.3), `/practice/live` 275.7 (+0.24), the rest within 0.1 |
| e2e | PASS `acceptance-signup`, `acceptance-drop`, `acceptance-visitor` (en, am) on the static mock build; the earlier lean gate's static and live projects (878) before the owner's three |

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
| "Pay ETB 10 & join" once (double tap, flaky network) | met | `use-join.test.tsx` "a double tap sends one request; …", "a lost answer is sent once more with the same key"; `acceptance-drop` (the charges) |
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
| mocks auth "makes the new account: …" | (new mock behaviour; its absence was the journey's failure: Home after sign-up showed the sample user's drops) |

## Contract requests
None (the 1-minute reminder and the share page are questions for the owner and drop-backend, item 5–6).
