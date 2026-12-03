# F57 input — every API call, page by page (the PM's audit, 3 Dec 2026)

The owner, 3 Dec 2026: "you have to check all the api request from the first flow to every page and functionalities".

**How it was measured**
- **Staging** (drop-frontend-gamma.vercel.app + drop-backend on Render), main as deployed on 3 Dec, in the browser
  pane at phone width.
- A recorder in the page logged each API call (`PerformanceObserver`, resource entries to `onrender.com`), each page
  change and each `visibilitychange`.
- The journey: cold start signed out → sign-in (the owner typed the number and code) → each tab → filters → search →
  a result → its bid log → Fairness → Me and its pages → My drops → claim → Detail of an ended drop → Help, How it
  works, story, Practice → Home idle → back to the app.
- A code map of every route (an Explore agent) gives each call's source and trigger. Its file:line references are in
  the tables below.
- **Not traced live:** joining, the waiting room and the live room (no drop was scheduled). The 2 Dec trace in F57's
  spec covers the live room (151 calls in 13 minutes for one live drop). The code map covers all three.

**Result:** **70 API calls** in about 8½ minutes of browsing about 20 pages.
- About **30** read data that another page had read less than a minute or two before.
- **4–6** look unneeded on that page.
- **4** are plain duplicates (the same call twice in a second).

## Every step

| step | calls | verdict |
|---|---|---|
| Cold start, signed out (Home) | `/config`, `/winners` **×3**, `/drops?status=live`, `/drops?status=upcoming` | 2 duplicate `/winners` |
| Back to the app 35 s later | live, upcoming, `/winners` | re-read: under a minute old |
| Login (A2) → code (A3) | `POST /auth/otp/request`, `/config`, `POST /auth/otp/verify` | `/config` on A3 re-read (13 s old) |
| Signed in, lands on Me | `/me` **×2**, `/wallet`, `/me/drops?tab=active`, live, upcoming | duplicate `/me`; Me reading both drop lists: check |
| → Home (50 s later) | upcoming, live, `/me/drops?tab=active`, `/me`, `/winners` | re-read: under a minute old |
| → Drops, filter chips | none | good: cache shared with Home, filters client-side |
| → Winners | `/winners` | re-read: Home read it 36 s before (another key) |
| Search "Galaxy" (6 letters) | `/winners?q=` once | good: debounced |
| Clear the search | `/winners` | re-read (21 s old) |
| → a result | `/drops/by-code/:code`, `/drops/:id/result`, `/drops/:id` | needed |
| Back to the app | `/config` | fine (60 s lifetime, the contract's max-age) |
| → bid log | `/drops/:id/bids?limit=50`, `/drops/:id/me` | needed |
| → Fairness | none | good |
| → Me | upcoming, live, `/me/drops?tab=active`, `/wallet`, `/me` **×2** | duplicate `/me`; the drop lists: check |
| → Wallet | `/wallet`, `/me`, `/wallet/ledger` | `/wallet` and `/me` re-read (5 s old) |
| → Transactions | `/config`, `/wallet/ledger`, `/wallet` | ledger and wallet re-read (6 s old) |
| → Notifications | `/me`, `/me/notifications` | `/me` re-read (11 s old) |
| → My drops (Active) | `/me/drops?tab=active` | re-read (20 s old) |
| → My drops (Finished) | `/me/drops?tab=finished` | needed |
| → Claim status | `/drops/by-code/:code`, `/awards/:id`, `/drops/:id` | needed |
| → Claim "We'll call you" | `/awards/:id` | re-read (22 s old) |
| → Detail of a **finished** drop | `/wallet`, `/me`, `/drops/:id`, **`POST /live/ticket`** | a live socket for a drop that's over; wallet and me re-read |
| → Help | `/config` | fine |
| → How it works, story, Practice, practice drop | none | good: client-only |
| → Home | `/winners`, live, `/wallet`, upcoming, `/me/drops?tab=active`, `/me` | most re-read (42 s–2 min old) |
| Home, 110 s idle | none | the bell's 60 s poll pauses while the page is hidden (expected) |
| Back to the app (2 min later) | `/config`, `/winners`, `/wallet`, live, `/me`, upcoming, `/me/drops?tab=active` | 7 calls for one return |

## Findings, biggest first

1. **No read has a lifetime, so every mount and every return re-reads.**
   - The shared defaults leave `staleTime` at 0 (`packages/api/src/query-client.ts:15`). Only config (60 s), the drop
     lists (30 s) and a few one-offs have one.
   - So each page re-reads what the page before it read seconds ago:
     - `/wallet` on Me, Wallet and Transactions within 11 s;
     - `/me` on nearly every page;
     - `/awards/:id` on two claim pages 22 s apart.
   - One return to the app costs 7 calls.
   - Fix: F57 scope 2, lifetimes in each read's options, from the policy table.
2. **`/me` twice on Me.** `features/me/components/handle-sheet.tsx:67` keeps a second `/me` reader (key
   `["me","rename-window"]`) mounted while the rename sheet is closed. It also refetches on every `["me"]`
   invalidation (prefix match). Fix: mount it only while the sheet is open, or read the shared `["me"]`.
3. **`/winners` three times on a signed-out cold start** (09:06:31–33). Likely the session settling and the tree
   remounting (`lib/session-gate.tsx:142`), with `/winners` at `staleTime` 0 (`features/home/home-data.ts:45`). To
   confirm in F57's plan.
4. **Detail of a finished drop opens a live socket.** It asks for `POST /live/ticket` for an AWARDED drop
   (`features/drop/drop-detail.tsx:148`: lifecycle-only unless LIVE or PAUSED, but still a socket). A final drop has
   nothing to follow. Fix: don't follow a drop in a final status. This is a live-store change (live-clock reviewer).
5. **Me and Wallet read both drop lists** (`me-screen.tsx:256-259`, `wallet-screen.tsx:55-56`). The smart button needs
   live drops ("Back to the live drop"). Check what the upcoming list and Wallet's reads are for, and drop what no
   longer shows.
6. **Same endpoint, two keys:** Home's `/winners` (`winnersQuery`) and the Winners page (`winnersPagesQuery`, an infinite
   query) read the same first page twice. Wallet's and Transactions' ledgers do the same. Fix: one key for the first
   page, or a lifetime on both.
