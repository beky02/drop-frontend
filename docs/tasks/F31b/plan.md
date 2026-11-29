# F31b — plan (the share sheet, G6; the join tick; the inbox's refund line)

**Auto-approved** (chain mode, lane A, 29 Nov 2026). Split from F31 at its plan gate. Board notes:
`docs/tasks/F31b/boards.md` (§8: 19 ambiguities). The owner's answers so far (via the PM): `share.when` "{when} · entry
{entry}" and `share.msg` "Join me in the {product} drop {when}. Entry is {entry}." approved (Amharic from the handoff,
TODO(am-review)); SEC1 confirmed (a phone search never sent). **Answered (the owner, 29 Nov, README):** Q1 Share only on
a scheduled drop (Detail, You're in), hidden live, paused, ended and on the result (Copy link stays); Q2 the shared
message gives an absolute day ("Fri 28 Nov, 7:30 PM"). Decided here on the same ground: a **free** scheduled drop has no
Share either (both approved lines name the entry: "ETB 0" is never shown).

**Done first, each its own commit:**
- `5c97dae` the contract sync to drop-backend main's **0.13.21** (the PM: "whatever main has"; 0.13.19 the inbox,
  0.13.20 the bid ceiling, 0.13.21 DROP_STARTING); contract-keeper on the delta: PASS (findings C1–C9 below).
- `265c5eb` main's live-socket regression (the PM): the cause was Playwright reusing the main checkout's long-running
  `pnpm dev` fake live server (started 28 Nov 09:21, before the 0.13.13–0.13.18 syncs), whose messages the fresh mock
  build refuses, so its live client stayed `connecting`. Proven both ways (fresh server 3/3 green; that stale server, the
  same 3 failures). The guard: the fake server's code fingerprint (`e2e/fake-live-code.ts`), Playwright reuses it only
  through `/health/<code>` (a stale one 409, an older one 404) and the new one names the holder on stderr. The stale
  process itself is the user's: restarting `pnpm dev` clears main (told the PM).
- `af0db49` the bid's busy 503 (0.13.20; the PM's check of F28a's Still-checking path): after its one same-key resend a
  503 says "We couldn't confirm your bid", never `liveRoom.refused` ("…You weren't charged."): O26 keeps that line from
  timeouts, and 0.13.20's 503 is one. The ceiling from `/config` and the same-key resend after Retry-After were already
  right (room-bid tests).

## Understanding
A player can share a drop with a friend from the app: a sheet with a preview of what the drop is, an editable message and
four targets (Telegram, WhatsApp, SMS, Copy link), each carrying the drop's share page `https://<shareHost>/d/<code>`
built on the client, signed out too, and never a call to the deprecated `GET /drops/{id}/share`. The join tick follows
`Me.entryFeeAcknowledged` now that the live server records it (0.13.18): the always-true gate goes. The inbox's cancelled
row gets its approved refund amount (request 023, 0.13.19), and the 0.13.21 reminder rule keeps "we'll remind you" true.

## Doc conflicts and decisions
- **D1 One link builder**: `features/share/share-link.ts`: `dropShareUrl(shareHost, code)` (moved from F29a's
  `result/components/share-card.tsx`; the bare-host check, https only, the code encoded) and `copyDropLink`. The result
  imports it from there; `share-card.tsx` keeps the card.
