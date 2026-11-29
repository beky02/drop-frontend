# F31b — report (the share sheet, G6; the join tick; the inbox's refund line; and what the PM added)

## Review brief
- **First commits (the PM's):** the contract sync to drop-backend main's **0.13.21** (`5c97dae`; contract-keeper on the
  delta: PASS, C1–C9); main's **live-socket regression** (`265c5eb`: a stale reused fake live server, now refused by a
  code fingerprint); the bid's **busy 503** (`af0db49`: never "not charged" after a 503, O26).
- **G6** (`features/share/**`): `share-link.ts` (the one builder: `dropShareUrl` moved from F29a's share card, the three
  targets, `copyDropLink`), `ShareSheet` + `SharePreview` at `?sheet=share` on Detail (signed out too) and You're in;
  V1's `use-share.ts` onto it (no `GET /drops/{id}/share`); the `share` copy from the handoff by script.
- **The join tick** (`features/join`, `drop/drop-detail.tsx`): the always-true `sendsAckIn` gate and `remembersTick` go;
  the join mock's replay ignores the tick's body and answers 422 before 404 (`mocks/respond.ts`, `areas/join`).
- **The inbox** (`features/notifications`): the cancelled row with its refund (request 023), "Coming soon" gone.
- **0.13.21's reminder**: "we'll remind you" / "We'll text you 15 minutes before" only while the start is > 15 min away.
- **Where the risk is:** the share link and hrefs (built only by `share-link.ts`, encoded, https from a bare host); the
  sharer's handle never in a link or message; amounts from the API; the 503 copy; the 15-minute clock check.
- **Owner's answers (29 Nov):** Q1 Share only on a scheduled drop (Detail, You're in), hidden live/paused/ended and on
  the result (Copy link stays); Q2 an absolute day in the message (`shareDay`: "Fri, Nov 28, 7:30 PM"). A free drop has no
  Share either (both approved lines name the entry). **Not done:** the waiting room's reminder line (follow-up).

