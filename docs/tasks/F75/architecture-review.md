# API calls, the socket and state: a review for 10,000 players (4 Dec 2026)

Read-only review asked for by the owner ("check how we structure or architect our api calls, socket connection and
state management"), run by the PM's architect agent on main d072c930. It feeds F75, F75b and F76. The evidence is in
`staging-run-2026-12-04.txt`.

**In short:** F75's and F75b's scopes hold, with three corrections:
- the starts and closes are caused by "mark stale for the next reader", not by reads written as reads;
- four places that cause reads are in neither task;
- nothing covers the socket's lifetime.

## 1. The socket lifecycle today
One client and one socket carry up to 10 drops. The 5 sockets in one evening came one after another, never at the same
time. A socket closes for three reasons:
- **The last screen following the drop leaves, then 1 s later the socket closes as "done"** (`packages/live/src/client.ts:113`,
  `:977-999`).
  - The screens that follow a drop are the waiting room, the room, You're in, Detail and Home's cards. The result screen
    doesn't follow one.
  - So going from a room to the result and then to the lists or another room costs a new ticket, connect and snapshot.
    The run shows it twice: 20:09:31 → 20:09:33, and 20:18:30 → 20:19:20.
  - Going from the waiting room to the room keeps the socket.
- **The page is hidden for 30 s** (`client.ts:118`, `:926-948`). Home's cards copy this rule (`live-slots.tsx:143-161`).
- **The socket is replaced:** no message for 6 s, no snapshot within 5 s, or 2 pings unanswered. Reconnects back off from
  0.5 s to 8 s with 20% jitter (`client.ts:96-98`, `:120-122`).

**The 30 s close is wrong for players.**
- Phone screens lock after about 30 s, so a player resting in the waiting room or in a 300 s quiet stretch loses the
  socket within about a minute.
- They come back at the moment that matters (a "live now" push, the final call). Everyone reconnects together, and the bid
  button is off for 1–2 s on 3G. A 10,000-ticket burst is unmeasured.
- Holding the socket costs the server what a visible viewer costs, and it is designed for 20,000 a drop.
- A frozen WebView can't fire our timer anyway, and the gateway closes slow readers with 1013.

**Recommended policy (→ F76):**
- **While hidden:** keep the socket 5 min if a followed drop is LIVE or PAUSED or starts within 10 min, else 30 s. Ping
  every 15 s while hidden, and don't replace the socket for silence (nothing can reconnect while hidden, `client.ts:668`).
- **On return:** ping at once, and replace the socket if no message arrives within 2 s instead of 6–9 s.
- **After the last screen leaves:** keep the socket 60 s while visible, not 1 s, so navigation reuses it and 10,000
  players leaving a room at the close don't fetch tickets for Home's cards.
- **When the server caused the failure** (1013, a ticket 503, no snapshot): full jitter with a 30 s cap. Retry-After is
  already honoured.
- **From drop-backend we need:** the ingress idle timeout (nginx's default is 60 s), how dead sockets get cleaned up (a
  ping from the server), and how 1013 treats frozen readers.

## 2. The read architecture
Reads come from five places:
- a screen opening, with each read's own lifetime;
- a return after 30 s away (`lib/query-client.ts:116-140`);
- event and answer handling (`lib/live.tsx`, `use-bid.ts`);
- the result screen's polling;
- the "read here" rule, which forces a read on each new page.

These patterns cause the repeated and synchronized reads:
- **a. Marking stale for "the next reader".** Numbers the server already sent become reads later:
  - a `you` marks wallet and drop/me stale (`live.tsx:310-313`);
  - lifecycle facts are written into the drop and then marked stale anyway (`live.tsx:351-353`);
  - a close marks `/me` stale (`live.tsx:306`);
  - a bid's 201 marks wallet and drop/me stale and re-reads My drops and the bid log (`use-bid.ts:321-336`).

  The next reader is the next screen in the flow, and it opens at the shared moment: the room at the start (drop, wallet,
  drop/me at 20:05:00), the result at the close (the drop, then `/me` at 20:18:30 by `result-screen.tsx:443`, only 3.7
  min old but marked stale). `SOCKET_OWNED_READ` (`live.tsx:49-52`) stops reads on focus and reconnect, but not when a
  screen opens.
- **b. Lifetimes run out at the same moment for everyone.** Config and `/me` live 5 min (`config.ts:24`, `me.ts:31`).
  After a wait of over 5 min, every player's copies are past their lifetime when the room opens (20:05:00).
- **c. An event, then a REST read to confirm it.** An end re-reads what the event said:
  - Detail and You're in re-read the drop and drop/me, Detail twice more (`drop-detail.tsx:207-233`,
    `joined-screen.tsx:258-268`);
  - Home's cards and My drops re-read both lists (`drop-card.tsx:117-121`, `my-drops-screen.tsx:519-523`).

  All of this happens in the second of the close.
