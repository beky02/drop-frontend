# DROP mini-app: design spec v2

**V2 replaces v1** (the owner, 25 Nov 2026). v1 (49 frames, V1 design-spec) is in git history. This file is short on
purpose. The handoff is the spec, and this page is the order of truth plus the corrections we build instead of the
mock.

## 1. Where the design lives, in order of truth
1. **§2 below:** the corrections. They win over everything else.
2. **The owner's decisions** in [docs/v2/backend-discussion.md](../v2/backend-discussion.md) §2 (O1–O42) and the API
   shapes in `../drop-backend/docs/v2-joint-plan.md` Appendix A (in `contracts/` once 0.13.0 is synced).
3. **[docs/handoff/](../handoff/):**
   - `05-design-system.md` and `tokens/` for tokens and components;
   - `04-screens.md` for layout and states;
   - `03-flows.md` for flows;
   - `02-rules.md` for rules and numbers;
   - `06-acceptance.md` for "done";
   - `i18n/` for the copy.
4. **[docs/design/frames/](frames/)** for pixels, one `.dc.html` per board: inline styles, with both languages in its
   `renderVals()`. The `…EN.dc.html` files only re-import the Amharic board with `locale="en"`. Each V2 screen's
   boards are named in [docs/v2/routes.md](../v2/routes.md).
   - V2 boards start with `V2`.
   - The V1 boards that V2 reuses unchanged: A8BidLog, E1Confirm, E2CallBack, E3Status, F3HowItWorks, F4Fairness,
     F5Limits, F6Help, F7RealityCheck, States (G1–G7), and the LiveRoom / A5* practice views.
   - Every other V1 board is history.
   - `DesignSystem*.dc.html` predate V2. Where they disagree with `05-design-system.md`, 05 wins.

## 2. Corrections (build these, not the mock)
1. **Routes are query params** ([docs/v2/routes.md](../v2/routes.md)), never path segments (CLAUDE.md rule 1).
2. **Type and touch sizes:**
   - Amharic text is at least **13 px** with line-height ≥ 1.5. The boards use 12 px Amharic in about 196 places;
     use 13.
   - Touch targets are at least **48 px**: the boards' 40 px bell and wallet chip and 36 px chips get a 48 px hit
     area (O40).
3. **Fonts:**
   - Inter is self-hosted.
   - Amharic uses the phone's Ethiopic font (ADR-F07, O39). Never load Noto Sans Ethiopic from Google Fonts.
   - Weight 800 only for clock digits and the prize amounts the boards show at 800, and for V3's headlines where the
     V3 boards draw them at 800 (the owner, 7 Dec 2026; F87 plan D11).
4. **The default language is English** (ADR-F08, O8). A saved language always wins.
5. **Phases are words, keyed on `Phase.kind`** (WARMUP, HEATING, HOT, FINAL, LAST), never on the index.
   - The clock panel is white or paper with indigo digits, and turns red with white digits in **FINAL and LAST**
     only.
   - LAST is the 0:10 phase, called **"Last call"** (starts from 60 min by default; O4, O18).
   - The `phase.soon` banner comes 1 minute before FINAL and before LAST.
   - There is no hard stop and no "ends by" line.
6. **No sheet in the live room** (O38). The first-bid max-spend sheet is gone; costs are shown in the join sheet and
   the waiting room. CLAUDE.md rule 7 says so.
7. **No watching without paying.**
   - An unregistered user never sees the live room. Cards and the Detail of a live drop show only the lobby view:
     clock, phase and counts.
   - The live bid log is for players only, and public for every finished drop (O5).
8. **Join stays open until the end** (O3).
   - The live join sheet carries the red-tinted warning.
   - Paying puts the user straight into the room, with the toast and no extra sheet.
   - The one-time tick reads "Entry fees aren't refunded, even if you don't bid", with no amount (O27).
9. **Phase 1:** phone login and demo money (O30). While `/config` says so:
   - the telebirr button on A1 is hidden (`flags.telebirrLogin` off);
   - every "Top up with telebirr" button, H1's presets, H1b and C3 are hidden (`flags.topup` off);
   - a low balance shows the owner-approved "demo balance used up" line;
   - the wallet says the balance is demo money (`money.demo`);
   - "Verified with telebirr" becomes "Verified by SMS" (`Me.verification`).
10. **Safer play is hidden in phase 1** (`flags.saferPlay` off, O20). That hides:
    - the join sheet's limit meter;
    - the live room's near-limit and daily-limit states;
    - Me's "Play safe" group, I3 and I4.
    The code stays.
11. **No starter drop** (O2).
    - "Get started" has 2 steps: signed in, then practice (practice from F35).
    - The Welcome fact "Join a drop from ETB 5" becomes ETB 10.
12. **Masks:**
    - Others see the last 2 digits (`+251 9•• ••• •42`), and only if that player opted in (default off). Otherwise
      "Verified · number hidden".
    - Your own screens show the last 3, from `Me.phoneMaskedOwn` (O15).
    - The full number only on E1/E2 (CLAUDE.md rule 9).
13. **Money:**
    - Every amount comes from the API in santim (`entryFeeSantim`, `ladderSantim`, `maxSpendSantim`). Never hard-code
      10, 168 or the ladder.
    - "Max ETB 168" is `maxSpendSantim`.
    - No refund to telebirr, ever (O1). No refund when nobody bids (O7).
    - A cancelled drop refunds to the DROP balance.
    - A postponed drop keeps the entry (O6): "Moved to Fri 8:00 PM · your entry carries over".
14. **A slow bid on 3G:**
    - Keep "Placing bid…" until about `config.bid.decisionCeilingMs` + 1 s.
    - Then show "Still checking your bid…" and retry with the same key.
    - Say "not charged" only after a definite refusal (O26).
15. **Claim:**
    - A phone-login winner types their full name (3–60 letters, Ethiopic or Latin), and can change the name and phone
      until delivery is agreed (`Claim.detailsEditable`).
    - A telebirr KYC name (phase 2) is read-only (O16).
16. **Winners and share:**
    - No "search by phone" (O23).
    - The share link carries no sharer name; "Selam_42 shared this with you" appears only in our in-app preview
      (O25).
17. **The canvas contradicts itself in 5 places** (O41; to be fixed on the canvas). Until then follow
    `05-design-system.md`:
    - the WalletChip "+" is mint;
    - the active tab is indigo with the mint indicator;
    - the Claim smart button is yellow-accented (winners colour);
    - the story's phase line uses the real resets (Hot → 1:00);
    - there are 4 tabs (Home · Drops · Winners · Me).
18. **Copy:**
    - The handoff's "new copy" and "suggested" lines are used as written.
    - Every line about money, entry fees or refunds is drafted in en + am in
      [docs/v2/money-copy.md](../v2/money-copy.md) and ships only once the owner approves it.
    - Never use: bet, chance, luck, jackpot, win big.

## 3. In the code
- **Tokens:** `packages/ui/tokens.css`, from `docs/handoff/tokens/tokens.css` (F21). V1 names stay as aliases until
  F36.
- **Copy:** `packages/i18n/src/messages/<namespace>/{en,am}.json`, using the handoff's namespaces (F21).
- **Components:** the V2 kit in `packages/ui` (F24). A component only one feature uses lives in that feature's
  `components/` folder.
- **Client-only state:** zustand stores (ADR-F11). Server state stays in TanStack Query.
- **Screen checks:** `checkScreen()` in e2e on every state, in en and am at 360 × 800 (F20c). It replaces Storybook (removed by F38).
