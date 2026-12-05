# DROP V3 · Handover: the new home and sign in / sign up

This folder covers **only two changes**: the **home** (guest home with the hero slides, and the signed-in home with the drop cards shown on it) and **sign in / sign up**. It doesn't pick a programming language or framework.

**Every other page stays exactly as in V2** (`drop-handoff/`): All drops, drop detail, join, live room, result, claim, winners, wallet, Me, limits, help. Same for all rules and money. When the two disagree on the home or sign-in, **this folder wins**.

- **Design (source of truth):** https://claude.ai/artifact/HrUPZnUf5jjBGAEtbKzqjW → pages **"Final · Amharic (home & sign in)"** and **"Final · English (home & sign in)"**. Links between these screens stay on the page; links to other screens open the existing V2 boards.
- **Version:** V3 Final (5 Dec 2026). The V1, V2 and V3 pages on the canvas are history and are unchanged.

## Files

| File | For | What's inside |
|---|---|---|
| `README.md` | Everyone | What changed, the screen map, ground rules |
| `FRONTEND.md` | Frontend | Guest home and signed-in home top to bottom, the hero slides behaviour (timing, dots, swipe, pause, reduced motion), the home drop cards and their states, the sign-in sheet, launch mode, accessibility, analytics, done-checklist |
| `BACKEND.md` | Backend | Data model changes (kits, hero slides, polls, reminders), what the home needs, the Next up rules, launch mode, sign-in / sign-up (telebirr, phone code, Telegram), real-time updates, caching, admin, done-checklist |
| `API.md` | Both | The shared contract: endpoints, JSON shapes and real-time events. Build both sides against this file |
| `strings/en.json`, `strings/am.json` | Frontend | All copy for the home and sign-in, same keys in both languages, taken from the design |

**If you use Claude Code:** give the frontend session `README.md` + `FRONTEND.md` + `API.md` + `strings/`, and the backend session `README.md` + `BACKEND.md` + `API.md`. Add the V2 handoff to both for everything else.

## What's new in V3 (compared with V2)

1. **Guest home** (`/`, not signed in): a hero that **slides on its own**: 5 slides, 6 s each, looping, with dots under it. Under the slides, one fixed **Sign up free** button. Then Live & coming up, Business kits, Recent winners, Vote, a final sign-up card and the footer.
2. **Signed-in home** (`/`, signed in): greeting, one **Next up** card (the most useful next step), Get started (first visit), Your drops, Starting soon, Business kits, Vote, Recent winners.
3. **Drop cards on the home:** **short card** (first drop in a list), **row card** (the rest), **big card** (business kits, scrolling sideways), and a **live** version with the live clock.
4. **Business kits on the home:** a kit is a drop whose prize is a whole kit to start a small business (e.g. Game zone kit: 2 TVs, 2 PS5, 4 controllers). **Same rules as any drop:** ETB 10 entry, max ETB 168. Tapping a kit opens the normal V2 drop detail.
5. **Sign in / sign up:** one sheet replaces the V2 login pages. It opens over the page you're on, says why you're signing in, and brings you back to what you were doing. telebirr one tap inside telebirr; outside telebirr, Telegram one tap or phone + 6-digit code. New players pick a nickname and tick 18+.
6. **Guests can browse the home** and open public pages (drop detail, winners, results). Joining, bidding, reminders and voting need sign-in.
7. **Launch mode:** while numbers are small, player counts are hidden and winner content is replaced (see FRONTEND §7, BACKEND §6).

## Screen map (Final page)

| # | Screen | Route | Final board |
|---|---|---|---|
| 1 | Guest home (hero slides) | `/` (no session) | Guest home (hero slides) |
| 1 | Sign-in sheet: start (web) | `?sheet=signin&step=start&reason=…&next=…` over any page | Sign in · start |
| 1 | Sign-in sheet: Telegram | `…&step=telegram` | Sign in · Telegram |
| 1 | Sign-in sheet: enter code / wrong code | `…&step=code` / `codeError` | Sign in · enter code · wrong code |
| 1 | Sign-in sheet: new player (nickname & 18+) | `…&step=nickname` | New player · nickname & 18+ |
| 1 | Sign-in sheet: inside telebirr | `…&step=start` (in telebirr) | Sign in · inside telebirr |
| 2 | Home, returning (Next up: outbid) | `/` (session) | Home (Next up: outbid) |
| 2 | Home, first visit (Next up: starter drop) | `/` (session, new player) | Home · first visit |

The sign-in sheet replaces the V2 routes `/welcome`, `/login/phone`, `/login/code` and `/signup/profile`. Every other route stays as in V2.

## Ground rules (unchanged, for quick reference)

- Entry **ETB 10**, non-refundable (unless the drop is cancelled). Bids **2, 3, 5, 8, 10, 15, 20, 25, 30, 40**. Max **10 bids**, max **ETB 168** per player per drop. Starter drop: ETB 5 entry, ETB 1 bids, max ETB 10.
- Each bid resets the clock to 5:00 / 3:00 / 1:00 / 0:30 by phase. Last bid at 0:00 wins. **The server owns the clock.**
- No watching a live drop without paying. No free bids.
- **One strong mint button per screen.** On the guest home that's Sign up free, so guest Join buttons are soft mint (outline).
- Red only for LIVE and the final phase. Yellow only for winners. **Amharic first**, and Amharic copy is gender-neutral.

## Open decisions for V3

| # | Decision | Suggested default |
|---|---|---|
| V3-1 | Launch mode: below how many players do we hide counts? | Hide when fewer than **50** players have joined that drop |
| V3-2 | Next up order for the cases the design doesn't show yet (leading, claim, waiting room, plain join) | Order in BACKEND §5 |
| V3-3 | Which winners can appear in the hero, and for how long | Settled in the last **7 days**, winner agreed to be shown, prize value ≥ ETB 5,000 |
| V3-4 | What the hero shows when nothing is live | Drop the two live slides; keep winner, poster and kit (BACKEND §4) |
| V3-5 | Can a kit be won by one person only, delivered as one package? | Yes, one winner gets the whole kit, delivered together |
| V3-6 | One account per phone number, whatever the sign-in method (telebirr, Telegram, SMS code)? | Yes. Telegram sign-in shares the phone number (the design says so), so all three methods land on the same account |
