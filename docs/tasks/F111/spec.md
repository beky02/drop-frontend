---
id: F111
title: "Terms and Privacy, phone and desktop (the owner's final design, 10 Dec 2026): phone row 13, Desktop rows 1 and 5"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: B # after F109
depends_on: [F109]
frames: ["Final · Terms", "Final · Privacy", "Desktop · Terms", "Desktop · Privacy", "Desktop · Terms · guest", "Desktop · Privacy · guest"]
touches_money: false
touches_live: false
touches_ui: true
touches_api: false # the legal texts as today (config's termsUrl/privacyUrl, the markdown renderer)
touches_security: false
owns:
  - docs/tasks/F111/**
  - apps/miniapp/src/features/legal/**
  - "packages/i18n/src/messages/legal strings, wherever today's legal screen keeps them: new labels from the boards"
  - "apps/miniapp/src/shell/desktop-pages.ts: appending `/legal/terms` and `/legal/privacy` only"
  - e2e/legal*.spec.ts
  - e2e/desktop-legal*.spec.ts
---
# F111 — Terms and Privacy, phone and desktop

**Read first:** `docs/tasks/F111/design/` — `V3Legal.dc.html` (phone) and `DkLegal.dc.html` (desktop, `page` = terms |
privacy, `guest`), the `FinTerms`, `FinPrivacy`, `DeskTerms*` and `DeskPrivacy*` wrappers and PNGs (EN and Amharic);
the canvas note "Row 13 · … Terms and Privacy: one layout with a Terms | Privacy switch"; today's `features/legal/`
(`legal-screen.tsx`, `markdown.tsx`); F93's guest top bar and F97's signed-in one, F101's info-page side menu.

## Goal
One legal layout for both pages: on the phone, the Terms | Privacy switch over numbered sections; on desktop (1024 px
and wider, guest and signed in), the side menu (Terms · Privacy · Help & support), H1, the subtitle, "Last updated", the
numbered sections in one card, and the Telegram card.

## Scope
1. The layout, the switch (phone) or side menu (desktop), numbered section headings and the Telegram card
   (`support.chatUrl`, hidden when null), in en and am.
2. **The text stays today's.** The boards' plain-language sections are the designer's draft ("legal team to confirm the
   final text"), and section 3 speaks of telebirr top-ups that phase 1 doesn't have. Render today's legal content in the
   new layout; the board's wording comes only when the owner (and legal) approve it.
3. "Last updated" from today's content if it carries a date; otherwise not drawn.

## Acceptance criteria
1. Boards matched at 360 px and at 1440/1024 px (guest and signed in), in en and am. `checkScreen()` passes.
2. The switch and the side menu move between `/legal/terms` and `/legal/privacy` (static export: no dynamic segments).
3. Every route under the 300 kB gate; past it, stop and tell the PM.
4. **Gate:** `pnpm check-changed`, the touched Vitest files, `pnpm build:mock`, the legal and desktop e2e, `pnpm size`.

## Decided (the PM, 10 Dec 2026)
- Layout from the boards; the legal text unchanged until the owner and legal approve the board's wording.

## Notes
- **Size:** S–M. **Reviewers:** spec-verifier, quality-reviewer, design-match.
- Merge yourself into local main when green (never push).
