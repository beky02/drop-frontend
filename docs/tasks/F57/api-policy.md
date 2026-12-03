# F57 input — when, where and how the mini-app should call the API (the PM's proposal, 3 Dec 2026)

The owner, 3 Dec 2026: "think about how and when and where we should call APIs based on current knowledge".

Built from:
- the two staging traces (2 Dec: 151 calls in 13 minutes in one live drop; 3 Dec, `api-audit.md`: 70 calls in 8½
  minutes of browsing; plus the waiting room on 3 Dec: about 40 calls in 2 minutes, one burst per return to the page);
- the code map;
- the contract's own rules.

This is a proposal for F57's plan. Lane B's plan table decides, and the reviewers check it. Three points need the
owner (§5).

## 1. Seven rules

1. **One owner per piece of data at a time.** While a screen follows a drop on the live socket, the socket owns that
   drop's live state and the user's own state in it. Otherwise REST owns it, with a lifetime. Never both refreshing the
   same thing.
2. **Read only when one of these is true:**
   - there's no data yet;
   - it's older than its lifetime;
   - the user's own write changed it (once, after the server answers);
   - the server said it changed (a socket event);
   - the contract asks for it;
   - a known wait (a result or a claim, polled until final).
3. **Coming back to the app isn't a reason by itself.** On a return, refresh only what's past its lifetime, and only
   after being away at least **30 s**: the same 30 s after which the socket closes, so a quick glance at an SMS costs
   nothing. The contract's "on focus" rules (the bell, My drops) follow the same 30 s and fire once per return.
4. **Money is always the server's number, never the app's arithmetic.** After a join, a bid or a top-up, the screen
   shows the server's own answer: the write's response (`balanceAfterSantim`), the socket's `you.balanceSantim`, or a
   re-read. It never shows a local sum. Whether the first two may stand in for a re-read is the owner's call (§5).
5. **One reader per endpoint.** The same data has one cache key: Home's and the Winners page's first page of
   `/winners`, Wallet's and Transactions' first page of the ledger, and a single `/me` (no second
   `["me","rename-window"]` reader).
6. **A socket only where it adds something.** Drops that are live or paused, scheduled drops the user is in (a start
   that moves, the start itself), and Detail of an upcoming drop while it's on screen. Never a drop in a final status
   (AWARDED, NO_WINNER, CANCELLED, old POSTPONED). One socket shared across screens, as today.
7. **Lifetimes live in the query options** (`packages/api/src/queries/*`), with a sensible shared default. A screen
   overrides one only with a comment saying why.

## 2. What the live socket already gives (so REST needn't)
From `contracts/ws-events.schema.json`:
- `snapshot`: the drop as the server holds it (status, times, phase, counts, leader, recent bids), in answer to `sub`.
- `you`: private to the user, "right after each snapshot, after each of their bids and after they are outbid".
  `balanceSantim`, `bidsUsed`, `spentSantim`, `nextFeeSantim`, `isLeader`, `entryPaidSantim`, the limits. This is
  what `GET /drops/{id}/me` and `GET /wallet` give, for a drop the user is in.
- `bid`, `phaseSoon`, `paused`, `resumed`, `closed`, `cancelled`, `postponed`, `registered`: every change to the drop.
- `lobby` / `lobbyTick`: a non-player's clock and counts.

So today's refetch of `dropMe` and `wallet` on every snapshot (`lib/live.tsx:193`) re-reads, over REST, what the server
sends a moment later as `you`. It fires because `you` hasn't arrived yet when the snapshot lands.

## 3. Each endpoint: owner, lifetime, when to read