- **d. A signal used as a stand-in for money.** Any change in the bell's count re-reads the wallet
  (`shell/use-shell-data.ts:31-38`). In the run, `/me` answered at 20:09:30.343 and the second wallet read started at .346.
- **e. Duplicate shapes and rules.** My drops is read under two keys (the tab and its pages). `/me` has two observers with
  different rules (the bell and the screens). "Read here" has three implementations (`use-read-here.ts:14`,
  `wait-screen.tsx:146`, `joined-screen.tsx:127`).

The waiting room already does it right: it reads REST only when `you` doesn't come (`wait-screen.tsx:212-238`).

## 3. State management
**The layers:**
- the TanStack cache;
- the live client's state per followed drop (dropped 1 s after the last screen leaves);
- the app's live store, which connects the two only by marking stale;
- per-screen code deciding which copy is newer (`use-room-user.ts:58-76`, You're in's balance, `useRestDue`);
- bid and join answers in the mutation cache;
- zustand (clean, as ADR-F11 says);
- Home's live slots.

The socket clearly owns the drop's live fields. **Nobody owns the balance:** it has five sources, each screen picks one,
and the cache never holds the newest server number.

**Target:** the socket owns a followed drop. TanStack is the one store shared across screens, and the live store **writes
the server's numbers into it** (`setQueryData`, whole values only), never "stale for the next reader". The "read here"
rule doesn't need to change: a write bumps the read's update time and count, so a `you` or a 201 counts as read here.
Only server answers may write.

| State | Comes from | REST only when |
|---|---|---|
| The drop's fixed part (product, ladder, phases, code) | drop or by-code read | opened cold; long lifetime |
| The drop's live part (status, deadline, phase, leader, counts, recent bids, joinOpen) | snapshot, bid, lobby and lifecycle messages; status and start written to the drop and list rows | the drop isn't followed |
| The player's state in the drop | `you`, bid or join 201 → drop/me | no `you` within 1 s (exists) |
| Balance, today, daily and monthly limits, breakUntil | `you`, bid or join 201 → wallet | the wallet screen or top-up sheet opens (cap, topupRoom, waiting top-ups) |
| The result | `closed` plus request 026 → result; the snapshot's recent bids → latest bids | an ended drop opened cold: once |
| Handle, preferences | `/me` once a session | the player's own writes; the bell on return, jittered |
| Config | once per app open; FLAG_OFF and CONSENT_REQUIRED mark it | — |
| Toasts, device prefs, UI memory | zustand | — |

## 4. The target for 10,000 players, in order
1. **Write the numbers, don't mark stale** (S–M, F75).
   - A `you` or a bid 201 writes wallet and drop/me.
   - Lifecycle facts are written without the stale mark.
   - The close leaves `/me` alone.
   - There is one writer, in `lib/live.tsx`; F75b calls it rather than building a second one.
2. **Screens in the live flow read only when nothing is cached** (S, F75). `SOCKET_OWNED_READ` gets `refetchOnMount` "only
   without data", and the room's `/me` and config use it too (`use-room-user.ts:44`, `room-screen.tsx:370`).
3. **Widen request 026** (a contract request; S for us).
   - `closed` carries the result's public fields: winningBid, bidderCount, winnerBidsUsed, winnerSpentSantim,
     winnerPhoneMask, endedAt.
   - The final `you` carries `mine` and `refundedSantim`.
   - `cancelled` also gets a final `you`. Today a cancel makes 10,000 players read drop/me and wallet within 2 s
     (`live.tsx:68`, `:163-173`).
   - With these, the close and the cancel need 0 reads. Until then, keep F75's one jittered read and spread the cancel's
     reads over 10 s.