## Automated gate (lean, before review)
| check | result |
|---|---|
| `pnpm check` | PASS (30/30), main merged |
| `pnpm build` (in the smoke) + `pnpm size` | PASS: `/drop` **281.18 kB** (+2.4 on F31a's), `/drop/joined` **271.22 kB** (+4.0), `/drop/result` 274.87 (+0.8), `/me/notifications` 266.64 (+0.7), `/drop/live` 282.46 (+0.6) |
| mock build + `playwright --project=static` share, notifications, detail, live-socket | PASS 77/77; share + notifications again after the weekday 24/24 |
| `pnpm smoke` (drop-backend :8000, `make seed-drop`, `DROP_PORT_BASE=4173`) | PASS **15/15**: the new inbox step (H3's live read; the seed's winner outbids the new account; the OUTBID notice in `GET /me/notifications` within ~1 s and on H3) after drop-backend restarted its worker (it ran pre-B22a code) |
| **final `pnpm verify`** (main merged at 827beda, under the lock) | attempt 1: 800 passed, `live-room.spec.ts › live-joined-toast-am` failed on its run and its retry (the known timing flake: alone it passes most runs, fails under parallel load; nothing of F31b on the live join's path); **attempt 2: PASS** — live **36**, static **801**, dev **2**, no flaky; sizes `/drop` 281.26 kB, `/drop/joined` 271.31, `/drop/result` 274.89, `/me/notifications` 266.7, `/drop/live` 282.5 |
| `pnpm smoke` after the review fixes | 14/15: every F31b step green (the inbox step now outbids with a second new account); **F32b's step** (unchanged) refused at sign-in — drop-backend's per-number daily code cap for the seed winner's number (+251900000005), used up by this task's probes and repeated runs; it clears within 24 h |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| F31 4 | PASS | `share-link.test.ts` (5), `share.test.tsx` (5): encoded links, no link/button without a code or a bare host or off-status, signed out without the sharer line, no share read, Copy link's status, the handle in neither |
| F31 5 | PASS | `e2e/share.spec.ts`: 4 states × en, am; Share opens `?sheet=share`, Escape closes it with the focus on Share. The result's sheet dropped (Q1) |
| F31 9 | PASS | the final `pnpm verify` above (attempt 2) |
| 1 | PASS | `drop-detail.test.tsx` › the tick gates Pay (body reaches the server; "Asked only on your first join"), acknowledged → no tick, ENTRY_FEE_ACK_REQUIRED → the tick; `use-join.test.tsx` (the body always sent when ticked) |
| D8 | PASS | `join.test.ts` › the replay with or without the body; 422 before 404 |
| D9 | PASS | `notification-row.test.tsx` › the refund line, 0 → no amount; the smoke's inbox step |
| D10 | PASS | `sms-reminder.test.ts`, `joined-screen.test.tsx`, `drop-detail.test.tsx` › the T−15 promise |

## Screens
`e2e/screenshots/share-<detail|signed-out|copied|joined>-<en|am>.png`; the notifications states (existing spec) re-run
with the refund line.

## Self-review
- Server is right: nothing optimistic; the share sheet reads the drop, `/config` and `/me` only.
- Money: santim; `formatEtb` at render; the worth, the entry and the refund from the API; no new money line (the share
  lines approved, `common.prizeWorth` and `notifications.refund` existing/approved).
- Clock: the reminder rule on the server's now (core-ts `serverNowMs`); the preview's date line and the message's day in
  Addis time.
- Idempotency: the join's key unchanged; the tick's body travels with its key (review M2 tests green).
- Privacy and security: hrefs only from `share-link.ts`, `encodeURIComponent`'d, https from a bare host; `target=_blank`
  with `noopener noreferrer`; the sharer's handle never in a link or the message.
- Static export: `?sheet=share` through `useSearchParams` in `<Suspense>`; no new route.
- Copy: the `share` namespace from the handoff by script (am TODO(am-review)); the app names as names.

## Tests proven
| Test | Broken to see it fail |
|---|---|
| fake-live-server › /health answers its own code; 409 to another | the code check removed → 1 failed |
| fake-live-server › the fingerprint follows the code | the contract left out → 1 failed |
| e2e (manual) › live-socket against the stale :4175 server | before the guard: 3 failed at `connecting`; after: Playwright refuses to reuse it (the stale-server line, a webServer timeout) |
| room-bid › the busy 503 twice: never "not charged" | written first: failed ("You weren't charged."), green with the fix |
| drop-detail › the tick gates Pay … "Asked only on your first join" | the line hidden → 1 failed; a ticked join without its body → 5 failed |
| join mock › a retry with the same key, with or without the body | the body fingerprinted → 1 failed |
| join mock › a bad body on an unknown drop is 422 | 404 first → 1 failed |
| notification-row › the refund line; 0 names no amount | the refund never shown → 3 failed; an amount of 0 shown → 1 failed |
| sms-reminder, joined-screen, drop-detail › the T−15 promise | Detail on the switch alone → 1 failed; You're in on the switch alone → 1 failed; `>=` for `>` → 1 failed |
| share › the sharer line signed out | shown signed out → 1 failed; Share signed in only → 1 failed |
| share › the handle never in the message | the handle in the product → 1 failed |
| share-link, share › encoded links | the link unencoded → 3 failed |
| share-link, share › Share only where it may | Share on a live drop → 2 failed |
| share › Copy link copies the link alone | the message copied too → 1 failed |
| share › the worth from the API | the entry in its place → 1 failed |
| notification-row › the refund's amount never splits (D1) | written first: failed (a plain space); green with `noBreak` |
| room-bid › a busy 503, then a 429 on the resend (L1) | written first: failed ("You weren't charged."); green with the fix |
| share › no Share until /config answers (C1) | the gate removed → 1 failed |
| share › the drop's own entry in en and am; no worth without a price (M1, M2) | a constant entry → 1 failed; the worth shown when null → 1 failed |
| share › the absolute day with its weekday (Q2 of the owner) | the old `startsAt` format → 1 failed |
| e2e (manual) › a stale fake server holds the port (the PM's fail fast) | Playwright stops in 2 s: "restart pnpm dev" (was a 60 s timeout) |

## Review findings
Panel: spec-verifier, quality-reviewer, design-match, money-reviewer, contract-keeper, security-reviewer,
live-clock-reviewer (spec, quality, money, contract, security: PASS; design-match: FAIL on D1; live-clock: FAIL on L1).
Fixes: `9cc10f6` (the MAJORs), `3da1650` (the MINORs), each proven by a break (Tests proven).

| id | reviewer | sev | summary | decision |
|---|---|---|---|---|
| D1 | design | MAJOR | the inbox's refund amount split across lines ("ETB" / "15") | fixed: `noBreak`; a test asserts the no-break space (red first); the row test's NBSP normaliser had been a no-op (F32a's) |
| L1 | live-clock | MAJOR | after a busy 503, a resend never sent (a hidden WebView, offline) or refused without a 409 still said "You weren't charged." | fixed: any server 5xx marks the tap (`use-bid.ts`), so only a 409 stays definite; a 503-then-429 room test (red first) |
| C1, Q1 | contract, quality | MINOR | before `/config` answered, the share link used the fallback's example host | fixed: no link (no Share) until `fromServer`; V1 too; a held-`/config` test |
| Q3 | quality | MINOR | You're in re-rendered every minute for the preview; a hook inside an argument | fixed: the preview owns its minute clock (`serverOffsetMs` prop); `useConfig` hoisted |
| L2 | live-clock | MINOR | the reminder's promise read the phone's clock before the pong | fixed: no promise until the offset is known (Detail and You're in) |
| M1, M2, Q2 | money, quality | MINOR | no test for a null worth, the whole when-line, Amharic, another fee; absences checked without Detail rendered | fixed: one test (ETB 25, en and am, no worth); the no-Share cases check Detail's title first |
| D2, D3 | design | MINOR | the badge tile a circle; the sub-line far from the title, the label 6 px from the card | fixed: `rounded-sm`; `-mt-s-3`; `mt-s-5` |
| D6, S3 | design, spec | MINOR | no copy-failed screen; the plan's screen names | fixed: `share-copy-failed` en + am; the plan's table |
| Q8, L4 | quality, live-clock | MINOR | the fingerprint missed core-ts and the ports script | fixed (and a sync now marks `pnpm dev` stale, by design: restart it after one) |
| PM | the PM | — | a stale reused server should fail fast with "restart pnpm dev" | done: Playwright's own fake server (`FAKE_LIVE_STRICT=1`) exits at once on a stale holder (2 s, not the 60 s timeout) |
| Q6, S1, Q7, C2, C3, S4 | quality, spec, contract | MINOR | stale "Q1 pending"; `fingerprint`'s doc under the wrong function; the fixture's refund comment; the 422-before-404 source; a file outside the Files list | fixed |
| S5 | spec | MINOR | a free scheduled drop gets no Share | kept (the PM, 29 Nov): no approved free wording; **owner follow-up** |
| S6 | spec | MINOR | "Fri, Nov 28, 7:30 PM" vs the owner's example "Fri 28 Nov" | kept (the PM, 29 Nov): the app's own date order in each language |
| S7 | spec | MINOR | "Link copied" a status line in the sheet, not a toast | kept (the PM, 29 Nov): announced, and a toast would sit under the modal |
| S2 | spec | MINOR | one mock DROP_CANCELLED, not two | the plan reworded: the 0 case is the row test's |
| Q4 | quality | MINOR | `setSharing` repeats Detail's addressed-sheet code | follow-up: one `useAddressedSheet` in `lib/` (outside owns) when the waiting room's sheet comes |
| Q5 | quality | MINOR | `shareQuery` has no caller left | rejected here: F31's spec leaves its removal to F36 |
| Q9 | quality | MINOR | a third copy of the DROP mark | follow-up: a kit `DropMarkIcon` (`packages/ui`, outside owns) |
| D4 | design | MINOR | the am message runs the date into the time ("29 12:59") | native review (the am date formatter's own output) |
| D5 | design | MINOR | en footer: "telebirr ·" / "DROP" and a lone "you" wrap | follow-up (the board predicted the two-line wrap) |
| L3 | live-clock | MINOR | no test of the reminder flipping while the screen stays open | follow-up |

Notes: the bid's 503 copy is O26's product rule, stricter than the contract ("nothing stored"); the security review
found nothing; the message field has no length cap (a follow-up, UX).

## Deviations from the design
- "Link copied" is a status line inside the sheet, not a toast (S7, the PM).
- The kit Sheet's title size, overlay and header row over the board's (05 and tokens rank above the frames).
- The three app names render as names, not i18n keys (the i18n check wants Ethiopic in every am line).
- The result has no share sheet (the owner's Q1); its Copy link stays.

## Contract requests
None. Optional for drop-backend: write the join's 422-before-404 order into the operation's 422 description (C3).

## Follow-ups
- A free scheduled drop's Share needs approved free wording (owner, S5).
- `useAddressedSheet` in `lib/` (Q4); a kit `DropMarkIcon` (Q9); the en footer's wrap (D5); a reminder-flip test (L3);
  the message field's length cap; the waiting room's reminder line (contract-keeper C4: `features/wait`).
- From the sync's review: the inbox's 60 s refetch (C8), the mock cursor's tab (C9), the shell's `?? 0` for the unread
  count (C6); the mock's `refundedSantim` null for a non-player on a cancelled drop (contract-keeper C2, pre-existing).
- **After F31b merges:** the main checkout's `pnpm dev` fake server runs pre-F31b code, so Playwright will refuse it
  and say "restart pnpm dev": restart it before main's verify.

## Amharic lines derived (for the native review, TODO(am-review))
By script from the handoff (`docs/handoff/i18n/am.json` `share.*`, samples → placeholders): `share.title`, `sub`, `seeL`,
`when` "{when} · መግቢያ {entry}", `from` "ከ{handle} የተላከ", `opens`, `msgL`, `msg` "{when} በ{product} ጨረታ አብረን እንጫረት።
መግቢያው {entry} ነው።", `copy`. From money-copy by script: `notifications.refund` "የ{product} ጨረታ ተሰርዟል · {refund} ወደ ቀሪ ሂሳብዎ
ተመልሷል" (the amount formatted at render).

## Gaps
- `live-room.spec.ts › live-joined-toast-*`: the known timing flake failed the first final verify (its run and retry);
  green on attempt 2. Its first error: the room's URL not reached within 5 s after Pay, under load.
- The smoke's F32b step waits for drop-backend's per-number daily code cap on the seed winner's number to clear (this
  task's probes used it up); F32b's code is unchanged.
- **The inbox on drop-backend:** the first smoke run found no notices at all: drop-backend's worker (`arq … --watch
  app`) had run since before B22a's merge, and arq's watch mode never re-imports the code (told drop-backend's PM; its
  stack was restarted at 01:51). After the restart: 15/15.
- Whether telebirr's WebView hands `https://t.me`, `https://wa.me` and `sms:` links to the phone's apps is telebirr
  behaviour: not verified here.
