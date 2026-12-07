---
id: F90
title: "V3 drop page and business-kit page, the MIX design (the owner, 7 Dec 2026): upcoming, signed in, on 0.13.44's data"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: A
depends_on: [] # F89 merged ceb28384; both lanes idle
frames: ["Mix · drop, upcoming (signed in)", "Mix · business kit, upcoming (signed in)"]
touches_money: true # the cost card, the balance line, the Join button's price
touches_live: true # the starts-in boxes and the bar's countdown tick on the server's clock
touches_ui: true
touches_api: true # "Coming up next" reads the drops list
touches_security: true # the share row's Facebook target (plan D6)
owns:
  - docs/tasks/F90/**
  - apps/miniapp/src/features/drop/** # the page's presentation; the join, top-up and key logic stays as it is
  - "packages/i18n/src/messages/dropDetail/**: new keys for the V3 page; V2 keys it no longer uses are removed"
  - e2e/*detail*.spec.ts # the drop page's screens
  - e2e/live-build.spec.ts # only if the page's new read needs its stub (memory: new read needs a live-build stub)
  # added at the plan (the lead's scope brief, plan Files):
  - apps/miniapp/src/lib/page-messages.ts # /drop loads only the `detail` keys it reads
  - apps/miniapp/src/features/share/share-link.ts # the Facebook target (+ its test)
  - docs/v2/money-copy.md # the board's money rows
  - e2e/api-calls.spec.ts # Detail's budgets gain the cold drops-list read
---
# F90 — V3 drop page and business-kit page (MIX), upcoming and signed in

**Read first:**
- **The board:** `docs/tasks/F90/design/V3DropDetailMix.dc.html`, the owner's section "7 · Drop & business kit detail ·
  MIX (recommended): row 5's scroll + row 6's timer, key facts and help". Its notes, and the list of boards, are in
  `docs/tasks/F90/design/notes.md`. The two boards are the same component:
  - "Mix · drop, upcoming (signed in)": `kind` product, 360 × 2860, the LG 55" TV sample;
  - "Mix · business kit, upcoming (signed in)": `kind="kit"`, 360 × 2890, the Game zone kit sample.
- **Where things are in the board's file:**

  | Block | Lines |
  |---|---|
  | Photo stage | 23–37 |
  | Name, prize worth, code | 41–49 |
  | The "when" card | 52–76 |
  | What it can cost | 79–89 |
  | The kit blocks | 92–110 |
  | About the prize | 113–136 |
  | How to win | 139–145 |
  | Fair play | 148–150 |
  | Share | 153–162 |
  | Coming up next | 165–171 |
  | Need help | 174–177 |
  | The floating bar | 181–189 |
  | Copy (`UI.en` / `UI.am`) | 204 |
  | Sample content (`CONTENT`) | 204 |
  | Logic | 193–221 |

  The `CONTENT` block is sample data. Every number and every prize word comes from the API, never from it.
- **Today's page:** `apps/miniapp/app/drop/page.tsx` → `features/drop/drop-detail.tsx`. That is the V2Detail page of F27,
  with `detail-bar.tsx`, `detail-stage.tsx`, `components/bid-prices-sheet.tsx` and `use-share.ts`.
  `detail-screen.tsx` and `detail-content.tsx` are the older A3 page. Check whether anything still routes to them.
- **Rules:** CLAUDE.md rules 2–5, 7–11. Memory: copy Amharic literally, server numbers not re-reads, API calls only when
  needed, route-gate chunking lessons.

## Why
The owner (7 Dec 2026) brought a new design for the drop page and the business-kit page, and said "lets check only the
first 2 screens" and "this 2, discuss with the backend PM". **This task builds those two boards.**

The board's live screen ("Mix · live (one screen)") and the kit's guest screen ("Mix · business kit, guest (one
screen)") are **later tasks**. Until they come, the page's other states keep today's behaviour inside the new layout:
- live, or paused;
- a guest;
- joined;
- join closed;
- low balance;
- ended, cancelled or postponed.

## Scope: the two boards, on 0.13.44's data
Top to bottom, as the board draws it.

1. **Photo stage (300 px):**
   - The product's photos come from `images[]` (720 px `imageMedium` for the first, when given). Show only `https://`
     URLs, as `detail-stage.tsx` does today. With no photo, show the category picture on the mint glow.
   - "1/N" sits at the bottom right. A row of 56 px thumbnails sits under the stage, **only when there is more than one
     photo**. Tapping a thumbnail shows that photo, and the thumbnail gets the 2 px indigo ring.
   - Floating on top: **Back** (where the user came from, as today) and **Share** (the pill with the word).
   - The **bell ("Remind me") is hidden**: there is no per-drop reminder in the contract (question Q2 to drop-backend).
   - The **indigo countdown chip** sits at the bottom left: days-hours or hours-minutes, as the board (`chipTime`: "5h
     14m", "6d 5h"; am "5ሰ 14ደ").
2. **Name block:**
   - Kits only: the "Business kit" tag.
   - The name is the h1.
   - "Prize worth" with the green ETB amount (`referencePriceSantim`). Hide it when it's null, as today.
   - The code chip copies the code, with the existing copy toast.
3. **The "when" card:**
   - "Starts in" with four boxes: days, hours, minutes, seconds. They tick each second on the server's clock (core-ts
     with the pong/lifecycle offset, rule 4).
   - Players: `registeredCount`.
   - The date line: today's E.C. date line from `packages/i18n` (date-line).
   - **The "joined in the last hour" row is hidden** until the contract has it (request item 6). Never fake the
     avatars or the count.
4. **What it can cost you:**
   - Three tiles:
     - Entry: `entryFeeSantim`.
     - Each bid: "ETB 2–40", the ladder's lowest and highest.
     - Max spend: `maxSpendSantim`, green.
   - The **balance line**, "Your ETB 85 covers the entry + 7 bids", shows only when:
     - the user is signed in and not joined;
     - the wallet balance is at least the entry.
   - **The count:** N is the number of bids the balance covers after the entry, on the drop's own fee ladder, using
     core-ts's fee function and capped at the drop's bids.
   - Any other case has no line (no new money copy).
   - "See every bid price ›" opens today's bid-prices sheet.
5. **Kits only:**
   - "In the kit", with the item count as the sum of `qty` ("8 items").
   - The rows show `qty × name` with the kit's category picture.
   - **The note and the value per row are hidden** until the contract has them (item 4).
   - The green "Total value" row is `referencePriceSantim`.
   - **"Start your business" is hidden** until the contract has it (item 5).
6. **About the prize:**
   - **The description and the 4 key-fact tiles are hidden** until the contract has them (items 1–2). The heading shows
     only when something under it does.
   - Products only:
     - **Highlights are hidden** (item 3).
     - "Specifications" is the `specs` table, keys and values as given, in the board's rows.
   - Kits show no spec table (the board's note: "kits don't need the table").
   - Then three cards:
     - Condition: today's condition labels for `NEW`, `USED` and `REFURBISHED`.
     - Warranty: `warranty`. Leave the card out when it's null.
     - Delivery: `deliveryTerms`.
7. **How to win:**
   - The three numbered steps, with the board's copy. **The numbers come from the drop:** the entry, and the ladder's
     first three fees, written "ETB 2, 3, 5…".
   - "Try a free practice round ›" goes to practice.
8. **Fair play:** the three rows, each going to /fairness.
   - Check the board's cancel line ("Everyone gets every birr back") against the contract's cancel refunds before using
     it. Any doubt is a plan conflict for the owner.
9. **Share this drop:**
   - Telegram, WhatsApp, Facebook and Copy link, on the share link `https://<config.links.shareHost>/d/<code>`, through
     `use-share.ts` where it fits.
   - The top Share pill does the same as today's share.
10. **Coming up next:**
    - Two small tiles for the next upcoming drops (not this one), with "See all ›" going to Drops.
    - Read them from the drops list query the app already keeps. **No new read when its cache is fresh.** One read on a
      cold open is fine.
    - Hide the block when there are none.
11. **Need help? We're on Telegram:**
    - The card opens `config.support.chatUrl`, with "Send us the code" and the code. Hide it when `chatUrl` is null
      (question Q3).
12. **The floating bar:**
    - Today's `detail-bar.tsx` states, drawn as the board: "Starts in" with the countdown on the left, and the one mint
      button "Join · ETB 10" with "then bids from ETB 2" under it (the cheapest fee).
    - Its other states (joined, closed, top up, a guest) keep today's words and actions in the new bar.
    - The page's bottom padding keeps the last block clear of the bar.

**Copy:**
- en and am come from the board's `UI` block. Script the Amharic out of the design file and compare codepoints. Never
  retype it.
- Amharic body text is at least 13 px, with line-height at least 1.5 (rule 8). Where the board draws 12 px for a body
  line, Amharic gets 13.

**Out:**
- the live board and the guest kit board (later tasks);
- the bell;
- the fields the contract lacks (F90b, after drop-backend's change and its sync);
- admin;
- any change to the join, top-up, keys or sheets' logic.

## Contract
The design needs fields 0.13.44 lacks:
- `description`;
- `keyFacts`;
- `highlights`;
- KitItem `note` and `valueSantim` (and maybe `imageSmall`);
- `businessIdeas`;
- `joinedLastHour`.

The PM sent them to drop-backend's PM on 7 Dec. **Request 027** (`docs/contract-requests/027-rich-prize-content.md`)
is accepted for B36 (0.13.45): no joiners' avatars (the count only), the language question is still the owner's. **F90 doesn't wait for it:** each of those blocks is hidden until it lands. F90b
syncs the contract (with the owner's OK) and fills them in.

## Acceptance criteria
1. Both boards at 360 px in en and am, signed in, upcoming:
   - **Product:** a drop with 4 photos, specs, warranty and a delivery line.
   - **Kit:** 3 items, 2 × / 2 × / 4 ×.
   - Each matches the board's layout, spacing, colours and copy, with every hidden block left out cleanly.
   - Playwright screens with `checkScreen()` green, in `report.md`.
2. **Unit tests, red first:**
   - **The balance line:** it covers N bids on the drop's ladder, has no line under the entry or when joined, and has no
     line for a guest.
   - **Hidden blocks stay hidden** without data.
   - **Photos:** thumbnails only with more than one photo, and the tap switches the photo.
   - **Kit:** the item count is the sum of qty, the total is `referencePriceSantim`, and there is no spec table.
   - **Copy and numbers:** the how-to-win numbers come from the drop.
   - **Coming up next:** it excludes this drop and hides with none.
   - **Help card:** it hides with no `chatUrl`.
3. **Today's states still work in the new layout**, with their tests green and moved where needed: join (one key per
   tap), low balance and top-up, joined, join closed, live or paused, a guest, ended.
4. **The /drop route stays under the size gate (290 KB).** Remove what the V2 page no longer uses. If it's still over,
   move below-the-fold blocks behind a lazy chunk (memory: route-gate chunking lessons). **Never raise the limit**
   without the PM.
5. `pnpm verify` is green.
   - No smoke run is needed for the page itself, which makes no new API call besides the cached drops list. The smoke
     still runs, since it touches money and live: run its detail and join steps against local drop-backend if it's
     up, else say so.

## Notes
- **Size:** L, about 4 h. A screen task, not split (the owner's speed-up).
- **Reviewers:**
  - always: spec-verifier, quality-reviewer;
  - UI: design-match;
  - money: money-reviewer (the cost card, the balance line, the button);
  - the countdown: live-clock-reviewer;
  - the drops list read: contract-keeper.
- Lane A; lane B is idle.
- Merge yourself into local main when the gate is green with no BLOCKER or MAJOR open (never push).
