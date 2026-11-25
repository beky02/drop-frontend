---
id: F06i
title: "Split from F06c: F7, the reality check (waits for contract request 015)"
status: blocked # todo → in_progress → planned → verifying → done | blocked
depends_on: [F06c, F08a]
frames: ["F7"] # a sheet in the live room and on the result (design-spec §4)
touches_money: true # true → money-reviewer (it states what the user spent)
touches_live: true # true → live-clock-reviewer (shown in the live room)
touches_ui: true # true → design-match + a11y-i18n
touches_api: true # true → contract-keeper (request 015: the server's flag)
touches_security: false # true → security-reviewer
---
> **25 Nov 2026 (V2 plan):** parked with safer play (O20, P5): the reality check is off in phase 1.

# F06i — F7, the reality check

**Design frames:** F7 (design-spec §4: "sheet in live/result")  
**Depends on:** F06c (the live room's sheets), F08a (the result screen)  
**Blocked on:** [contract request 015](../../contract-requests/015-reality-check-flag.md) — no contract (0.12.1 here,
0.12.2 in drop-backend) says when the reality check is due. Unblock after drop-backend accepts it and
`contracts: sync` lands.  
**Read first:** CLAUDE.md, design-spec §4 (F7), PRD §7.2 (reality check), request 015 and drop-backend's answers to
its three questions.

## Goal
After every 3 drops lost in a row where the user spent more than ETB 100, the server says the reality check is due and
the app shows it: "You've spent ETB 130 over the last 3 drops without a win. Take a break?" The rule is the server's;
the app only shows what it is given.

## Scope
- F7 sheet where the contract puts the flag (request 015 proposes `DropResult.mine.realityCheck` and
  `Me.realityCheck`; the live room only if drop-backend answers question 2 that way).
- "Take a break" goes to My limits' breaks (F10a); "Not now" closes it, and the contract's documented rule (question 1)
  decides when it stops being due.

Out (do not build here):
- Counting lost drops or spend on the client (the server owns the rule).

## Acceptance criteria
1. F7 shows when the server's flag says so, with the server's `spentSantim` and `lostDrops`, in am and en.
2. It stops showing by the contract's rule only (request 015 question 1), never by a client-side count.

## Notes
Split from F06c at its plan gate (25 Nov 2026): F06c builds C9a's top-up; F7 waits here for request 015, which was
written on 23 Nov 2026 and not yet raised with drop-backend.