- **D2 The sheet** `features/share/share-sheet.tsx` (kit `Sheet`, a modal dialog) at `?sheet=share`: Detail (`/drop`),
  You're in (`/drop/joined`, "Invite a friend"); not the result (Q1: its Copy link stays). Back/× closes it (the query
  param goes), focus returns to Share (the dialog's own return).
- **D3 The preview** `features/share/components/share-preview.tsx` (boards §3–§5): prize art (`imageMedium ?? image`
  through `safePhoto`), "Prize worth ETB X" = existing `common.prizeWorth` + `referencePriceSantim` (no line when null),
  `share.when` with the date line and the drop's own `entryFeeSantim` (always paid: D6), "`Me.handle` shared this with
  you" (signed in only; never in the link or the message, O25), "Opens in telebirr
  · DROP".
- **D4 The message**: a textarea prefilled from `share.msg` with `product.name`, `{when}` = an absolute day with its
  weekday (Q2; a new `shareDay` format in `@drop/i18n`: "Fri, Nov 28, 7:30 PM" in en's own order) and the drop's entry;
  edits stay while the sheet is open, a reopened sheet starts again from the prefill; an emptied message sends the link
  alone.
- **D5 Targets** (boards §6): Telegram `https://t.me/share/url?url=<link>&text=<msg>`, WhatsApp
  `https://wa.me/?text=<msg> <link>`, SMS `sms:?body=<msg> <link>`, each `encodeURIComponent`'d; Copy link copies the
  link alone (G4's rule) and says "Link copied" (`detail.copied`) as a status line inside the sheet (a toast would sit
  under the modal, boards §8.4); a failed write `detail.shareFailed`. Whether telebirr's WebView hands `t.me`, `wa.me`,
  `sms:` to apps is telebirr behaviour: not assumed, a Gap.
- **D6 Share visibility**: a SCHEDULED drop with a paid entry (Q1), with a code and a `shareHost` that is a bare host
  (else no button, no link); signed out too. 0.13.21 no longer marks `DropSummary.code`, so live mode shows it (F31's "until B19" is past). `use-share.ts`
  (V1, unrouted `detail-screen.tsx`) moves onto `share-link.ts`: nothing calls `GET /drops/{id}/share`.
- **D7 The join tick** (the sync review C6): `sendsAckIn` and `remembersTick` go (0.13.18's Retires): a ticked join
  always sends `{acknowledgeNonRefundable: true}`, "asked only on your first join" always shows; the stale "absent counts
  as not" comments go. C7 rejected: the review took the unrouted V1 `detail-screen.tsx` (listed in `v1-files.txt`) for
  V2; the routed V2 `drop-detail.tsx` sheet already shows the tick while `entryFeeAcknowledged` is false or on the 409.
- **D8 The join mock** (C4, C5): the replay of `POST /drops/{dropId}/registrations` ignores the body in its fingerprint
  (the contract's join exception); the body's 422 comes before the 404.
- **D9 The inbox** (request 023, contract-keeper C1, C2): `notifications.refund` becomes money-copy's full approved line
  ("{product} drop was cancelled · {refund} is back in your balance", the amount formatted at render; Amharic copied
  from money-copy by script); 0 or no amount → the first half (the existing line, under a new key `cancelled`). The mock's
  DROP_CANCELLED carries `amountSantim` (the 0 case in the row's test). The "Coming soon" branch (C7) can't happen any more: it
  goes with its string and tests. The smoke reads the inbox on drop-backend: the new account outbid by the seed's winner
  gets an OUTBID row in the app.
- **D10 Reminders** (C4, C5): "We'll text you 15 minutes before" (You're in) and Detail's "· we'll remind you" only
  while the drop's start is more than 15 minutes from the server's now (core-ts `serverNowMs`); no copy changes. The
  waiting room's line (`features/wait`) is lane-free follow-up.

## Design
- `features/share/{share-link.ts, share-sheet.tsx, components/share-preview.tsx}` + tests (the `?sheet=` state lives in
  each screen, as Detail's other sheets).
- Mounts: `drop/drop-detail.tsx` (`Sheet` gains "share"; the Share button for everyone with a link),
  `join/joined-screen.tsx` ("Invite a friend" opens it); the result keeps its Copy link (its link from `share-link.ts`).
- The targets' app names (Telegram, WhatsApp, SMS) are names, not i18n keys: the same in both languages (the handoff's
  am keeps them in Latin script), and the i18n check wants Ethiopic in every am line.
- Reads: `useConfig().links.shareHost`, the drop (already loaded), `meQuery` for the handle (signed in).
- Copy: `packages/i18n/src/messages/share/{en,am}.json` from the handoff by script (the board's 13 keys; `share.when`,
  `share.msg` approved).
- Amounts: `referencePriceSantim`, `entryFeeSantim` (the drop's own), the inbox's `params.amountSantim`; formatEtb at
  render with `noBreak`.

## Screens and states
| frame | route | state | how | screenshot |
|---|---|---|---|---|
| V2Share | `/drop?code=&sheet=share` | signed in (the sharer line) | the sample's LG 55" TV | share-detail |
| V2Share | same | signed out (no sharer line) | the mock bridge outside telebirr | share-signed-out |
| V2Share | same | copied | tap Copy link (a clipboard that answers) | share-copied |
| V2Share | same | copy failed | tap Copy link (a clipboard that refuses) | share-copy-failed |
| V2Share | `/drop/joined?code=&sheet=share` | from You're in | the joined sample | share-joined |
| H3 | `/me/notifications` | the cancelled row with its refund | the mock's notices | notifications-* (existing spec) |

## Files
`features/share/**` (new), `drop/drop-detail.tsx`, `join/{joined-screen.tsx, join-sheet.tsx, use-join.ts}` + tests,
`result/{result-screen.tsx, components/share-card.tsx}`, `drop/use-share.ts` (V1 onto share-link), `i18n/messages/share/*`,
`lib/page-messages.ts`, `mocks/areas/join/**`, `mocks/respond.ts` (the join's fingerprint), `e2e/share.{ts,spec.ts}`;
outside F31b's first owns (the PM's additions): `features/notifications/**`, `i18n/messages/notifications/*`,
`mocks/areas/notifications/**` (request 023), `features/live/{bid-answer.ts, bid-answer.test.ts, room-bid.test.tsx}`
(the PM's 503 check), `e2e/{fake-live-code.ts, fake-live-server.ts, fake-live-server.test.ts}` and `playwright.config.ts`
(main's regression), the sync's test fallout (`packages/api/src/{client,implemented}.test.ts`,
`scripts/sync-contracts.test.mjs`), `docs/contract-requests/023-*.md`, `e2e/live-backend.smoke.ts` (the inbox),
`drop/detail-bar.tsx` (D10), `packages/i18n/src/format.ts` (D4's `shareDay` format), `e2e/notifications.spec.ts`
(a comment: "Coming soon" went).

## Acceptance criteria → tests
| AC | test | how |
|---|---|---|
| F31 4 | `share-link.test.ts`, `share.test.tsx` | each target's href carries the encoded link; no host / a non-bare host / no code → no link, no button; signed out without the sharer line; no `GET /drops/{id}/share`; Copy link's status; the sharer line never in the link or message |
| F31 5 | `e2e/share.spec.ts` | the sheet's states en + am, signed in and out; Back closes it and focus returns to Share |
| F31 9 | gate | plan §4 |
| 1 | `use-join.test.tsx` / `drop-detail` tests | live mode: the body sent when ticked; acknowledged → no tick; a 409 ENTRY_FEE_ACK_REQUIRED shows it |
| D8 | `mocks/areas/join/join.test.ts` | a replay without the body → the stored answer; 422 before 404 |
| D9 | `notification-row.test.tsx`, smoke | the refund line with the amount; 0 → the first half; the inbox on drop-backend |
| D10 | `joined-screen` / `detail-bar` tests | the reminder line only while the start is > 15 min away |

## Risks
Money: amounts only from the API (the drop's entry, the worth, the refund), formatted at render. Privacy: the sharer's
handle never in the link or message; the link https only from a bare host. Security: hrefs built only by `share-link.ts`
and `encodeURIComponent`. Clock: the 15-minute check through core-ts's server now.

## Out of scope
The share page itself (B23), Open Graph; push; the waiting room's reminder line (follow-up); the inbox's 60 s refetch,
its mock cursor's tab, the shell's `?? 0` for the unread count (contract-keeper C6, C8, C9: follow-ups).

## Sub-tasks
None: one reviewable change.
