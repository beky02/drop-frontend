---
id: F99
title: "How it works, Fairness and Help on desktop (the owner, 8 Dec 2026, lane B): a sticky side menu and an 820 px article, no new API"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: B
depends_on: [] # main 33484557 (F97 merged); lane A runs F98 (desktop loading) at the same time
frames: ["Desktop · How it works (guest, signed in)", "Desktop · Fairness (guest, signed in)", "Desktop · Help & support (guest, signed in)"]
touches_money: true # the cost chart's figures and every ETB number on How it works and Fairness come from /config
touches_live: false
touches_ui: true
touches_api: false # today's /config (defaultDrop, flags, support.chatUrl) and, for "See a real bid log", /winners' first row
touches_security: true # telegramHref builds the Telegram card's href from /config support.chatUrl (F99 plan D6)
owns:
  - docs/tasks/F99/**
  - apps/miniapp/src/features/how/** # the desktop How it works over the phone page
  - apps/miniapp/src/features/fairness/**
  - apps/miniapp/src/features/help/** # the desktop Help; the report sheet and support links stay as they are
  - "apps/miniapp/src/features/info-desktop/**: new, the shared side menu + article layout, if a shared place is cleaner"
  - "apps/miniapp/src/shell/desktop-pages.ts: ONLY appending `/how-it-works`, `/fairness` and `/help` (lane A's F98 owns the rest of shell/)"
  - "packages/i18n/src/messages/{howItWorks,fairness,help}/**: new desktop keys only"
  - e2e/desktop*.spec.ts # a new desktop-info spec file, not the ones lane A edits
  - e2e/how*.spec.ts
  - e2e/fairness*.spec.ts
  - e2e/help*.spec.ts
---
# F99 — How it works, Fairness and Help on desktop

**Read first:**
- **The boards:** `docs/tasks/F99/design/DkInfo.dc.html`, from the owner's "Desktop · English (1440 px)" page.
- **Rendered images,** 1440 px wide: `DeskHowGuestEN.png`, `DeskHowEN.png`, `DeskFairGuestEN.png`, `DeskFairEN.png`,
  `DeskHelpGuestEN.png` and `DeskHelpEN.png`, with the am versions without `EN`.
- **The owner's handover:** `docs/tasks/F100/design/handover.md`, the How it works and Fairness parts. Help follows its
  board.
- **The phone pages it widens:** `features/how/how-screen.tsx` (its numbers from `useDefaultDrop`),
  `features/fairness/fairness-screen.tsx`, and `features/help/help-screen.tsx` with `faq.ts` and `support-links.ts`.
- **What desktop already has:** F93's breakpoints, guest top bar and footer; F94's signed-in top bar and
  `shell/desktop-pages.ts`.
- CLAUDE.md rules 3, 8 and 12 (phase 1: top-ups and safer play hidden by `/config` flags).

## Goal
At 1024 px and wider, the three help pages get the owner's desktop layout: a sticky 260 px side menu (How it works ·
Fairness · Help & support, the active row ink) beside an article up to 820 px wide, under the top bar and above the
footer. The owner (8 Dec): "since the how it works and Fairness … does not call api, this task should not take too much
time". No new reads.

## Scope
1. **The shared layout:**
   - the side menu, sticky, stopping before the footer; each row a link, the active one `aria-current="page"`;
   - the article column;
   - the guest or signed-in top bar, by the session (F93 / F94).
   - Append the three routes to `DESKTOP_PAGES` as `"everyone"`. Append only: lane A's F98 is changing the shell at the
     same time. Whoever merges second rebases and keeps both.
2. **How it works:**
   - the title and intro;
   - the 4 step cards (2 × 2);
   - the cost chart, "What it can cost you, at most": 11 bars, Entry then the running totals, with the value above and
     "Entry" / "+N" below, heights proportional, the last bar mint, and the legend;
   - the "Try it free first" card with the soft "Start a free practice" (the practice flow).
   - **Every number comes from `/config` `defaultDrop`** (entry fee, ladder, max spend, the phases' reset times), as
     the phone page does today. Nothing is hard-coded. The chart has a text version for screen readers ("After N bids
     you've spent ETB X in total.").
3. **Fairness:** the title and intro, the 6 rule cards (2 × 3), and "See a real bid log ›". The link opens the latest
   settled drop's public result, from `GET /winners`' first row; it is hidden when there is none.
4. **Help & support:**
   - the title and intro;
   - the FAQ as an accordion (one open at a time, keyboard and `aria-expanded`), from the phone's `faq.ts`;
   - the Telegram card, shown under the phone's rule (only with a t.me / telegram.me `support.chatUrl`).
5. **Hover and keyboard:** links underline, cards lift where the board draws them, and the pointer cursor.
6. **Below 1024 px:** the phone pages, centred at 480 px from 600 px, unchanged below 600 px. The handover's "side menu
   becomes 3 chips" on narrow screens is out: the phone pages keep their own navigation.

Out:
- Winners (F100, waiting on the owner's stats-row answer and drop-backend);
- the backend's fairness promises (drop-backend's PM checks them; F100's discussion);
- the public result page on desktop (no board yet).

## Acceptance criteria
1. All six boards are matched at 1440, 1280 and 1024 px, guest and signed in, in en and am. `checkScreen()` passes, and
   no Amharic clips at 1024 px.
2. The chart's bars, labels and the max come from `defaultDrop`. A unit test changes the ladder and the chart follows,
   and the text version reads the right total.
3. **Phase-1 copy holds:**
   - nothing promises telebirr top-ups while `flags.topup` is off;
   - the Limits card and the FAQ's break answer follow `flags.saferPlay` as the phone pages do.
   - Unit tests cover both flag states.
4. The side menu is sticky, marks the active page, and links between the three. The FAQ accordion works by keyboard.
5. "See a real bid log" opens the latest result, and is hidden with no winners.
6. At 768 and 360 px the three phone pages are unchanged (their existing screens pass untouched).
7. Every route stays under the 300 KB gate.
8. `pnpm verify` is green.

## Decided (8 Dec 2026, the PM)
- **No `GET /v1/config/game`.** The handover names it, but `/config` `defaultDrop` already has the entry fee, the
  ladder, the max spend and the phases. The phone How it works already reads it (F34b), and money stays santim,
  formatted with `formatEtb()`.
- **Phase 1 wins over the board's copy.** The board's "you top up with telebirr", "How do I pay? … top up with
  telebirr" and "Limits you control" assume top-ups and safer play. They follow the same `/config` flags as the phone
  pages and reuse the phone's approved phase-1 keys. A string that's new on the board is copied from the board in en and
  am (am literally). Money copy that isn't on the board or already approved: stop and ask the PM.
- **The designer's strings zip isn't in the repo.** Use the board's text, and the phone keys where they match.

## Notes
- **Size:** M (three static-ish pages sharing one layout).
- **Reviewers:** spec-verifier, quality-reviewer, design-match and money-reviewer (the chart's figures).
- **No smoke step needed.**
- Lane B. Merge yourself into local main when green (never push). If F98 merged first, rebase on main and keep its
  shell changes.
