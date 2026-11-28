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
- **Owner's (pending):** Q1 where Share shows (built: SCHEDULED and paid only), Q2 the message's `{when}` (built: an
  absolute start, the existing `startsAt` format). **Not done:** the waiting room's reminder line (lane-free follow-up).

## Automated gate (lean, before review)
| check | result |
|---|---|
| `pnpm check` | PASS (30/30) |
| mock build + `playwright --project=static` share, notifications, detail, live-socket | PASS 77/77 |
| `pnpm smoke` (drop-backend :8000, `make seed-drop`, `DROP_PORT_BASE=4173`) | 12/13: the new inbox step FAILED — see Gaps |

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

## Gaps
- **The inbox on drop-backend (the PM's smoke step):** the seed's winner outbid the new account in the seeded live drop
  (join 201, bid 201), but no OUTBID notice reached `GET /me/notifications` within 15 s; the winner's own inbox is empty
  too. drop-backend's worker (`arq … --watch app`) has run since 28 Nov 22:08, before B22a's merge (29 Nov 00:05):
  being checked (see the final report).
- Whether telebirr's WebView hands `https://t.me`, `https://wa.me` and `sms:` links to the phone's apps is telebirr
  behaviour: not verified here.
