---
id: F10a
title: "Split from F10: Settings, My limits and G6"
status: verifying # todo → in_progress → planned → verifying → done | blocked
depends_on: [F04]
frames: ["F2", "F5", "G6"]
touches_money: true # true → money-reviewer (spend limits in santim, the join's G6 mapping)
touches_live: true # true → live-clock-reviewer (G6's countdown and its server offset, the live room's G6)
touches_ui: true # true → design-match + a11y-i18n
touches_api: true # true → contract-keeper (PATCH /me/preferences, PUT /me/limits, POST /me/break, their mocks)
touches_security: true # true → security-reviewer (the user's own masked number, show-my-number)
---
# F10a — Settings, My limits and G6

**Design frames:** F2, F5, G6 (not exported: design-spec §3/§4 and PRD S7/§7.2 are the reference)  
**Depends on:** F04 (Detail and the join, whose `ON_BREAK` / `EXCLUDED` lead to G6)  
**Read first:** CLAUDE.md, docs/design/design-spec.md §1/§3/§4/§6/§8, PRD §5.3 S7 and §7.2, docs/tdd.md §0/§6.3/§9,
contracts/ operations: `GET /me`, `PATCH /me/preferences`, `PUT /me/limits`, `POST /me/break`;
`docs/tasks/F10/spec.md` (the parent), `docs/contract-requests/010-server-time-on-rest.md`

## Goal
A signed-in user can open Settings from the bottom nav, see their profile (handle, own masked number), change the
language, drop reminders and whether bidders see their masked number, and reach their limits. On My limits they see
today's and this month's spend against their limits, lower a limit at once or ask to raise one (in effect 24 h
later), take a 24 h / 7 d / 30 d break or exclude themselves for 6 months. Wherever a join or a bid is refused for a
break or an exclusion, G6 says until when. Every change shows only what the server answered.

## Scope
- `/settings` (F2): profile; Play rows (How it works, Fairness, My limits with the limits as its subtitle); App rows
  (Language, Drop reminders, Show my number to bidders — default OFF, Help & support); the bottom nav.
- `/settings/limits` (F5): daily and monthly limit with bars and any pending raise, a change sheet (lower now / raise
  after 24 h), breaks 24h/7d/30d with a confirm sheet, self-exclusion 6 months with a caution sheet, G6 at the top while
  on a break or excluded.
- G6 wired: the join (`ON_BREAK` with the problem's `breakUntil`, `EXCLUDED` with `/me.excludedUntil`), the live room
  (as F06b built it, plus the exclusion copy), My limits.
- The MSW mocks of `PUT /me/limits` and `POST /me/break` follow the contract's rules.

Out (do not build here):
- F3, F4, F6 → F10b. F1 Wallet → F10c (deferred with the top-up).
- Terms and Privacy links (contract request 009 gives no URLs yet).

## Acceptance criteria
1. Raising a limit shows "takes effect in 24 h" with the pending value; lowering applies immediately — and the page
   changes only on the server's answer (no optimistic value).
2. Show-my-number toggle reflects the server value and defaults OFF for new users.
3. A break or the self-exclusion is taken only from its confirm sheet (the 6-month one a caution sheet), with one
   idempotency key per confirm, the same key on Try again; after the `200` the page shows G6 with the server's end.
4. G6 wherever a join or bid is refused: `ON_BREAK` with its `breakUntil`, `EXCLUDED` with `/me.excludedUntil` (`null`
   → no end shown), with a server clock or none (plan decision D2).
5. Frames F2, F5 and G6 match design-spec §4 (with the §8 corrections) in am and en at 360 × 800, every state in the
   plan's table.

## Notes
- Split from F10 on 24 Nov 2026 (plan). The parent stays `in_progress` until F10b and F10c are done.
