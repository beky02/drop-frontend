---
id: F57
title: "API calls only when needed, across the whole mini-app: a lifetime for every read, one refresh per event, a call budget per journey"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: A # either lane; after F54 merges (both touch packages/api/src/queries/drops.ts)
depends_on: [F54] # the order only: F54 syncs 0.13.32 and changes the drops queries
frames: []
touches_money: true # the wallet's refresh after a join, a bid, a top-up (money-reviewer)
touches_live: true # the live store's refresh on a snapshot or a reconnect (live-clock-reviewer)
touches_ui: false # nothing a user sees changes
touches_api: true # every query's options (contract-keeper: the contract's own refresh rules)
touches_security: false
owns:
  - packages/api/src/query-client.ts
  - packages/api/src/queries/** # each read's lifetime and refresh rules
  - apps/miniapp/src/lib/query-client.ts
  - apps/miniapp/src/lib/live.tsx # the snapshot and reconnect refresh
  - apps/miniapp/src/shell/use-shell-data.ts
  - apps/miniapp/src/features/**/use-*.ts # the invalidations after the app's own writes (bid, join, top-up, prefs)
  - apps/miniapp/src/features/**/*-screen.tsx # per-screen query overrides only (refetchOnMount, staleTime)
  - e2e/api-calls*.spec.ts # new: the call budget per journey
  - docs/tasks/F57/**
---
# F57 — API calls only when needed, across the whole mini-app

**Read first:** CLAUDE.md rules 2 (the server is always right), 3 (money from the API) and 10 (budget);
`packages/api/src/query-client.ts` and `packages/api/src/queries/*`; `apps/miniapp/src/lib/live.tsx`
(`refetchUserState`, `refetchSoon`, `REFETCH_EVERY_MS`); `features/live/use-bid.ts` (`onSettled`);
`shell/use-shell-data.ts` (`meBellRefetch`); the contract's refresh rules: `GET /config` (`Cache-Control: max-age=60`,
ETag), `GET /me/notifications` ("refetch on focus and every 60 s"), `GET /me/drops` (0.13.24: read again on focus),
`POST /drops/{id}/bids` 201 `BidAccepted` (`balanceAfterSantim`, `bidNumber`).

## Goal
The owner, 2 Dec 2026, on the staging walk-through: "not on live page we have to do it the whole app. api should be
called when it is necessary." On staging the pane made **151 calls to our API in about 13 minutes** for one user on
one live drop (`/wallet` 35, `/me` 34, `/drops/:id/me` 31, `/drops/:id` 12, `/config` 9, `/live/ticket` 8). Every
screen should read from the server only when something may have changed, so a phone on 3G spends its data and battery
on what matters, and drop-backend isn't asked the same thing several times a second by every player.

## What the walk-through found (the PM's trace on staging, 2 Dec 2026)
1. **Every return to the app re-reads everything on screen.** The shared defaults (`queryClientConfig`) leave
   `staleTime` at 0, so a `visibilitychange` back to visible refetches every mounted query. Seen: hidden 23:39:21,
   visible 23:39:38 → `/config`, `/wallet`, `/me`, `/drops/:id`, `/drops/:id/me` in the same second. On a phone that
   is each app switch or unlock.
2. **Every mount re-reads too.** With `staleTime` 0, moving between tabs refetches each screen's reads even when they
   answered seconds ago. Seen: opening Home → `/me/drops` ×3, `/drops` ×2, `/me` ×4 within 3 s.
3. **Refreshes stack.** A return, a live snapshot (`refetchSoon`: `dropMe` + `wallet`), a bid's `onSettled` (`dropMe`,
   `wallet`, `me`) and a join's invalidations each refresh on their own. Seen: `/wallet` and `/drops/:id/me` each
   **three times in 2 s** (23:27:23–25).
4. **`"always"` policies skip freshness**: `meBellRefetch` and `myDrops*` refetch on every return however fresh.
5. **After each bid `/me` is read again**, though it only carries the daily spend that limits use, and limits are
   hidden in phase 1 (`flags.saferPlay`).
6. **`/drops/:id` is re-read in the live room and the waiting room** although the live socket carries the drop's state.
7. **8 tickets in 13 minutes**: 2 from moving between pages, about 6 from the staging gateway dropping sockets (a
   17-second frozen clock was seen). Each reconnect's resync is right; the drops are drop-backend's (BACKLOG §2).

## Scope
1. **A refresh policy for every read**, written as a table in `plan.md` before any code: the endpoint, what changes
   it (the user's own write, a live event, time, another device), how the app learns of it, and the lifetime that
   follows. "Necessary" means one of:
   - no data yet, or the data is older than its lifetime;
   - the app's own write changed it (invalidate once, after the server's answer);
   - the server said it changed (a live event or snapshot);
   - the contract asks for it (the bell's 60 s and on return; `/me/drops` on return);
   - a known wait (the result's and the claim's polls until ready).
2. **Lifetimes in the query options** (`packages/api/src/queries/*`, and sensible shared defaults in
   `queryClientConfig`), not scattered per screen. Starting points for the plan to confirm: `/config` minutes (flags
   only drive display; writes are refused server-side); `/drops/:id` not re-read on return while the live socket holds
   that drop; `/wallet` and `/drops/:id/me` re-read on return only past a short lifetime (~10 s); lists (`/drops`,
   `/winners`, `/me/drops`) as the contract says; `/me` as the bell needs, once per return, never several readers each.
3. **One refresh per event**: a return, a snapshot, a bid and a join that land together refresh `wallet` and `dropMe`
   once (coalesce by key within a short window, or skip a key fetched within it).
4. **After a bid**: `dropMe` and `wallet` once; `/me` only when limits are shown (`flags.saferPlay`).
5. **A call budget per journey** (`e2e/api-calls.spec.ts`, mock build): count the API calls per endpoint for
   (a) cold start → Home; (b) Home → Drops → Winners → Me → Home; (c) Detail → join → You're in → waiting room;
   (d) the live room with 3 bids; (e) hidden 20 s and back on Home and in the live room; (f) a socket cut and back.
   Record the counts before (main) and after in `report.md`; the test fails above the new budget.

Out:
- (Moved into scope: the owner said yes on 3 Dec 2026, see "Decided" below.)
- The live client's own reconnect rules (`packages/live/src/client.ts`) and the gateway's dropped sockets
  (drop-backend's, BACKLOG §2).
- A contract change (for example the unread count on the socket so the bell needn't poll): a contract request if the
  plan finds one worth asking.
- Bundle size and render speed (the Slow 3G budget); `apps/admin`.

## Acceptance criteria
1. `plan.md` has the policy table, one row per read; each lifetime is in that read's query options.
2. A test each, seen failing first: a return within the lifetime reads nothing; past it, only the stale reads;
   a snapshot plus a bid plus a return within the window read `wallet` and `dropMe` once; a bid reads `/me` only with
   `flags.saferPlay` on.
3. **The server stays right**: after a join, a bid, a top-up or a preference change the screen shows the server's next
   answer, never a local sum (the existing money and live tests stay green; money-reviewer and live-clock-reviewer
   confirm).
4. `e2e/api-calls.spec.ts` passes with each journey's budget; `report.md` has the before and after counts per journey
   and endpoint, with the total cut.
5. `pnpm verify` green; no BLOCKER or MAJOR open. Reviewers: quality, spec, money, live-clock, contract-keeper.
6. The real-backend smoke still passes (39 steps) with the new lifetimes.

## The owner's stance (3 Dec 2026): "We should not overload our backend server and increase cost. We should be very brave on it."
Cutting calls comes before convenience. Where a rule below and this stance disagree, take the bolder option and say so
in the plan. The targets (the call budget's numbers, measured on the mock build and checked once on staging):

| journey | today (staging) | target |
|---|---|---|
| A page whose data was read within its lifetime | 2–6 calls | **0** |
| A return to the app within 30 s | 3–7 calls | **0** |
| A return after 30 s | 3–8 calls | only reads past their lifetime (with the lifetimes below, usually 0–1) |
| Waiting room or live room between events, socket up | 3–5 per return | **0** |
| A bid | 4 | **1** (the `POST`; 2 only when no `you` follows) |
| A join | 7 | **≤ 2** (the `POST`, then the room's `sub`; the answer carries the balance) |
| Settings switch (Me) | 3 | **1** (the `PATCH`; its answer is the saved preferences) |
| Detail, result, claim, Help opened by a code | by-code + `/drops/{id}` | **1** (`/drops/by-code` already returns the whole `DropDetail`: seed the drop's cache from it) |

**Bolder lifetimes:** demo money changes only through the user's own joins and bids or a cancel's refund, and each of
those has an answer or an event.
- `/me` 5 min (changes through own writes, which answer, and the bell's count);
- `/wallet` 5 min outside drops (the socket's `you` and the write answers inside them);
- `/winners` 10 min;
- the drop lists 60 s;
- a drop's static part 10 min;
- `/me/drops` 2 min;
- the ledger 5 min;
- notifications 2 min, or when the unread count changes;
- `/awards/{id}`: **no 30 s poll** (claim statuses change over hours, by phone calls): read on open and on a return
  past 2 min.

The bell's 60 s poll stays only because the contract asks for it; drop-backend's PM is asked to replace it (see
`api-policy.md` and BACKLOG §3).

## Decided (the owner, 3 Dec 2026)
- **"Yes, use those numbers"**: screens show the server's numbers already on the phone instead of re-reading. These
  are the bid's and the join's own answer (`balanceAfterSantim`, `bidNumber`) and the live socket's `you`
  (`balanceSantim`, `bidsUsed`, `spentSantim`, `nextFeeSantim`, `isLeader`). They are the server's own numbers, so
  CLAUDE.md rule 2 holds; they are never a local sum or an optimistic guess. This replaces the house rule
  "invalidate, never patch the cache" for these numbers only.
  - Re-read (`/wallet`, `/drops/{id}/me`) only when no server number came: an unknown outcome (no answer, a 5xx, a
    timeout), or a `you` that didn't arrive within ~1 s.
  - Apply a `you` only if its `seq` isn't older than the last one applied (the contract's rule).
  - money-reviewer and live-clock-reviewer confirm this.
- **`/config` (the owner, 3 Dec 2026):** "it should not be like polling way, it would be good if config called when it
  is necessary, but every 5 minutes ok". So: no interval, ever. It is read at app start, then only when a screen needs
  it and the copy is older than **5 minutes**, or right after the server says the app's view is out of date (a write
  answered `FLAG_OFF`, or `CONSENT_REQUIRED` with a new version). A return to the app doesn't read it by itself.
- Still open (`api-policy.md` §5): the return threshold (30 s proposed).

## Notes
- Size M–L (~3–4 h). The owner's call (2 Dec 2026) puts this ahead of the general speed work that waits behind
  integration (the owner, 30 Nov 2026): it is about calls, not bundle size.
- Measure on the mock build in the gate; one staging trace after merge (the PM, with the owner) for the real numbers.
