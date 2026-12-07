# F90 report — the owner's MIX drop and business-kit pages

## What changed
- /drop is drawn as the owner's two MIX boards (drop and business kit, upcoming, signed in) on contract 0.13.44's data:
  photo stage with thumbnails, start chip, name block with the code chip, the when card's four boxes, the floating bar
  with the price on Join and "then bids from" under it; every block 0.13.44 lacks is hidden (F90b fills it after B36).
- Below the fold, in a lazy chunk: the cost card with the balance line, the kit's items and worth, About, How to win on
  the drop's own numbers, Fair play, the share row (+ Facebook), Coming up next, and the Telegram help card.
- Today's states and join logic are unchanged (the join sheet, low, joined, live join, closed, paused, ended, moved,
  sign-in); the countdowns run on core-ts and the shared ticker with the pong's offset.
- /drop stays under the gate (289.62 kB, no limit raised) by moving the lower blocks, the cost card and two sheets into
  lazy chunks with their own copy (`dropMore`).
- After the review: six board colours as `packages/ui` tokens; Share and See prices wait for their chunk; the owner's
  placeholder support link in the mock `/config`.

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
- **Risk**: the 290 kB gate (/drop **289.44** at review, 289.62 after the fixes; main 289.95), the clock (boxes and chip through core-ts with the pong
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
| final `pnpm verify` (`8d01c54e`, main 8ad462be merged) | **PASS** (exit 0): check 30/30 tasks; unit 5,517 (miniapp 2,480, api 1,794, ui 512, live 296, core-ts 187, practice 137, config 59, i18n 37, telebirr 15) + golden 431; build; size (all under 290, `/drop` **289.62**, `/` 288.84, `/drop/live` 289.10); e2e live 106 passed, static 1,093 passed + 1 flaky (`live-joined-toast-am`, Gaps), dev 2 passed | `pnpm verify` |

Size path (D11): the page with only the lower blocks lazy was **293.53** kB. Then: the lower blocks' copy into `dropMore`
(lazy) and the prices and share sheets lazy → 291.65; `join` trimmed to C2's keys → 290.58; the cost card into the lazy
chunk → 289.44; the bar's countdown on the shared ticker and the memo → 289.49. No limit raised. `/drop/joined` +0.25 kB
(the share sheet's module now also sits in a lazy chunk of /drop, so Turbopack regrouped it); `/drop/bids` −1.06 kB.

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 both boards, en + am, 360 px | PASS | `e2e/detail-mix.spec.ts` 6/6 (drop, kit, guest × en, am; photo 3 on the drop) (checkScreen on the first screen and the page's end); product with 4 photos, specs, warranty, delivery; kit 2 × / 2 × / 4 ×; Screens table |
| 2 balance line | PASS | `covers.test.ts` 7/7; `detail-mix.test.tsx` "the balance line (plan D1)" 3/3 and "in Amharic" |
| 2 hidden blocks | PASS | "every item as qty × name …" (rows hold the item only, no Start your business), "a condition without words yet …" |
| 2 photos | PASS | "thumbnails with two photos or more …", "only https photos …" |
| 2 kit | PASS | "every item as qty × name, their count, the kit's worth; no specifications", "a product has no kit block" |
| 2 numbers | PASS | "on the drop's own numbers …", "the drop's entry, its fee range and the most it can cost", "the price on the button …", `countdown-words.test.ts` 6/6 |
| 2 coming up next | PASS | "the list's other scheduled drops, two at most …", "never this drop, and no block when nothing else is coming" |
| 2 help card | PASS | "the support chat's card with an https link …", "today's support row when the chat link is null / http / javascript:" |
| 3 today's states | PASS | `drop-detail.test.tsx` 65/65 (selectors moved: the lobby clock in the when card, the start chip for UPCOMING), `detail-sheet-back.test.tsx`, `share.test.tsx`, `e2e/detail.spec.ts`, `back.spec.ts`, `share.spec.ts` green |
| 4 /drop under 290 kB | PASS | `pnpm size`: 289.62 after the review fixes (289.49 at review; main 289.95); no limit raised. The owner, 7 Dec mid-task: "do not worry about the under 290 KB for now"; the gate is 300 KB per route since main d190bce5 (the PM), so the spec's 290 is superseded |
| 5 `pnpm verify` | PASS | the final run at `8d01c54e` (Automated gate); the smoke's detail and join steps not run (local drop-backend down, Gaps) |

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
- After the review:
  - "the bar's seconds turn with the when card's boxes …" (now with a 90 s pong offset and exact text on the chip, the
    boxes and the bar): the values checked by hand (2:05:30.5 − 90 s − 2.2 s = 2:03:58.3, rounded up to 2:03:59).
  - `detail-sheets-lazy.test.tsx` "ready once the chunk is in": `ready = true` → `false` (red); "never ready when the
    chunk doesn't come": `ready` starting true (red).
  - "only https photos: a drop whose small photo is http shows none": the Coming up next filter → `photo ?` (red).
  - "today's support row when the chat link is https://chat.drop.test/help": the Telegram host check removed (red).
  - "a free entry: joining is free, no Pay step": `isFreeEntry(…)` → `false` (red).
  - "no About heading when nothing under it shows …": the early return removed (red).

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
| Mix · drop, signed out (review D2) | first screen, page end, whole page | `detail-mix-guest{,-end,-full}-am.png` | `detail-mix-guest{,-end,-full}-en.png` | yes; Log in or sign up on the bar, no balance line |
| Mix · drop, upcoming (signed in) | photo 3 tapped (review D3) | `detail-mix-drop-photo3-am.png` | `detail-mix-drop-photo3-en.png` | yes; the third thumbnail ringed, "3/4" |
| today's states in the MIX layout | enough, low, joined, live, live-joined, live-final, paused, ended, moved, moved-joined, loading, notfound, error, offline, prices, prices-error, free; join tick/pay/live/closed/ack/failed/free; joined sms-off/sms-on | `detail-*-am.png`, `join-*-am.png` | `detail-*-en.png`, `join-*-en.png` | layout per plan D2/D3 |

## Review findings
Seven reviewers: spec-verifier (FAIL: S1), quality-reviewer (FAIL: Q1), design-match (FAIL: D1, D2), money-reviewer,
live-clock-reviewer, security-reviewer, contract-keeper (PASS). Every MAJOR fixed; fixes not re-reviewed (house rule).

| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| S1 | spec-verifier | MAJOR | The owner's placeholder support link (main 8ad462be, request 027) missing from the mock `/config`: no help card in mock mode | fixed in f3794ebb (`https://t.me/drop_support_placeholder`; help.test's default page now expects Chat with us) |
| Q1 | quality-reviewer | MAJOR | A failed lazy chunk leaves the stage's Share (first load) opening nothing, for the rest of the visit | fixed in 79c6c2a3: Share and See prices show only once the sheets' chunk is in (`useSheetsReady`), one retry of the load; `detail-sheets-lazy.test.tsx` |
| D1 | design-match (quality, sec notes) | MAJOR | Raw hex in components (#0B5C47, the help card's #EEF7FD / #3D5566, the brands' #2AABEE / #25D366 / #1877F2) | fixed in 0df03a16 + ae942cac: six tokens in `packages/ui` (tokens.css, `@theme inline`, tokens and contrast tests: text pairs at AA) |
| D2 | design-match | MAJOR | No screen of the signed-out bar in the new layout | fixed in f3794ebb: `detail-mix-guest` (first screen, end, whole page) with checkScreen |
| D3 | design-match | MINOR | No screen of a tapped thumbnail | fixed in f3794ebb: `detail-mix-drop-photo3` |
| D4 | design-match | MINOR | Cost tiles' amounts not level when an Amharic label wraps | fixed in 79c6c2a3 (column, amount at the foot) |
| D5 | design-match | MINOR | Coming up next writes Gregorian date/time where the board has a relative day and time on one line | follow-up |
| D6 | design-match | MINOR | Today's live/paused/ended when card: no "Live clock" label; the ClockPanel draws a card in the card | follow-up |
| D7 | design-match | MINOR | am players word: the board's "ተጫዋቾች" vs today's "ተሳታፊ" | follow-up: the native review picks one |
| S2 | spec-verifier | MINOR | "About the prize" heading with nothing under it (kit, used, no warranty, no delivery) | fixed in 0df03a16 (+ test f3794ebb) |
| S3 | spec-verifier | MINOR | How to win lists the first three *different* fees, not the first three | kept: the board writes "ETB 2, 3, 5" under "a little more each time", which repeats would contradict; recorded under Deviations; a flat or short ladder's wording is M2 |
| S4 | spec-verifier | MINOR | Plan decisions that narrow the spec not under Deviations | fixed in this report (Deviations) |
| S5, Q9 | spec-verifier, quality-reviewer | MINOR | `dropDetail.status` (and the already-unused `live`, `upcoming`) without a reader | fixed in f3794ebb (removed in en and am) |
| S6 | spec-verifier | MINOR | README "planning"; `dropMore.noteFree` marked as the board's; am `codeCopied` not on the board | fixed: README in 39b27d0c, money-copy in d2ea6825; `codeCopied` am stays in the follow-ups for the native review |
| Q2 | quality-reviewer | MINOR | The stage and the when card re-render 4×/s on `useNow()`; StartBoxes' memo never skips | follow-up (perf; integration first) |
| Q3 | quality-reviewer | MINOR | The shown photo isn't reset when a re-read brings fewer photos ("3/2") | fixed in f3794ebb |
| Q4 | quality-reviewer | MINOR | The code chip's copy fails silently; the share row's says so | follow-up (one copy helper for the page) |
| Q5 | quality-reviewer | MINOR | Absence checks inside the lazy part pass if the chunk never mounts | partly: the new tests assert a lower block first; splitting the older ones is a follow-up |
| Q6 | quality-reviewer | MINOR | The bar's clock matched by a regex on a fixed clock | fixed in f3794ebb (exact "5:14:30") |
| Q7 | quality-reviewer | MINOR | The chunk preload copied into four test files | follow-up (`preloadDetailChunks()` in `src/test`) |
| Q8 | quality-reviewer | MINOR | `features/drop` imports `features/home/lazy-part` | follow-up (move LazyPart to `src/components`) |
| Q10 | quality-reviewer | MINOR | `entryFeeSantim === 0` beside `isFreeEntry`; the bar's upcoming SCHEDULED-only | fixed in 0df03a16 |
| M1 | money-reviewer | MINOR | The share row's message says "ETB 0" on a free drop | rejected: the share row (and the stage's Share) shows only for a paid scheduled drop (`shareLinkFor`), so a free drop never sends it; the sheet's same line is unchanged from main |
| M2 | money-reviewer | MINOR | "a little more each time: {fees}…" is untrue on a flat ladder, "…" on a short one | follow-up: the owner's wording for a flat or short ladder (money copy) |
| M3 | money-reviewer | MINOR | money-copy rows for the removed/moved keys still "existing"; `kitTotal` missing | fixed in d2ea6825 |
| M4 | money-reviewer | MINOR | covers.test's header sums wrong (138/148 → 128/138) | fixed in f3794ebb |
| M5 | money-reviewer | MINOR | No test of How to win's free step | fixed in f3794ebb |
| C1 | contract-keeper | MINOR | Any https `chatUrl` gets a Telegram card; the contract only says a URL | fixed in 0df03a16: the card only for `t.me` / `telegram.me`, otherwise today's support row (tested) |
| C2, C3, C4 | contract-keeper | MINOR | Fixtures: product ids not UUIDs, a one-item KIT, a stale `maxSpendSantim` | fixed in f3794ebb |
| SEC1 | security-reviewer | MINOR | No test of Coming up next's https filter (the server doesn't check `imageSmall`) | fixed in f3794ebb |
| L1 | live-clock-reviewer | MINOR | The one-ticker test ran with offset 0: the chip and bar's use of the pong's offset untested | fixed in f3794ebb (90 s offset, exact text on all three) |
| L2 | live-clock-reviewer | MINOR | Coming up next's date lines on the phone's clock, the when card's on the server's | follow-up |
| L3 | live-clock-reviewer | MINOR | Before the pong, and for guests, the countdowns use the phone's clock (on main already) | follow-up: the PM's call (placeholder vs the phone's clock, recorded in CountdownBoxes' doc) |
| L4 | live-clock-reviewer | MINOR | drop-detail's comment on the clocks out of date | fixed in 79c6c2a3 |

Notes: the bar's "Starts in" replaces the amber balance on an upcoming low bar (plan D2, live-clock's note); every
style prop renders after hydration, none in the exported HTML (security's check: 0 `style=` in out/).

## Gaps
- **Flaky `live-joined-toast` (am, en):** failed once each in a final verify at load average 16, passed on retry, and
  passed 10/10 alone (`--repeat-each=5`). The test records URLs from just after the join sheet opens; under load the
  sheet's own `?sheet=join` navigation event can land after the listener is attached (F90 doesn't touch the join
  sheet's history). A weak test, not triaged further.
- **Earlier final-verify runs:** one stopped on `packages/live` client-lifetime's 1013 backoff test (a 5 s timeout at
  load 16; 3/3 alone in ~2 s; no live code changed), one on Prettier (fixed), one on two e2e specs the area run hadn't
  covered (connection scenario 10, Back via Help: fixed in the last commit).
