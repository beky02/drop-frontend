---
id: F57b
title: "API calls, the owner's brave pass: 5-minute /me and /wallet, the 30 s return rule, write answers instead of re-reads, by-code seeds the drop, a join in ≤ 2 calls"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: B # after F57 (the PM, 3 Dec 2026)
depends_on: [F57]
frames: []
touches_money: true # a join's and a PATCH's answers stand in for re-reads (the server's numbers only)
touches_live: true # the return rule and the room's reads
touches_ui: false
touches_api: true
touches_security: false
owns:
  - packages/api/src/query-client.ts
  - packages/api/src/queries/**
  - apps/miniapp/src/lib/{query-client,live}.tsx
  - apps/miniapp/src/shell/use-shell-data.ts
  - apps/miniapp/src/lib/use-drop-id.ts # by-code seeds the drop's cache
  - apps/miniapp/src/features/**/use-*.ts
  - apps/miniapp/src/features/**/*-screen.tsx # query options only
  - e2e/api-calls*.spec.ts
  - docs/tasks/F57b/**
---
# F57b — API calls, the owner's brave pass

**Read first:** F57's spec ("The owner's stance", its target table and "Decided"), F57's report (what it shipped: 67 → 37
calls on the mock journeys), `docs/tasks/F57/api-policy.md`, `api-audit.md`, contract request 024.

## Goal
The owner, 3 Dec 2026: "We should not overload our backend server and increase cost. We should be very brave on it."
That landed after F57's review panel. F57 merged with the earlier decisions (the socket's `you` and the bid's answer
instead of re-reads); this task takes the rest of the stance.

## Scope (F57's stance table and lifetimes, minus the claim poll)
1. **Lifetimes:**
   - `/me` and `/wallet` (outside drops) 5 min;
   - `/winners` 10 min;
   - the drop lists 60 s;
   - a drop's static part 10 min;
   - `/me/drops` 2 min;
   - the ledger 5 min;
   - notifications 2 min, or when the unread count changes.
2. **The return rule:** a return to the app reads nothing if the page was hidden under 30 s. After that, only reads
   past their lifetime.
3. **Write answers stand in for re-reads**, the server's own numbers only (the owner's "use those numbers"):
   - a preferences PATCH's answer (the saved preferences) for `/me`'s preferences;
   - a join's answer for the wallet.
   - Re-read only on an unknown outcome.
4. **By-code seeds the drop:** `GET /drops/by-code/{code}` returns the whole `DropDetail`; seed `/drops/{id}`'s cache
   from it, so a page opened by a code costs 1 call.
5. **A join in ≤ 2 calls:** the `POST` and the room's `sub` (You're in and the waiting room read nothing the join's
   answer and the socket already gave).
6. **No claim poll** (the owner, 3 Dec 2026: "On open only"). `GET /awards/{id}` is read when a claim page opens, plus
   the app-wide return rule (a return after 30 s, past its 2-minute lifetime). It runs on no interval. This settles
   the conflict with `docs/handoff/06-acceptance.md` §5 ("Prize status timeline updates when the team changes the
   status"): the timeline shows the team's change the next time the page opens. Update F36's test to match, and say
   so in the report.
7. The call budget (`e2e/api-calls.spec.ts`) gains these targets; the report gives F57's numbers next to F57b's.

Out:
- The bell's 60 s poll (the contract's, until request 024 lands with drop-backend's B31).
- Token-less public reads, if F57 didn't take them (a B31 follow-up after the sync).

## Acceptance criteria
1. Each target in F57's stance table met on the mock journeys (the call budget fails above it), the claim row included.
2. Tests, each seen failing first: a 20 s return reads nothing; a 40 s return reads only past-lifetime keys; a PATCH
   doesn't re-read `/me`; a code-opened page makes one call; a join makes ≤ 2; a claim page polls nothing.
3. The server stays right: every money number on screen is the server's (a write's answer, `you`, or a read).
   money-reviewer and live-clock-reviewer confirm.
4. `pnpm verify` green; the smoke passes; no BLOCKER or MAJOR open. Reviewers: quality, spec, money, live-clock,
   contract-keeper.

## Notes
- Size M (~2–3 h).
