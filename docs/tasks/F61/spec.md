---
id: F61
title: "Terms and Privacy pages in the mini-app (/legal/terms, /legal/privacy, en and am), open without signing in"
status: blocked # waits for the owner's text (en and am)
lane: A # or whichever lane is free once the text arrives
depends_on: []
frames: []
touches_money: false
touches_live: false
touches_ui: true # two reading pages
touches_api: false
touches_security: false
owns:
  - apps/miniapp/app/legal/** # the two routes (static export: query params, no dynamic segments)
  - apps/miniapp/src/features/legal/**
  - apps/miniapp/content/legal/** # the owner's text, as given
  - apps/miniapp/src/lib/session-gate.tsx # /legal/* in the open list (if F60 has merged)
  - apps/miniapp/src/lib/routes* # the route rows
  - e2e/legal*.spec.ts
  - docs/tasks/F61/**
---
# F61 — Terms and Privacy pages

**Read first:** `/config`'s `consent` (`currentVersion`, `termsUrl`, `privacyUrl` per locale); drop-backend's
`render.yaml` (`TERMS_URL_EN/AM`, `PRIVACY_URL_EN/AM` → `https://drop-frontend-gamma.vercel.app/legal/{terms,privacy}?lang=…`);
`features/auth/components/legal-line.tsx` and Me's footer (where the links are); CLAUDE.md rule 8 (Amharic body text
≥ 13 px, line height ≥ 1.5); F60's spec (the open routes).

## Goal
The owner, 3 Dec 2026: "Yes, host them here". The Terms and Privacy links on Welcome, log in, sign up and Me open the
404 page today: `/config` points to `/legal/terms` and `/legal/privacy` on the mini-app's own host, and those routes
don't exist. Hosting them at exactly those URLs needs no change on drop-backend.

## Scope
1. Two routes: `/legal/terms?lang=en|am` and `/legal/privacy?lang=en|am` (static export: one page each, the language
   from the query read inside `<Suspense>`). With no `lang`, use the saved locale, else `en`.
2. **The text is the owner's, word for word**, in English and Amharic: `apps/miniapp/content/legal/` (the format is the
   plan's choice). Never write, summarise or "improve" legal text (CLAUDE.md: don't invent product rules or copy). Paste
   the Amharic as given, never through `\u` escapes, and check the echo character by character.
3. Each page shows its title, the version or date the owner gives (it should match `/config`'s
   `consent.currentVersion`, today `2026-11-19`; if it doesn't, the plan asks the owner), the text, and a Back that
   returns to where the user came from (Welcome, log in, sign up, Me), falling back to Welcome.
4. **Open without signing in**, before and after F60: if F60 has merged, `/legal/*` joins its open list. The pages
   make no API call except the language and `/config` the app already holds.
5. Readable on 360 × 800 in both languages: headings, paragraphs, lists; Amharic ≥ 13 px with line height ≥ 1.5;
   `checkScreen()` on both pages in en and am.

Out:
- Writing or translating the text (the owner's, through their lawyer or translator).
- Changing the consent flow or `consent.currentVersion` (drop-backend's).

## Acceptance criteria
1. The four URLs `/config` serves open the right page and language, signed out and signed in (e2e); the links on
   Welcome, log in, sign up and Me reach them.
2. The text on each page matches the owner's file exactly (a test compares the rendered text with the source).
3. `checkScreen()` passes in en and am; `pnpm verify` green; no BLOCKER or MAJOR open. Reviewers: spec, quality,
   design-match.

## Notes
- Size S (~1 h) once the text is in.
- **Blocked:** waiting for the owner's Terms and Privacy text in English and Amharic (the PM asked on 3 Dec 2026).
