# F31a — report (the bid log, G5; Winners, G3)

## Review brief
- **The contract sync** (db9bc20, F31's first commit, pre-approved): 0.13.16 → 0.13.18 from drop-backend main; the
  tests' fallout (Me's required `entryFeeAcknowledged`, the marks' examples, the join's live body, a before-B21 paused
  cast); request 005 set to synced. Contract-keeper reviewed the delta: clean; its follow-ups are in F31a/F31b's specs.
- **G5** (`features/bid-log/`): `/drop/bids?code=` via `useDropId()`; `bidPagesQuery` (packages/api `queries/bids.ts`:
  `order=desc`, 50 a page, `beforeSeq`; the session's while signed in, its own key root, signed-in answers user-scoped);
  the header card, the rows (ladder fee by `bidNumber`, the API's mask, Addis time to the second, "(you)" from
  `MyDropState.bids`), the winner's green card with the yellow tag and the end note (`end-note.ts`, core-ts phase
  reset), Load earlier bids; the live gate on 401 / 403 NOT_REGISTERED (the drop's own Join price), FORBIDDEN's paused
  line, not found, offline.
- **G3** (`features/winners/`): `winnersPagesQuery` (`q` trimmed, cursor; its own root); the hero (https-only delivery
  photo, "Won for" `winnerSpentSantim` + "Won with · N bids", the mask only from `winnerPhoneMask`), earlier rows to
  their results, the debounced search, Show more; empty, no results, offline.
- **V1 goes**: `fairness/drop-log.tsx` and `/settings/fairness?id=`; the ascending `bidLogQuery`. Mocks: winners paged
  by 20; `log.csv` 409 while running (C3); MyDropState sends the user's receipts (B23b).
- **Where the risk is**: the session-keyed live log (a player's answer must not outlive a sign-out), masks and the
  delivery photo, prices from the ladder, the end note's phase (no pause data).
- **Not done**: the share sheet and the join tick (F31b); per-drop verification links (F34); delivery pills and stats
  strips (no data in the contract).

## Automated gate (lean, before review)
| check | result |
|---|---|
| `pnpm check` | PASS (miniapp 1,438; api 1,605) |
| `pnpm build` + static export | PASS (in `pnpm smoke`) |
| `pnpm size` | PASS: `/drop/bids` **269.32 kB**, `/winners` **268.57 kB**, `/settings/fairness` 268.12 kB |
| `pnpm build:mock`, `playwright --project=static` bid-log, winners, fairness, routes, result, home | PASS: 172/175, then the three Amharic states green once the drafts landed (4/4 rerun) |
| `pnpm smoke` (drop-backend :8000, `make seed-drop`, `DROP_PORT_BASE=4173`) | PASS 13/13: a won drop's log (desc by 50, the winner's card) and Winners (the hero, a search by its code), signed out |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | PASS | `bid-log.test.tsx` › "newest first by 50 …", "the end note …", "(you)", "no winner …", "the end of the log" |
| 2 | PASS | `bid-log.test.tsx` › 401, 403 NOT_REGISTERED, a player (session), FORBIDDEN, a finished drop signed out |
| 3 | PASS | `e2e/bid-log.spec.ts` 10 states × en, am |
| 4 | PASS | `winners.test.tsx` (7) and `queries/winners.test.ts` |
| 5 | PASS | `e2e/winners.spec.ts` 7 states × en, am |
| 6 | PASS | `fairness.test.tsx` › "`?id=` shows the general page and reads no bid log"; `drop-log.tsx` deleted |
| 7 | PASS (lean) | the gate above; the final `pnpm verify` after the review fixes |

## Tests proven
| Test | Broken to see it fail |
|---|---|
| queries › bidPagesQuery pages newest first by 50 | `order: "asc"` → 1 failed; the next page from the newest row → 1 failed |
| queries › signed in sends the token | always a spectator's read → 1 failed |
| bid-log › newest first … the winner on winningBid.seq; ladder prices | two winner cards → 1 failed; the fee off by one → 1 failed |
| bid-log › 403 NOT_REGISTERED | NOT_REGISTERED as a generic error → 1 failed |
| bid-log › 403 FORBIDDEN | FORBIDDEN as a generic error → 1 failed |
| bid-log › (you) | no marker → 1 failed (rewritten without paging after a load timeout) |
| bid-log › the end note | no note → 1 failed |
| winners › the hero … Won for from the API | the prize's worth in its place → 1 failed |
| winners › a mask only from winnerPhoneMask | the mask dropped → 1 failed |
| winners › the photo | `http:` and `data:` allowed → 1 failed |
| winners › search: q only after the debounce | no debounce → 1 failed (rewritten: the first version checked before any fetch could start and stayed green) |
| winners › paging by cursor | no next page → 1 failed |
| mocks › log.csv 409 before the end | no 409 → 1 failed |
| mocks › winners pages of 20 | one page → 1 failed |

## Self-review
- Server is right: every row, price, mask and amount from the API; nothing patched.
- Money: santim; `formatEtb` at render; fees from the drop's ladder; the join gate's price is the drop's own fee.
- Clock: the end note's reset from core-ts; times in Addis (`formatDate`); no countdown here.
- Privacy: masks only through MaskedPhone from the API; the delivery photo https only; the live log keyed by session.
- Static export: `useDropId()` in `<Suspense>`; two new routes built.
- Copy: `bidLog`/`winners` from the handoff by script; reused existing lines; three new state lines approved (en),
  their Amharic drafted here (TODO(am-review)).

## Screens
`e2e/screenshots/bid-log-<state>-<en|am>.png` (ended, page-2, no-winner, live-gate, empty, end, loading, error,
offline, not-found) and `winners-<state>-<en|am>.png` (list, search, no-results, empty, loading, error, offline).

## Review findings

## Gaps
- **"Won with" in Amharic**: the handoff's `winners.wonWith` am ("ለማሸነፍ የወጣ") is the same words as `result.wonFor`'s,
  so the hero reads them twice ("ለማሸነፍ የወጣ" · "ለማሸነፍ የወጣ · 6 ቢዶች"): native review.
- The mock's winning bid shows "#1" though the result says 6 bids (the mock's log and result disagree; F29a noted it).
- The end note's phase is worked from the scheduled start: a pause before the winning bid could put it in a later phase
  (plan D5's caveat; DropDetail has no pause data).
- The per-drop CSV, terms and day-hash links are gone with `drop-log.tsx` until F34.

## Owner answers recorded (28 Nov 2026)
- `winners.search` "Search by prize or code" — am "በሽልማት ወይም በኮድ ይፈልጉ", built by script from the handoff's line
  without its phone part (TODO(am-review)).
- Winners: "Won with · {bids} bids" and the existing `result.wonFor` · `winnerSpentSantim`; no new money line.

- The three state lines (the owner, 28 Nov 2026), English as written: `bidLog.liveGate`, `winners.noResults`,
  `winners.empty`; their Amharic drafted here (below), TODO(am-review).

## Amharic lines derived or drafted (for the native review, TODO(am-review))
Drafted here (the PM writes no Amharic; built from words the app's Amharic already uses):
- `bidLog.liveGate` "ጨረታው በቀጥታ እያለ ቢዶቹን ማየት የሚችሉት ተሳታፊዎች ብቻ ናቸው።"
- `winners.noResults` "ከ"{q}" ጋር የሚዛመድ አሸናፊ የለም።"
- `winners.empty` "እስካሁን አሸናፊ የለም። የመጀመሪያው እዚህ ይታያል።"

Derived by script:
`winners.search` (above); `bidLog.ended` "{code} · {date} ተጠናቋል", `bidLog.listTitle` "ከ{total} ቢዶች የመጨረሻዎቹ {shown}",
`bidLog.endNote` (the handoff's line with `{seconds}` and `{handle}` in place of its samples) — placeholders by script,
the words the handoff's.

## Files outside F31's first owns
In F31a's spec and plan: the fairness screen, test and messages; `lib/page-messages.ts`; `queries.test.ts`;
`mocks/areas/public/**`; `e2e/live-backend.smoke.ts`; plus `packages/api/src/mocks/store.test.ts` (log.csv's 409),
`packages/api/src/mocks/areas/join/store.ts` (MyDropState's receipts), `apps/miniapp/src/lib/live-demo/align.test.ts`
(allows those receipts), `e2e/fairness.ts` (the per-drop states removed).