7. **The live snapshot refreshes `/wallet` on Home and Drops**, where only the cards follow drops
   (`lib/live.tsx:193-194`; `you` is null when the snapshot arrives, so it fires for everyone). Fix: refresh `dropMe`
   and `wallet` only for a drop the user is in, and once per event (F57 scope 3).
8. **Infinite lists re-read every loaded page on a return** (bid log, winners, notifications, My drops: TanStack's
   infinite refetch). With lifetimes this only happens past the lifetime. My drops' "always" on focus is the
   contract's rule (0.13.24); keep it, at the first page only if possible.
9. **You're in reads `dropMe` and `wallet` with `refetchOnMount: "always"`** (`join/joined-screen.tsx:131-132`). That's
   right once, just after the join (the server's answer); not again on Back.

## Keep (they're right)
- The Drops tab and its filters reuse Home's data: no calls.
- Search waits for typing to stop: 1 call for 6 letters. A phone-like search is never sent.
- Fairness, How it works, the story and Practice: no calls (Practice is client-only, rule 6). Fairness's daily hash
  loads only when its section is opened.
- `/config`'s 60 s matches the contract's `max-age=60`.
- No socket or ticket for signed-out users.
- Result and claim polling stop when the result or claim is final.

## Raw trace (EAT, 3 Dec 2026; ids and codes masked)
```
09:06:31 /v1/config · /v1/winners · /v1/drops?status=live · /v1/drops?status=upcoming
09:06:32 /v1/winners
09:06:33 /v1/winners                                   (Home, signed out)
09:07:12 visible → live · upcoming · winners
09:07:43 POST /v1/auth/otp/request 202 · 09:07:44 /v1/config (A3)
09:08:01 POST /v1/auth/otp/verify · /me · /me · /wallet · /me/drops?tab=active · live · upcoming (Me)
09:08:51 Home: upcoming · live · /me/drops?tab=active · /me · /winners
09:09:05 Drops: none · filters: none
09:09:27 Winners: /winners · 09:09:38 /winners?q= · 09:09:48 /winners (cleared)
09:10:02 Result: by-code · result · drop · 09:10:10 visible → /config
09:10:15 Bid log: bids?limit=50 · drops/:id/me · 09:10:42 Fairness: none
09:11:05 Me: upcoming · live · /me/drops?tab=active · /wallet · /me · /me
09:11:10 Wallet: /wallet · /me · /wallet/ledger
09:11:16 Transactions: /config · /wallet/ledger · /wallet
09:11:21 Notifications: /me · /me/notifications
09:11:25 My drops active: /me/drops?tab=active · 09:11:30 finished: /me/drops?tab=finished
09:11:35 Claim status: by-code · /awards/:id · drop · 09:11:57 called: /awards/:id
09:12:13 Detail (AWARDED drop): /wallet · /me · drop · POST /live/ticket
09:12:18 Help: /config · How it works, story, Practice, practice live: none
09:12:55 Home: winners · live · wallet · upcoming · /me/drops?tab=active · /me
09:12:56–09:14:45 idle (hidden): none
09:14:55 visible → /config · winners · wallet · live · /me · upcoming · /me/drops?tab=active
```

## Second pass: every write, the join, the waiting room, a live drop, the result (3 Dec 2026, 09:18–10:10 EAT)

The owner made a staging drop (DR-NA6RR, Galaxy A52, `--start-in 35 --min-registrations 1`).
- The PM joined from the pane (butu) and bid twice; the owner then placed butu's other 8 bids.
- kal and ddp bid from other accounts. ddp won at 10:09:02.
- All the settings were set back afterwards: Drop alerts off, Show my phone on, Sound on, English, nickname unchanged,
  photo switch off.

**Totals:** 319 calls in 52 minutes, with **56 returns to the page**. The owner kept switching between the pane and
other windows; each return is one `visibilitychange`.
- `/me` 84, `/wallet` 59, `/drops/{id}/me` 42, `/me/drops` 21, `/config` 18, `/drops/{id}` 16, `/winners` 14.
- `/drops` 21, of which about 8 were the PM's own status checks (not the app).
- 4 requests were cancelled and sent again.
- **The live room, 10:00:54–10:09:03 (8 minutes, 3 players, 23 bids, 10 of them butu's): about 65 calls.**

| step | calls | verdict |
|---|---|---|
| Drop alerts on / off, Show my phone off / on | each: `PATCH /me/preferences` + `/me` **×2** | the duplicate `/me` reader (finding 2) |
| Sound effects | none | stored on the phone |
| Language en → am → en | each: `PATCH /me/preferences` + `/me` ×2 | as above |
| Rename sheet: open, type 9 letters, close | `/me` on open; `/handles/check` once | the check is debounced; the sheet's `/me` is finding 2 |
| Notifications → Unread → Mark all read | `?unread=true`; `POST /me/notifications/read`, then the unread list **×2** and `/me` ×2 | duplicates in one second |
| Fairness: open the daily code (twice) | `/public/hash/daily/{day}` once | good |
| Help from a drop | by-code, `/drops/{id}/me` | good |
| Detail of an upcoming drop | by-code, drop, `/wallet`, `/me`, `POST /live/ticket` | the socket is right here (a start that moves) |
| Bid prices sheet, share sheet | none | good |
| Join (Pay ETB 10) | `POST …/registrations` → `/wallet`, drop; You're in → `/me`, `/wallet` **again**, `/drops/{id}/me`, `/config` | wallet twice in one second; with the owner's "use those numbers", the join's answer covers it |
| Waiting room opens | `/drops/{id}/me` + `/wallet` **cancelled and sent again** (the snapshot's refresh), `/me` | 5 requests for 3 reads |
| Waiting room, between events | none | good: the socket carries it |
| **Each return to the page in the waiting room** | `/drops/{id}/me`, `/wallet`, `/me`, sometimes the drop and `/config` | **about 40 calls in 2 minutes** while the socket was up (finding 1; the 30 s return rule) |
| A return after 42 s away (the socket had closed) | `POST /live/ticket`, then config, `dropMe` ×2, `wallet` ×2, drop, `/me` | the new socket's snapshot doubles the reads |
| Waiting room → live room at the start | `/config`, drop, `/me`, `/drops/{id}/me`, `/wallet` | the room re-reads what the waiting room held |
| **Each bid** (10) | `POST …/bids` 201 → `/drops/{id}/me`, `/wallet`, `/me` | 3 re-reads per bid; the 201 (`balanceAfterSantim`) and the socket's `you` already carry them (the owner's "use those numbers") |
| **Outbid by kal** | **none** | right: the socket's `bid` and `you` did it |
| "Reconnecting…" after a hidden stretch, then back | `/config`, drop, `dropMe`, `/me`, `wallet`, `POST /live/ticket`, then `dropMe`, `wallet` again | 8 calls for one return |
| The end → the result page by itself | `POST /auth/refresh`, `/result`, drop, `/bids?limit=3`, `/config`, `/me` | the result was ready at once, so no polling |
| Claim status: photo switch on / off | each: `PUT …/photo-consent` + `/awards/{id}` | fine |

**What the second pass adds to the findings**
- **The waiting room and the live room re-read on every return, even with the socket up.** That is finding 1 at its
  worst: about 40 calls in 2 minutes. The 30 s return rule and "the socket owns the drop and `you`" (`api-policy.md`
  rules 1 and 3) remove them.
- **Every bid costs 4 calls.** With the owner's decision it costs 1 (the `POST`), or 2 when no `you` follows.
- **A new socket's snapshot doubles the return's reads** (`dropMe` and `wallet` twice). Waiting for `you`
  (`api-policy.md` §4) fixes it.
- **Not traced:** logging out and back in (it would sign the pane out; the code map covers `POST /auth/logout`), a
  claim's first confirm (`POST /awards/{id}/claim`, done by the owner on 2 Dec), a callback request, a support case,
  sign-up, top-ups and limits (hidden in phase 1).