4. **The socket lifetime policy from section 1** (M, F76). `packages/live` is in neither lane.
5. **No REST read to confirm an end** (S, F75b; its ownership grows to `features/drop`, `features/join`,
   `features/my-drops`).
6. **The bell re-reads the wallet only for money notices** (S, F75b; `shell/` joins its ownership).
7. **A read log, `?readlog=1`** (S, F75): each fetch's key, how many screens hold it, and what started it.
8. **drop-backend:** an edge cache (the owner's call), a load test of the 10,000-ticket and reconnect burst, the ingress
   idle timeout, and cleanup of dead sockets.

**Risks:**
- **Money order.** Only whole server numbers are written, and the newest wins. A wallet read requested before the last
  write must not overwrite it, so the writer compares when the read started with when the write happened. Write only into
  a wallet the cache already holds, and never compute balance minus fee.
- **Wallet fields `you` lacks** (topupRoom, cap, waiting top-ups) are read when the top-up sheet or the wallet opens.
- **4409** (more than 5 sockets per user on one server):
  - fewer reconnects mean fewer dead sockets counted against the 5;
  - a telebirr relaunch opens a second WebView with its own socket;
  - the danger is a 4409 in a live room: the room stops for good, and Try again reloads the page from cold
    (`room-screen.tsx:766-772`). It should offer "Reconnect here", which builds a new client; the contract only forbids
    reconnecting automatically. That needs copy: the owner's call.
- **Holding the socket longer while hidden.** A returning player sees the held state until the 2 s check answers, and the
  existing stale state keeps the bid button off meanwhile.
- **Home cards while scrolling.** Their sub and unsub messages count toward 1008 (30 messages in 10 s). Keeping the socket
  60 s after the last screen leaves avoids re-subscribing.

## 5. Cache policy by data class (decided by the PM, 5 Dec 2026)
The owner: "If we have to cache the result data after the first, then let's do it. Let's check APIs that can be cached",
and the PM decides the technical calls. Today's lifetimes are in `packages/api/src/queries/*`. No query sets `gcTime`, so
everything leaves memory 5 min after its last screen closes and is read again on return, even with `staleTime: Infinity`.

| Class | Reads | Rule | Today |
|---|---|---|---|
| **Final** (the drop has ended: AWARDED, NO_WINNER, CANCELLED, and any later final status) | drop, by-code, the result, latest bids, the bid log's pages, drop/me of an ended drop | **Read once per app session.** `staleTime: Infinity` as soon as the data is final, `gcTime` 60 min, never re-read on mount, focus or reconnect, and no event invalidates it. Exception: the result screen's own polling while a claim or delivery is pending (as today) | drop: Infinity once final (F66b); by-code: Infinity; latest bids: Infinity; the result: 30 s; the bid log: 10 s; drop/me: 10 s; `gcTime` 5 min for all |
| **Rarely changes, app-wide** | config | **Once per app open.** Re-read only when a server answer says it's out of date (`FLAG_OFF`, `CONSENT_REQUIRED`). The server also sends `max-age=60` with an ETag | 5 min |
| **The player's profile** | `/me` (handle, preferences, onboarding) | **Once a session**, plus the player's own writes. The bell's unread count is re-read on a return to the app, with jitter | 5 min, 10 s for the bell |
| **Socket-owned** while a drop is followed | the followed drop's live part, wallet, drop/me | **Written by the one writer** (§4.1); read only without data | marked stale for the next reader |
| **Public lists** | drop lists, winners | Lifetimes as today (60 s, 10 min). Events patch the rows (status, start); events don't make the lists re-read | re-read after an end event (§2c) |
| **The player's history** | wallet ledger, notifications, awards, My drops | Read when its screen opens, lifetimes as today (2–5 min). Events patch My drops; they don't re-read it | as today |

**Not now:**
- **Keeping data across app opens** (localStorage or IndexedDB). It costs ~2–3 kB on every route, and `/drop/live` has 3.3 kB
  left. It's also a privacy risk on shared phones, and the in-memory cache already removes repeats within a session.
  Revisit for public final data only, after F75 and F75b measure what's left.
- **Long HTTP caching of final reads by the server** (e.g. `max-age` + `immutable` once a drop has ended). It would help
  app restarts and an edge cache, but the result carries the winner's mask, which is `no-store` on purpose. A later
  contract request, if the measurements show reopened ended drops matter.
