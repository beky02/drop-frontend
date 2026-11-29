# F30d — plan (My drops on the real backend, sync contract 0.13.24)

**Auto-approved** (chain mode, lane A; the PM, 29 Nov 2026). Scoped by the lead: M (~2 h), no split.

## Understanding
drop-backend now serves `GET /me/drops` (B22b part 1, 0.13.24) with request 021's `MyDropRow.product.image`. The sync
marks the route built, so live mode stops answering "Coming soon" and My drops and Home's "Your drops" show the
player's real rows. Rows follow 0.13.24: the photo `imageSmall ?? image`; a LIVE row whose clock has run out shows
"result coming", never "Bid back"; the cancelled refund and the leader rules come from the row. The mocks follow the
same rules, so tests, screens and the real backend agree.

## Doc conflicts and decisions
- **The sync** (the owner's standing approval): its own commit first, `contracts: sync 0.13.24` (e3e6627); the diff is
  drop-backend 6f05447's (VERSION, openapi, the generated types and marks).
- **"Result coming" copy:** no new line. `live.endedStatus` "Drop ended · result coming" (en and am, already shipped
  in the room) copied by script into `myDrops.resultComing` and `home.mEnded`.
- **When a row is past its deadline** (rule 4): LIVE only (a paused clock stands still). While the card follows its
  drop, the socket's clock decides (resets move the deadline, F37); otherwise `deadlineAt` against the server's time
  (core-ts `serverNowMs` with the cards' pong offset). One hook for both cards (`useOverdue`, in `your-drops.tsx`
  beside `rowState`, which already serves both).
- **Refetch on focus** (the contract: "reload from the first page"): both queries get `refetchOnWindowFocus: "always"`;
  an infinite query's refetch starts from the first page.
- **The lead's spec fixes, taken:** `owns` adds `e2e/my-drops.ts`, `packages/i18n/src/messages/{myDrops,home}/*` and
  `apps/miniapp/src/features/home/your-drops.test.tsx`; AC 2 names Home's strip (photo, no Bid back past the
  deadline), the refetch, and "Coming soon" replaced; AC 3 flips the F26a smoke step's wording and adds the My drops
  step after the join; the mock follows 0.13.24 explicitly; "no rows built from other routes" reworded (the client
  never had a fallback; the mock builds rows from its own store).
- **Outside `owns`** (both the sync's consequences): `apps/miniapp/src/features/me/smart-button.test.ts` — its
  `MyDropRow` fixture needs the now required `image`; `packages/api/src/implemented.test.ts` — its examples of a marked
  operation (`GET /me/drops`, built now → `PUT /awards/{dropId}/photo-consent`, B23c) and of a marked field
  (`PreferencesPatch.homeChecklistHidden`, B22b → B22d); `scripts/sync-contracts.test.mjs` — it pins today's marks
  (`GET /me/drops` gone, `CLAIM_UPDATE`'s task B22d).
- **Left:** F30b's L6 (a Paused chip: no approved label), C3 (403 without Try again) unless trivial, M3/M4/C2/D7–D9
  (other files or waiting on others); `postponedFromStartAt` (null until B25).

## Design
- **API:** `GET /me/drops?tab&cursor` (`myDropsQuery` for Home's first page, `myDropsPagesQuery` for My drops' pages),
  keys `myDrops(tab)`, `myDropsPages(tab)`; `refetchOnWindowFocus: "always"`. Errors: 401 (the session), 403 and 5xx
  (GenericError + Try again), NETWORK (offline); 422 can't come from the app (it sends only its own tab and the
  server's cursor). No idempotency (a read).
- **Mocks** (`packages/api/src/mocks/areas/me/store.ts`, `handlers.ts`): `product.image` from the drop's main photo;
  `nextFeeSantim` null in finished; `isLeader` false on CANCELLED; `leaderHandle` null on NO_WINNER, CANCELLED,
  POSTPONED; ties by `dropId` (asc in active, desc in finished); 422 for a cursor over 200, malformed, from the other
  tab, and a missing or unknown tab.
- **My drops** (`features/my-drops/my-drops-screen.tsx`): "Coming soon" goes; `Thumb` gets `imageSmall ?? image`;
  `LiveCard` past its deadline: the "result coming" line in place of the outbid line, "Enter live" in place of
  "Bid back".
- **Home** (`features/home/your-drops.tsx`): the photo fallback; `rowState(row, fresh, overdue)` → `mEnded` past the
  deadline (no `mOut`).
- **Amounts:** spent, max spend, refund and the next fee from the row, `formatEtb` at render (unchanged); "Bid back ·
  ETB" never past the deadline.

## Screens and states
| frame | route | state | reached by | screenshot |
|---|---|---|---|---|
| V2MyDrops | `/me/drops` | active (live, upcoming) | mock rows | my-drops-active (existing) |
| V2MyDrops | `/me/drops` | live row past its deadline: result coming | a mock LIVE drop with `deadlineAt` past | my-drops-result-coming |
| V2MyDropsFinished | `/me/drops?tab=finished` | finished (won, lost, cancelled) | mock rows | existing |
| V2MyDropsEmpty | `/me/drops` | empty | no joined drops | existing |
"Coming soon" (F30b's live-mode state) leaves the table.

## Files
`contracts/**`, `packages/api/src/{schema.d.ts,implemented.gen.ts}`, `packages/live/src/ws-types.ts` (the sync);
`packages/api/src/queries/me.ts` (focus refetch); `packages/api/src/mocks/areas/me/{store.ts,handlers.ts,
handlers.test.ts}`; `apps/miniapp/src/features/my-drops/{my-drops-screen.tsx,my-drops.test.tsx}`;
`apps/miniapp/src/features/home/{your-drops.tsx,your-drops.test.tsx}`; `packages/i18n/src/messages/{myDrops,home}/*`
(`resultComing`, `mEnded`; `myDrops.soon` goes); `e2e/{my-drops.ts,my-drops.spec.ts,live-backend.smoke.ts}`;
`docs/contract-requests/021-my-drop-row-image.md` (→ synced); `apps/miniapp/src/features/me/smart-button.test.ts`
(outside `owns`, above).

## Acceptance criteria → tests
| AC | test | how |
|---|---|---|
| 1 | the sync commit; `pnpm check` | the diff is 0.13.24's only |
| 2 | `handlers.test.ts` "GET /me/drops (0.13.24)"; `my-drops.test.tsx`; `your-drops.test.tsx` | the image, no next fee once finished, no leader on CANCELLED, no leader handle on NO_WINNER/CANCELLED/POSTPONED, dropId ties, 422 cursors (>200, malformed, other tab) and tab (missing, unknown); the photo fallback on both cards; result coming past the deadline (socket clock and row deadline) with no Bid back on both; the refetch on focus from the first page; live mode lists the route's rows |
| 3 | `e2e/live-backend.smoke.ts` "F30d: My drops lists the joined drop" | after F27c's join, the drop on My drops (Active) and on Home's strip |
| 4 | `e2e/my-drops.spec.ts` | every G2 state + result coming, `checkScreen()` en + am |
| 5 | the gate | plan §4 |

## Risks
Money: Bid back's fee only while bids are taken (not past the deadline), from the row. Live/clock: the deadline judged
on the server's clock or the followed socket, never the phone's. Privacy: other players by handle only (as before).
Smoke: drop-backend's worker must run 6f05447 (a 0.13.23 API answers 404): restart its `make dev` if needed (asked of
its PM), fresh numbers, `DROP_PORT_BASE=4173`.

## Out of scope
`postponedFromStartAt`; Me's B22d rows; a Paused chip; the tabs refactor.

## Sub-tasks
None.