| endpoint | owner | lifetime | read when | refreshed by |
|---|---|---|---|---|
| `GET /config` | REST | 5 min (flags only drive what's shown; writes are refused server-side whatever it says) | app start; a return after 5 min | — |
| `GET /me` | REST, **one key** | 60 s | first need; the bell's 60 s poll on the four tab routes while visible (contract); a return ≥ 30 s | own writes: preferences, nickname, consent, notifications read, limits |
| `GET /wallet` | socket `you` while in a drop's waiting room or live room; else REST | 30 s | first need outside a drop; a return ≥ 30 s past the lifetime | join; a bid only without a `you`; top-up (phase 2) |
| `GET /drops/{id}/me` | socket `you` while subscribed; else REST | 30 s | entering a drop screen when no `you` within ~1 s; after a join | join; an unknown join or bid outcome |
| `GET /drops/{id}` | REST for the static part (product, terms, times); socket for live fields | 5 min | first need | the socket disagreeing on status, end or start (today's rule, kept) |
| `GET /drops?status=live/upcoming` | REST; cards' clocks from the socket's lobby | 60 s | first need; a return ≥ 30 s past the lifetime | a card's drop starting or ending |
| `GET /me/drops?tab=` | REST | 60 s | first need; a return ≥ 30 s (contract 0.13.24: on focus), **first page only** | join; a row's drop ending |
| `GET /winners` (first page) | REST, one key for Home and Winners | 5 min (changes only when a drop ends) | first need | a drop the user followed closing |
| `GET /winners?q=` | REST | 5 min | typing stops (300 ms; today, kept) | — |
| `GET /wallet/ledger` | REST, one key for the unfiltered first page | 60 s | first need | any money write |
| `GET /me/notifications` | REST | 60 s | first need | mark read; `/me`'s unread count changing |
| `GET /drops/{id}/result` + `/drops/{id}` | REST | until final, then forever | polled while pending (3 s, then 10 s; today, kept) | — |
| `GET /drops/{id}/bids` | the socket's `bid` while live; REST otherwise | final drop: forever; else 30 s | first need; More | — |
| `GET /awards/{id}` | REST | 30 s | polled every 30 s while not final (today, kept) | claim, callback, photo consent |
| `GET /drops/by-code/{code}` | REST | forever (today, kept) | first need | — |
| `GET /public/hash/daily/{day}` | REST | forever once published (today, kept) | the section opened | — |
| `GET /handles/check` | REST | 30 s (today) | typing stops (400 ms; today, kept) | — |
| `POST /live/ticket` | — | — | opening a socket only (rule 6) | — |

## 4. Where in the code
- **Lifetimes:** each query's options in `packages/api/src/queries/*`, and a shared default in
  `packages/api/src/query-client.ts` (instead of 0).
- **"A return after 30 s":** one place, TanStack's `focusManager.setEventListener` in the app's query client, firing
  "focused" only when the page was hidden ≥ 30 s. The "always" policies (`meBellRefetch`, `myDrops*`) become ordinary
  ones under it.
- **The snapshot refresh** (`lib/live.tsx:136-145, 192-195`): wait for the `you` that follows instead of re-reading
  `dropMe` and `wallet`. Re-read only if no `you` comes within ~1 s (a non-player, a lost message). How `you`'s numbers
  reach the screens is §5's first question.
- **Detail** (`features/drop/drop-detail.tsx:148`): no socket for a final drop.
- **Me:** the rename sheet reads the shared `["me"]` (`features/me/components/handle-sheet.tsx:67`).
- **Shared first pages:** `winnersQuery` and `winnersPagesQuery`, and the ledger's two readers, use one key for the
  first page.
- **After a bid** (`features/live/use-bid.ts:314`): `dropMe` and `wallet` only if no `you` arrives; `/me` only with
  `flags.saferPlay`.

## 5. The owner's calls
1. **Show the server's numbers that are already on the phone.** The bid's and join's own answer
   (`balanceAfterSantim`) and the socket's `you`, instead of re-reading `/wallet` and `/drops/{id}/me` after each event.
   They are the server's numbers, so rule 2 of CLAUDE.md holds. But it changes the house rule "invalidate, never patch
   the cache". This is the biggest saving inside a live drop. Without it, the policy still cuts the duplicates (one
   re-read per event, not three).
2. **The return threshold:** 30 s away before anything refreshes (proposed), or another number.
3. **`/config` kept for 5 minutes,** beyond the contract's `max-age=60`. Flags then show up to 5 minutes late; the
   server refuses a write a flag turns off, whatever the app shows.

## 6. What it should buy (estimates, to be measured by F57's call budget)
- The 3 Dec browse (70 calls): about 30–35.
- A waiting room: no calls between events (today, a burst of 3–4 per return to the page).
- A live drop: from 151 in 13 minutes to about 30–40, mostly tickets after real disconnects and the bids themselves.
