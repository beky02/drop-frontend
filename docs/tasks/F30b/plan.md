# F30b plan: My drops (G2)

**auto-approved** (chain mode, lane B, 28 Nov 2026). The owner's answers 1–3 came with the PM's message. Items 4–5
(the finished rows' money lines, a won row on a FORFEITED drop) went to the PM with exact text at this plan: those
lines stay out until `approved` in money-copy.md, and the rest is built meanwhile. The lead's size: G2 ~3.5 h after the
split (D1).

## Understanding
My drops is the player's list of every drop they joined:
- **Active:** live cards with their clock, the outbid line, the bids used and the spend, and **Bid back · ETB
  fee**; upcoming and postponed rows with the entry paid.
- **Finished:** one card per outcome, with its next step: claim, prize status, result or transactions.
- **Empty:** a way to find a drop, plus the open live drop with its own price.

All of it comes from `GET /me/drops`, which drop-backend hasn't built yet (B22). In live mode the client's gate
answers `NOT_AVAILABLE_YET` before any request, so real users see "Coming soon" until B22, and everything else is
proven against the mocks.

## Doc conflicts and decisions
- **D1: split** (the lead: F30b ~5.5–6 h). F30b keeps G2; the handle change is [F30c](../F30c/spec.md) (spec written
  here; the PM adds its README row).
- **D2: the owner's answers (28 Nov):**
  - no tab counts (the board draws them);
  - no "Reminder on" badge (no field);
  - the empty state's live row prices its button with the open live drop's own `entryFeeSantim`
    (`dropCard.joinLive` "Join live · ETB {entry}", approved; the board's pill has no price, and the owner's answer
    wins), and shows no row when none is open.
- **D3: pending money lines** (items 4–5, sent to the PM with exact text). Until each is `approved` they stay out:
  - the finished cards' result lines;
  - the "Cancelled · refunded" chip;
  - the "Upcoming · entry paid" label (the handoff's `myDrops.soonH`, about the entry fee).

  Meanwhile:
  - a finished card shows its chip, date, name and button;
  - a cancelled card's chip is `common.statusEnded`;
  - the upcoming rows have no label above them; each row's "Entry paid" badge (`join.paidL`, existing) says it.
- **D4: FORFEITED with `outcome.won`.** The lead's view, put to the owner (item 5): check `status` first, as
  drop-backend's changelog says. No "You won!" and no Claim; instead "Ended" plus "See the result ›" → the result
  page, which explains it (F29). Its line waits for item 4.
- **D5: live mode before B22.** The query's `NOT_AVAILABLE_YET` (or any gate refusal) shows an EmptyState with
  `myDrops.title` and the existing `me.soon` "Coming soon" / "በቅርቡ": never "No drops yet", never a retry loop. No new
  copy.
- **D6: touch targets ≥ 48 px** (rule 10) where the board draws 40 px tabs and buttons and a 36 px practice link: a
  recorded deviation (boards.md §6).
- **D7: Tabs** are built in `features/my-drops/components/` (the only Tabs, `packages/ui/src/tabs`, is V1), with V1's
  keyboard behaviour: ←/→ wrap, Home, End, roving tabindex, one tabpanel; `router.replace(?tab=)`.
- **D8: the practice link** follows F30a's rule: hidden while the `/practice` row has no `headingKey` (F35).
- **D9: postponed rows** come SCHEDULED with `postponedFromStartAt` (B25: POSTPONED is no longer produced; handled
  too until B25). Their line is `dropCard.moved` (approved).
- **D10: claimed won row** (not drawn): chip "You won!" plus "Prize status ›" (the handoff's `claimStatus.title`,
  non-money) → `/claim/status?code=`; unclaimed → "Claim your prize" → `/claim?code=`.
- **D11: copy sources.**
  - Non-money lines come from the handoff's `myDrops` namespace, as written: title, tabs, "Live now", "Outbid by
    {handle}", "{used} of {max} bids used", the empty state's lines, "Live now · you can still join",
    "LIVE · {clock} · {count} in this drop", "Claim your prize", "See the result". The samples are turned into
    placeholders.
  - Money lines are reused from their approved namespaces: `myDrops.spent`, `myDrops.seeTx`, `liveRoom.back2`,
    `dropCard.joinLive`, `dropCard.moved`, `join.paidL`.
  - The won chip "You won!" / "አሸንፈዋል!" is on the board only (no handoff key, not money) and is used as drawn.
- **D12: files outside the old owns** (added to the spec): `lib/page-messages.ts` (the row), `e2e/my-drops.ts`.
  No lane A file: G2 reads `features/drops` and `features/home`'s `rowState`.

- **D13: no bottom nav on G2.** The board draws the BottomNav (Me active). The shell draws it only on the four tab
  screens (05-design-system §3; `app-shell.tsx`), and inner screens have a BackBar. The design system wins (the order
  of truth); a recorded deviation.

- **D3/D4 settled (the owner, 28 Nov 2026, money-copy §5):**
  - approved and shipped: the won, lost, forfeited and cancelled lines (`wonLine`, `lostLine`, `forfeitLine`,
    `cancelledLine`), the "Cancelled · refunded" and "No winner" chips, and "Upcoming · entry paid";
  - still pending (no Amharic): `cancelledLineNoBids` and `noWinnerLine`, so a no-bids cancel and a no-winner row
    show their chip alone;
  - the key names are the PM's.
- **D14: the empty state's join button on its own full-width line** (review D1). The board's pill sits beside the
  text without a price; with the owner's price, it squeezed the name and covered the clock in Amharic. A recorded
  deviation.
- **D15: live mode's "Coming soon" is unit-tested only** (review S2). A mock build can't reach the client's live-mode
  gate, and the live build has no session to read `GET /me/drops` with. No screenshot.

## Design
- **Route:** `app/me/drops/page.tsx` → `<WithMessages add={PAGE_MESSAGES.myDrops}>` →
  `features/my-drops/my-drops-screen.tsx` `MyDropsRoute`. It reads `?tab=` inside `<Suspense>`, the default being
  active.
- **Data:**
  - `myDropsPagesQuery(api, tab)` (`infiniteQueryOptions`, key `[...myDrops(tab), "pages"]`, cursor paging, a
    "Load more" button);
  - `dropsQuery(api, "live", signedIn)` for the empty state's live row;
  - `useConfig` for the practice rule.
  - Nothing is written, and there is no new invalidation.
- **Live:** live cards follow their drop through `LiveSlotsProvider` + `useFollowedDrop` (the clock, and the fresh
  `you` numbers over the row's), as Home's Your drops does. `rowState` decides outbid, leading or in.
- **Amounts:** `mine.nextFeeSantim` (Bid back), `mine.spentSantim` of `mine.maxSpendSantim`, `outcome.refundedSantim`
  (once its line is approved), and the live drop's `entryFeeSantim` (Join live). All through `useFormatEtb()`.
- **Error mapping:**
  - `NOT_AVAILABLE_YET` → Coming soon;
  - `NETWORK` → offline;
  - else G3 with Try again;
  - loading → skeleton.
- **i18n:** `myDrops` en + am from the handoff (D11). The page also loads `liveRoom`, `dropCard`, `join`, `me`,
  `dropDetail` and `claimStatus` for the reused lines.

## Screens and states
| frame | tab | state | how | screenshot |
| --- | --- | --- | --- | --- |
| V2MyDrops | active | live outbid + upcoming | mock rows (default sample) | my-drops-active |
| — | active | live leading, zero-bid | mock row edits | my-drops-leading |
| — §2.13 | active | postponed row | `postponedFromStartAt` | my-drops-moved |
| V2MyDropsFinished | finished | won, lost, cancelled | mock rows | my-drops-finished |
| — | finished | claimed, no winner, FORFEITED | mock row edits | my-drops-finished-more |
| V2MyDropsEmpty | active | empty + live drop | no registrations, a live joinable drop | my-drops-empty-live |
| V2MyDropsEmpty | active | empty, nothing live | no registrations, no live drop | my-drops-empty |
| — | either | loading, error, offline | held read, scenarios | my-drops-loading / -error / -offline |
| — | — | live mode "Coming soon" | unit (gate refusal) | — |

## Files
- `apps/miniapp/app/me/drops/page.tsx`.
- `apps/miniapp/src/features/my-drops/{my-drops-screen.tsx, my-drops.test.tsx, components/*}`.
- `packages/api/src/queries/me.ts` (pages).
- `packages/api/src/mocks/areas/me/{store,handlers,fixtures}.ts` (paging, every outcome, claimStatus, categories).
- `packages/i18n/src/messages/myDrops/{en,am}.json`.
- `apps/miniapp/src/routes.ts`, `lib/page-messages.ts` (the rows).
- `e2e/my-drops.ts`, `e2e/my-drops.spec.ts`.
- `docs/tasks/F30b/*`, `docs/tasks/F30c/spec.md`.

## Acceptance criteria → tests
| AC | test | how |
| --- | --- | --- |
| 1 | `e2e/my-drops.spec.ts` my-drops-* en + am | `checkScreen()` per state |
| 2 | `e2e/my-drops.spec.ts` "Tabs move with ←/→, Home and End" | a real browser, focus and `aria-selected`, the URL |
| 3 | `my-drops.test.tsx` | amounts from the row; no Bid back without a fee; the join price is the live drop's own; no counts or Reminder; paging keeps the tab; Coming soon in live mode |
| 4 | `checkScreen()`'s 48 px check | every target |
| 5 | `pnpm verify` | — |

## Risks
- **Money:** every amount comes from the row or the live drop, never a constant. Pending lines don't ship. Each
  amount test is proven by breaking it.
- **Live:** the clock through the shared slots and `core-ts`; fresh `you` numbers over the row's (rule 2).
- **Contract:** mock rows validate against `MyDropRow` (`additionalProperties: false`, ajv).
- **Bundle:** `/me/drops` stays under 290 kB.

## Out of scope
- The handle change (F30c).
- Request 021 (a photo per row; category art meanwhile).
- A V2 Tabs in the kit.
- Tab counts (no totals).
- "Reminder on".
- The pending money lines until approved.

## Sub-tasks
F30c (D1).
