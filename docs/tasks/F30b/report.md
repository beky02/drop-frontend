# F30b report: My drops (G2)

## Review brief
- **G2** (`app/me/drops/page.tsx` → `features/my-drops/my-drops-screen.tsx`, `components/my-drops-tabs.tsx`):
  - Active: live cards follow their drop (the cards' slots: clock plus fresh `you`), showing the outbid line,
    "N of M bids used", "Spent ETB X of Y" and **Bid back · ETB `nextFeeSantim`**, else "Enter live drop".
  - Upcoming and moved rows go to the waiting room.
  - Finished, from `status` first: won → Claim, or Prize status once claimed; a FORFEITED win → Ended + result; lost
    and no winner → result; cancelled → transactions.
  - Empty: Find a drop, plus the open live drop at its own fee (the owner).
  - Show more pages the list; live mode shows "Coming soon" (B22 unbuilt).
- **Tabs:** built here (the only Tabs is V1): ←/→ wrap, Home, End, a roving tabindex, `?tab=` in the URL, 48 px.
- **Mocks and query** (`packages/api`): pages of 20 with a tab-bound cursor (422 otherwise); `claimStatus` from the
  claim (F26a C3); `myDropsPagesQuery`.
- **Copy:** `myDrops` en + am, built by script from money-copy.md (existing or approved lines only), the handoff's
  `myDrops`/`claimStatus`, the board's two chips, and `me.soon` / `fairness.showMore`.
- **Owner:** answers 1–3 are applied. Items 4–5 (the finished rows' money lines, a FORFEITED win's line) went to the PM
  with exact text, and those lines are out until approved (plan D3, D4).
- **Split:** the handle change is F30c (`docs/tasks/F30c/spec.md`).
- **Risk:** stale numbers on a live card (fresh `you` over the row), amounts from the wrong field, a FORFEITED win
  shown as claimable.
- **Not done:** the handle change (F30c); the pending lines; tab counts and "Reminder on" (the owner).

## Self-review
- **Server is right / money:** every amount comes from the row (`nextFeeSantim`, `spentSantim`, `maxSpendSantim`) or
  the live drop (`entryFeeSantim`), through `useFormatEtb()`. There is no Bid back without a fee, and nothing is
  written.
- **Clock:** the live cards' clock is `LiveClockText` on the shared slots (core-ts, server offset); the dates use
  `useNow(60_000)`.
- **Static export:** `useSearchParams` inside `<Suspense>`; the page is a server component.
- **Boundaries / privacy:** no phone number; `leaderHandle` only.
- **Copy:** all through `myDrops`; no pending line ships (`rg "spent ETB"` in the test).
- **Screens:** 11 states in en and am.

## Automated gate (lean, before review; at `f706634` + the tabs' token fix)
| check | result | command |
| --- | --- | --- |
| check | PASS (miniapp 1,358, api 1,562, ui 785, live 237, root 181) | `pnpm check` |
| build + size-limit | PASS: `/me/drops` 269.57 kB, the largest route 280.52 kB | `pnpm build && pnpm size` |
| area e2e | PASS 221/221 (my-drops, me, home, routes, messages) | `playwright test --project=static …` |

## Tests proven
Each `my-drops.test.tsx` test was green, then failed with the behaviour broken, then green again:
- Bid back at a constant ETB 10 → "the fee is the row's own…" fails;
- spent from the max → "a live outbid card…" fails;
- Bid back without a fee → "no Bid back when every bid is used…" fails;
- the join price constant → "the open live drop with its own entry fee…" fails;
- the live row without `joinOpen` → "no live row when no live drop is open" fails;
- won before status → "a FORFEITED win…" fails;
- claimed ignored → "claimed: Prize status…" fails;
- live mode as the empty state → "live mode before B22…" fails;
- no paging → "Show more fetches the next page…" fails.

## Screens
| frame | state | am | en | matches? |
| --- | --- | --- | --- | --- |
| V2MyDrops | active (live outbid + upcoming) | ✓ | ✓ | yes, minus the tab counts and "Reminder on" (the owner), the upcoming label (pending) and the bottom nav (D13) |
| — | leading, moved | ✓ | ✓ | not drawn; built per spec |
| V2MyDropsFinished | finished (lost, won, cancelled) | ✓ | ✓ | yes, minus the result lines (pending, D3) |
| — | finished-more (claimed, no winner), forfeited | ✓ | ✓ | not drawn (D4, D10) |
| V2MyDropsEmpty | empty with a live drop, empty | ✓ | ✓ | yes; the join pill carries its price (the owner) |
| — | loading, error, offline | ✓ | ✓ | the kit's states |
