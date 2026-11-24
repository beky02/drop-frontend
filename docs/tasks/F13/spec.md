---
id: F13
title: "Paid bids only: remove free bids from the mini-app"
status: verifying # todo → in_progress → planned → verifying → done | blocked
depends_on: [F06d, F06g]
frames: ["A2", "C1", "C3", "C5"] # what changes on screen: Home's balance row, the bid button, C1's sheet, the placed toast
touches_money: true # true → money-reviewer (the bid request, the spend line, what a bid costs)
touches_live: true # true → live-clock-reviewer (the bid lock and the room's user state)
touches_ui: true # true → design-match + a11y-i18n
touches_api: true # true → contract-keeper (useFreeToken, freeTokens, mocks)
touches_security: false # true → security-reviewer
---
# F13 — Paid bids only

**Design frames:** A2, C1, C3, C5 (what is removed from them)  
**Depends on:** F06d (built "Use free bids first?"), F06g (the simulated drop uses free bids)  
**Read first:** CLAUDE.md, [ADR-F09](../../decisions/ADR-F09-paid-bids-only.md), design-spec §3 and §8.7,
[contract request 018](../../contract-requests/018-paid-bids-only.md), `docs/tasks/F06d/{spec,report}.md`,
contracts/ operations: `POST /drops/{dropId}/bids`, `GET /me`, `GET /wallet`, WS `you`

## Goal
The product owner removed free bidding on 24 Nov 2026: every bid is paid from the DROP balance, and a user tops up
to bid. When this is done no screen mentions free bids, every bid request is a paid one, and the code, mocks and tests
no longer carry a free-bid path, so the next tasks (F06h, F14, the money path) build on one way to bid.

## Scope
- **The bid:** `use-bid.ts` sends `useFreeToken: false` on every bid (the field is required in contract 0.12.0); no
  code reads `freeTokens` from `you`, `/me` or `/wallet`. Remove `paidWith: FREE_TOKEN` handling.
- **F06d's ask:** remove "Use free bids first?" (`bid-prompts.ts`'s free-first step, its per-user-and-drop memory and
  `bid-sheet.tsx`'s step), so a first bid goes straight to C1 and later bids straight to the request.
- **Labels:** the bid button's free states ("Bid · free bid", "Bid back · free bid"), the free hint, C1's "Got it, use a
  free bid", the placed toast's "Free bid · you're leading", the feed's "Free bid" tag: gone. The button always shows
  the ETB fee (CLAUDE.md rule 7). C1's max-spend sheet is unchanged.
- **Home:** remove the free-bids chip (A2); the balance chip stays. Remove `Chip`'s free-bids variant from
  `packages/ui` and its story.
- **Strings:** delete the free-bid keys in both catalogues (`home.freeBids`, `live.bidFree`, `live.bidBackFree`,
  `live.hintFree`, `live.sheetOkFree`, `live.freeAsk*`, `live.placedFree`, `live.freeBid`, `wallet.free`, and any
  other key found by a search for free bids). **Keep** the free-*entry* keys (`joinFree`, `ctaFree`, `closesFree`,
  `rulesFree`, `freeTitle`, `noteFree`): a drop with a 0 entry fee is still allowed (design-spec §8.5) and is not a
  free bid. Update `packages/i18n/README.md`'s draft list.
- **Mocks and demo:** the mock user and every fixture hold `freeTokens: 0`; the mock's bid handler pays every bid from
  the balance; remove the demo panel's `free-bid` room (`packages/live/src/testing/demo.ts`, `e2e/live-demo.ts`);
  the simulated drop (F06g) bids from the balance.
- **Tests:** delete the free-bid tests; change the ones that used a free bid (F06g's e2e "Bid · free bid" → "Bid ·
  ETB 2", the C1 tests, the stories) to paid bids. Add one test proving the bid request body has
  `useFreeToken: false` even when the server's `you` reports `freeTokens > 0`.
- **Docs:** `apps/miniapp/src/features/README.md` and the frontend-patterns skill, if they mention free bids (editing
  `.claude/` asks first).

Out (do not build here):
- Removing the fields from the contract or `schema.d.ts`: drop-backend's request 018, then a `contracts: sync`.
- The top-up flows (F07b, F06c) and the wallet (F10c).
- `docs/design/copy/*.json`: the design's original export, kept as is.
- The practice drop (F08b): no money by design, not a free bid (ADR-F09).

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. Every bid request sends `useFreeToken: false`, also when `you.freeTokens` or `/me.freeTokens` is above 0 (unit test
   on `use-bid`, red before the change).
2. A first bid goes from the bid button to C1 with no "Use free bids first?" step, and the button and toast always
   show the ETB fee (live-room tests, en and am).
3. Home shows the balance chip and no free-bids chip (Home test and screenshot at 360×800, en and am).
4. `rg -i "free ?bid|freeToken|useFreeToken: true|FREE_TOKEN"` over `apps/`, `packages/` (except `schema.d.ts` and
   `ws-types.ts`) and `e2e/` finds nothing but the `false` value and free-entry keys; the i18n key check passes.
5. The F06g fast-drop e2e passes with paid bids; `pnpm verify` passes; size-limit shows no route grew.

## Notes
Written on 24 Nov 2026 from the product owner's decision ("lets remove any free bidding logic. the user has to top up
to bid."). Smallest safe diff: mostly deletions. One review pass (the user's rule). Mark F06d's spec as superseded
in its frontmatter comment when this merges.