- **Smoke not run:** local drop-backend is not running (port 8000 refuses), and this task must not start it. The page
  adds one cached, token-less read (`GET /drops?tab=upcoming`); the join path is unchanged.

## Deviations
- **Plan D2, Join live:** the bar has no left side on Join live (the plan had today's balance). In Amharic "Join live ·
  ETB 10" with the next fee under it takes 3 lines beside the balance (checkScreen); the when card holds the lobby's
  clock and the join sheet shows the balance before any payment.
- **Plan D2, upcoming low:** the left side shows "Starts in" (the board's), not the amber balance; the join sheet shows the
  balance and the top-up.
- **The cost card is lazy** (with the lower blocks): it sits below the first screen at 360 × 800, behind the floating bar.
  It pops in with the chunk; if the chunk fails, the join sheet still shows the entry, the fees and the most it can cost.
- **Share and See prices wait for their chunk** (review Q1): they show once the sheets' chunk is in, a moment after the
  first screen; never a button that opens nothing.
- **The board's colours as tokens:** six new tokens in `packages/ui` (`mint-ink`, `telegram`, `telegram-soft`,
  `telegram-ink`, `whatsapp`, `facebook`); the brand circles behind a white glyph are under 3:1 (Telegram 2.57,
  WhatsApp 1.98) as the brands draw them: the glyph is decorative, the name is written under each.
- **The code chip** is named "Code DR-… Copy drop code" (visible text first, axe label-content-name-mismatch), not
  "Copy drop code DR-…".
- **Plan D1:** no balance line when the balance covers the entry but no bid (N = 0): "covers the entry + 0 bids" is not
  a line the board draws. The owner may want one (asks).
- **Plan D4:** USED and REFURBISHED condition cards hidden until the owner gives their words.
- **Plan D5:** without a Telegram `chatUrl`, today's support row (Problem with this drop?) stays in place of the help card.
- **Plan D8:** no category picture on the glow when a drop has no photo (the stage keeps today's empty stage).
- **Plan D10 / review S3:** How to win lists the ladder's first three *different* fees ("ETB 2, 3, 5" on the board),
  so a repeated fee isn't listed twice under "a little more each time".
- **Help card for Telegram only** (review C1): an https `chatUrl` on another host gets today's support row.

## Contract requests
- [027, rich prize content](../../contract-requests/027-rich-prize-content.md): accepted by drop-backend (B36, 0.13.45).
  F90b fills in what F90 hides. The owner's ask of 7 Dec (each kit's own Start your business list, set when the kit is
  created) was sent to drop-backend's PM in this session.

## Follow-ups
- F90b after B36 and the 0.13.45 sync: the hidden blocks.
- Copy for USED and REFURBISHED (the owner).
- `dropDetail.codeCopied` am ("ኮዱ ተቀድቷል") derived from `detail.copied`, for the native review.
- The code chip's copy fails silently (missing clipboard API or a refusal) where the share row's says so: one copy helper
  for the page (review Q4).
- Coming up next's date line as the board writes it (relative day and time, one line) and on the server's clock (D5, L2).
- Today's live/paused/ended when card: the "Live clock" label and a flat ClockPanel inside the card (D6).
- The am players word, "ተጫዋቾች" (board) or "ተሳታፊ" (today), for the native review (D7).
- The owner's wording for How to win on a flat or short ladder (M2).
- The countdowns before the first pong and for guests: placeholder or the phone's clock, the PM's call (L3, on main too).
- The stage and the when card on `useNowSelect` so only the clocks re-render on the 250 ms tick (Q2).
- Tests: `preloadDetailChunks()` in `src/test` (Q7); a lower block asserted before each absence check (Q5); LazyPart to
  `src/components` (Q8).
- The placeholder support link (`https://t.me/drop_support_placeholder`) to swap before real users (BACKLOG, main).
