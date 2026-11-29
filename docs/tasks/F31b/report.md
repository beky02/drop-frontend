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

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| F31 4 | PASS | `share-link.test.ts` (5), `share.test.tsx` (5): encoded links, no link/button without a code or a bare host or off-status, signed out without the sharer line, no share read, Copy link's status, the handle in neither |
| F31 5 | PASS | `e2e/share.spec.ts`: 4 states × en, am; Share opens `?sheet=share`, Escape closes it with the focus on Share. The result's sheet dropped (Q1) |
| F31 9 | PASS (lean) | the gate above; the final `pnpm verify` after the review fixes |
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

## Amharic lines derived (for the native review, TODO(am-review))
By script from the handoff (`docs/handoff/i18n/am.json` `share.*`, samples → placeholders): `share.title`, `sub`, `seeL`,
`when` "{when} · መግቢያ {entry}", `from` "ከ{handle} የተላከ", `opens`, `msgL`, `msg` "{when} በ{product} ጨረታ አብረን እንጫረት።
መግቢያው {entry} ነው።", `copy`. From money-copy by script: `notifications.refund` "የ{product} ጨረታ ተሰርዟል · {refund} ወደ ቀሪ ሂሳብዎ
ተመልሷል" (the amount formatted at render).

## Gaps
- **The inbox on drop-backend:** the first smoke run found no notices at all: drop-backend's worker (`arq … --watch
  app`) had run since before B22a's merge, and arq's watch mode never re-imports the code (told drop-backend's PM; its
  stack was restarted at 01:51). After the restart: 15/15.
- Whether telebirr's WebView hands `https://t.me`, `https://wa.me` and `sms:` links to the phone's apps is telebirr
  behaviour: not verified here.
