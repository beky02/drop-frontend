# F90 report — the owner's MIX drop and business-kit pages

## Review brief
- **First screen** (`features/drop/detail-stage.tsx`, `detail-facts.tsx`, `detail-bar.tsx`, `detail-icons.tsx`,
  `drop-detail.tsx`): the 300 px photo stage (https photos only, thumbnails from 2, n/N), the start chip, the name block
  (kit tag, worth, the code chip that copies), the when card (four boxes on the server's clock, or today's lobby clock),
  and the floating bar (Starts in / balance left, the mint Join with "then bids from {fee}" under it). The join, low,
  joined, closed, paused, ended and sign-in logic in `drop-detail.tsx` and `cta.ts` is unchanged.
- **Below the fold, lazy** (`detail-more.tsx`, `detail-more-lazy.tsx`, `detail-cost.tsx`): the cost card with the
  balance line (plan D1, `covers.ts` on core-ts readiness), the kit's items and worth, About (specs, condition NEW only,
  warranty, delivery), How to win on the drop's numbers, Fair play, the share row (+ Facebook, `share-link.ts`), Coming up
  next (the cached upcoming list), help (Telegram card for an https chat link, else today's support row).
- **Sheets, lazy** (`detail-sheets.tsx`, `detail-sheets-lazy.tsx`): C1b and the share sheet; the join sheet stays in the
  first load.
- **Copy**: `dropDetail` (first screen) and a new `dropMore` namespace carried by the lazy chunk; Amharic copied from the
  board by script; money lines in `docs/v2/money-copy.md` §14 as the owner's board.
- **Risk**: the 290 kB gate (/drop **289.44**, main 289.95), the clock (boxes and chip through core-ts with the pong
  offset), money copy (all from the board), the new `GET /drops` on a cold Detail (Home's cache, no shared-moment read).
- **Not done (F90b, request 027 / B36):** description, key facts, highlights, kit row note/value/picture, Start your
  business, joined in the last hour. USED/REFURBISHED labels wait for the owner's words. The bell stays hidden.

## Automated gate
| check | result | command |
|---|---|---|
| unit, whole mini-app (before the trims) | PASS 2470/2470 | `npx vitest run` (apps/miniapp) |
| unit, drop + share (after the trims) | PASS 234/234, three runs | `npx vitest run src/features/drop src/features/share` |
| `pnpm build` (live) | PASS | `pnpm build` |
| `pnpm size` | PASS, all under 290: `/drop` **289.44** (main 289.95), `/drop/live` 288.99 (288.98), `/drop/joined` 284.13 (283.88), `/drop/bids` 281.07 (282.13), `/` 288.73 | `pnpm size` |

Size path (D11): the page with only the lower blocks lazy was **293.53** kB. Then: the lower blocks' copy into `dropMore`
(lazy) and the prices and share sheets lazy → 291.65; `join` trimmed to C2's keys → 290.58; the cost card into the lazy
chunk → 289.44. No limit raised.

## Acceptance criteria
| AC | status | evidence |
|---|---|---|

## Tests proven
Each broken once, seen red, restored:
- `covers.test.ts` (all): red against a stub returning 0 before `bidsCovered` was written.
- `countdown-words.test.ts` (all): red against a stub before `chipWords`/`barWords`/`split`.
- `share-link.test.ts` Facebook target: red before the `facebook` href existed.
- "none under the entry, none when the entry alone fits, none once joined, none for a guest": `covered >= 1` → `>= 0`;
  and the `bar.kind === "join"` condition dropped.
- "only https photos …": the https filter replaced by `Boolean(url)`.
- "thumbnails with two photos or more; a tap shows that one …": the thumbnail's `setShown(i)` → `setShown(0)`.
- "every item as qty × name, their count …": the count as `items.length`.
- "on the drop's own numbers …": the distinct fees (`new Set`) removed.
- "the list's other scheduled drops, two at most …": `slice(0, 2)` → `slice(0, 3)`; "never this drop …": the id filter
  removed (both red).
- "today's support row when the chat link is http / javascript:": `chatHref()` bypassed.
- "a condition without words yet …": the NEW-only condition removed.
- "the price on the button, the next fee under it …": the least fee → the most.
- "the stage's chip counts to the start in hours and minutes": the chip's words → the bar's.
- "the code chip is named by what it shows …": the sr-only "Copy drop code" removed; the toast removed (both red).

## Screens

## Review findings

## Gaps
- **Smoke not run:** local drop-backend is not running (port 8000 refuses), and this task must not start it. The page
  adds one cached, token-less read (`GET /drops?tab=upcoming`); the join path is unchanged.

## Deviations

## Contract requests
- [027, rich prize content](../../contract-requests/027-rich-prize-content.md): accepted by drop-backend (B36, 0.13.45).
  F90b fills in what F90 hides. The owner's ask of 7 Dec (each kit's own Start your business list, set when the kit is
  created) was sent to drop-backend's PM in this session.

## Follow-ups
- F90b after B36 and the 0.13.45 sync: the hidden blocks.
- Copy for USED and REFURBISHED (the owner).
- `dropDetail.codeCopied` am ("ኮዱ ተቀድቷል") derived from `detail.copied`, for the native review.
- The code chip's copy says nothing where the clipboard API is missing (old WebView); the share row's copy has the same
  shape.
