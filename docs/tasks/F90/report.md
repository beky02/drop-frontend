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
| `pnpm check` on main before any change | PASS (Phase 0) | `pnpm check` |
| unit, whole mini-app (before the trims) | PASS 2470/2470 | `npx vitest run` (apps/miniapp) |
| unit, drop + share (after the trims and fixes) | PASS 237/237 (three clean runs after the lazy chunks' preload) | `npx vitest run src/features/drop src/features/share` |
| `pnpm check` (`0a51c3d2`) | PASS, 30/30 tasks (a first run failed only on the am/en placeholder check: `dropMore.covers`, `kitCount`; fixed by the same text in plural form) | `pnpm check` |
| `pnpm build` (live) | PASS | `pnpm build` |
| `pnpm size` (`951a169f`) | PASS, all under 290: `/drop` **289.49** (main 289.95), `/drop/live` 288.99 (288.98), `/drop/joined` 284.13 (283.88), `/drop/bids` 281.07 (282.13), `/drop/wait` 287.66, `/me` 287.40, `/` 288.73 | `pnpm size` |
| area e2e (mock build, `951a169f`) | PASS 126/126, no retry: detail-mix (4), detail, back, share, api-calls | `pnpm screens e2e/{detail-mix,detail,back,share,api-calls}.spec.ts` |
| final `pnpm verify` | (after the review) | `pnpm verify` |

Size path (D11): the page with only the lower blocks lazy was **293.53** kB. Then: the lower blocks' copy into `dropMore`
(lazy) and the prices and share sheets lazy → 291.65; `join` trimmed to C2's keys → 290.58; the cost card into the lazy
chunk → 289.44; the bar's countdown on the shared ticker and the memo → 289.49. No limit raised. `/drop/joined` +0.25 kB
(the share sheet's module now also sits in a lazy chunk of /drop, so Turbopack regrouped it); `/drop/bids` −1.06 kB.

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 both boards, en + am, 360 px | PASS | `e2e/detail-mix.spec.ts` 4/4 (checkScreen on the first screen and the page's end); product with 4 photos, specs, warranty, delivery; kit 2 × / 2 × / 4 ×; Screens table |
| 2 balance line | PASS | `covers.test.ts` 7/7; `detail-mix.test.tsx` "the balance line (plan D1)" 3/3 and "in Amharic" |
| 2 hidden blocks | PASS | "every item as qty × name …" (rows hold the item only, no Start your business), "a condition without words yet …" |
| 2 photos | PASS | "thumbnails with two photos or more …", "only https photos …" |
| 2 kit | PASS | "every item as qty × name, their count, the kit's worth; no specifications", "a product has no kit block" |
| 2 numbers | PASS | "on the drop's own numbers …", "the drop's entry, its fee range and the most it can cost", "the price on the button …", `countdown-words.test.ts` 6/6 |
| 2 coming up next | PASS | "the list's other scheduled drops, two at most …", "never this drop, and no block when nothing else is coming" |
| 2 help card | PASS | "the support chat's card with an https link …", "today's support row when the chat link is null / http / javascript:" |
| 3 today's states | PASS | `drop-detail.test.tsx` 65/65 (selectors moved: the lobby clock in the when card, the start chip for UPCOMING), `detail-sheet-back.test.tsx`, `share.test.tsx`, `e2e/detail.spec.ts`, `back.spec.ts`, `share.spec.ts` green |
| 4 /drop under 290 kB | PASS | `pnpm size`: 289.49 (main 289.95); no limit raised |
| 5 `pnpm verify` | pending | after the review fixes; the smoke's detail and join steps not run (local drop-backend down, Gaps) |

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
- "the bar's seconds turn with the when card's boxes …": the bar's ticker 250 → 1000 ms (green at first with a start on a
  whole second; rewritten with a start half a second off, then red).
- "Join live has no left side …": `joinLive` dropped from the no-left kinds.

## Screens
360 × 800, `e2e/screenshots/` (not committed). Each MIX state has the first screen and the page's end (both through
`checkScreen()`: axe, text sizes, touch targets, overflow, privacy) and a full-page picture.

| frame | state | am | en | matches the frame? |
|---|---|---|---|---|
| Mix · drop, upcoming (signed in) | first screen | `detail-mix-drop-am.png` | `detail-mix-drop-en.png` | yes; hidden blocks out (D-gaps below) |
| Mix · drop, upcoming (signed in) | page end | `detail-mix-drop-end-am.png` | `detail-mix-drop-end-en.png` | yes |
| Mix · drop, upcoming (signed in) | whole page | `detail-mix-drop-full-am.png` | `detail-mix-drop-full-en.png` | yes; the bar floats over the cost card (fixed, as on the board) |
| Mix · business kit, upcoming (signed in) | first screen | `detail-mix-kit-am.png` | `detail-mix-kit-en.png` | yes; kit rows without note, value, picture (F90b) |
| Mix · business kit, upcoming (signed in) | page end | `detail-mix-kit-end-am.png` | `detail-mix-kit-end-en.png` | yes |
| Mix · business kit, upcoming (signed in) | whole page | `detail-mix-kit-full-am.png` | `detail-mix-kit-full-en.png` | yes; no Start your business (F90b) |
| today's states in the MIX layout | enough, low, joined, live, live-joined, live-final, paused, ended, moved, moved-joined, loading, notfound, error, offline, prices, prices-error, free; join tick/pay/live/closed/ack/failed/free; joined sms-off/sms-on | `detail-*-am.png`, `join-*-am.png` | `detail-*-en.png`, `join-*-en.png` | layout per plan D2/D3 |

## Review findings

## Gaps
- **Smoke not run:** local drop-backend is not running (port 8000 refuses), and this task must not start it. The page
  adds one cached, token-less read (`GET /drops?tab=upcoming`); the join path is unchanged.

## Deviations
- **Plan D2, Join live:** the bar has no left side on Join live (the plan had today's balance). In Amharic "Join live ·
  ETB 10" with the next fee under it takes 3 lines beside the balance (checkScreen); the when card holds the lobby's
  clock and the join sheet shows the balance before any payment.
- **The cost card is lazy** (with the lower blocks): it sits below the first screen at 360 × 800, behind the floating bar.
  It pops in with the chunk; if the chunk fails, the join sheet still shows the entry, the fees and the most it can cost.
- **The sub line's colour** is the board's `#0B5C47` (4.56:1 on mint), set inline: no token has it.
- **The code chip** is named "Code DR-… Copy drop code" (visible text first, axe label-content-name-mismatch), not
  "Copy drop code DR-…".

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
