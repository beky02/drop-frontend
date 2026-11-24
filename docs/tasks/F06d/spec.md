---
id: F06d
title: "Follow-up to F06b: \"Use free bids first?\" once per drop"
status: done # superseded by F13 (paid bids only, ADR-F09, 24 Nov 2026): the ask is removed from the code
depends_on: [F06b]
frames: [] # no designed frame: a step of the C1 sheet flow (F06b's Sheet)
touches_money: true # true → money-reviewer (which pays the bid: a token or the balance)
touches_live: true # true → live-clock-reviewer (the bid tap)
touches_ui: true # true → design-match + a11y-i18n
touches_api: false # true → contract-keeper
touches_security: true # true → security-reviewer (sessionStorage per user)
---
# F06d — "Use free bids first?" once per drop

> **Superseded (24 Nov 2026):** paid bids only — free bid tokens were removed ([ADR-F09](../../decisions/ADR-F09-paid-bids-only.md)), so this ask goes; [F13](../F13/spec.md) removes it from the code. Kept as history.

**Design frames:** none (a step of the bid's sheet flow)  
**Depends on:** F06b  
**Read first:** CLAUDE.md, PRD §5 (spend order), §7.3, `docs/tasks/F06b/plan.md` (Q2, Q3, B13, B14), contract
`POST /drops/{dropId}/bids` (`useFreeToken`)

## Goal
A user who holds free bid tokens chooses once per drop whether their bids use them first (default yes), so a paid
bid is never made from a token they wanted to keep, nor a token spent when they meant to pay.

## Scope
- Before a tap in a drop where `user.freeTokens > 0` and the user hasn't chosen yet: a sheet step "Use free bids
  first?" (F06b plan Q2 copy, approved 23 Nov 2026), default yes; dismissing it sends nothing and asks again.
- The choice per user and drop in `sessionStorage` (`createTabStore`, named by `Me.userId`), read into
  `roomState({ freeTokensFirst })` and sent as `useFreeToken`.
- Order with C1: the ask first, then C1 with the matching button ("Got it, use a free bid" / "Got it, bid ETB 2").

Out (do not build here):
- Reading which tokens are usable (the contract says only `you.freeTokens` is).

## Acceptance criteria
1. The ask shows once per user and drop when tokens are held; "No" sends `useFreeToken: false` and the button shows
   the fee; "Yes" (and the default) sends `true`.
2. Asked before C1 on a first bid; neither sheet sends anything when dismissed.
3. am and en screenshots of the step.

## Notes
Split from F06b at its plan gate (23 Nov 2026): until this lands free bids are always used first (the PRD's default):
F06b sends `useFreeToken: true` whenever the user state shows a usable token, else `false` (F06b plan B14).
From F06b's review: `FLAG_OFF` doesn't say which flag is off — with free tokens off and a token held, every tap is
refused until the user can choose to pay (contract request pending the user's decision, F06b report).
