---
id: F39
title: "Release gaps: no cut-off text, the web server's security headers, the states against the States board"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
depends_on: [F36]
lane: B # the PM, 29 Nov 2026 (the owner: mini-app first, "yes, start it")
backend: []
owns:
  - e2e/check-screen.ts
  - e2e/check-screen.spec.ts
  - deploy/nginx/miniapp.conf
  - packages/ui/src/kit/empty-state/** # and the kit's error and loading state pieces it finds
  - apps/miniapp/src/components/** # the shared state wrappers only (generic error, offline, loading)
  - the screens' state calls only, where the States board or the new check needs a change (list them in plan.md)
  - docs/tasks/F39/**
frames: ["States"]
touches_money: false
touches_live: false
touches_ui: true
touches_api: false
touches_security: true # the CSP and security headers
---
# F39 — Release gaps: no cut-off text, security headers, the States board

**Design frames:** States (`docs/design/frames/States.dc.html`)  
**Depends on:** F36 (the acceptance pass that found these)  
**Read first:** docs/tasks/F36/report.md ("For the PM", §8's box, SEC1, D2); docs/handoff/06-acceptance.md §8;
docs/design/design-spec.md (corrections); `deploy/nginx/miniapp.conf`; CLAUDE.md rules 1, 8, 10.

## Goal
The mini-app passes the three acceptance boxes F36 couldn't prove, so it can be released: no text is cut off and no
label runs past two lines in en or am at 360 × 800; the static site is served with a CSP and the usual security
headers; and the error, empty, offline and loading states match the States board.

## Scope
- **`checkScreen()`'s next edit (06-acceptance §8):** fail a screen when visible text is cut off (`scrollWidth` or
  `scrollHeight` past its box with `overflow: hidden`, an ellipsis on a label, a clipped button label) or a button,
  chip, tab or nav label wraps past two lines; en and am. Fix every screen it flags (layout only, no copy change; a
  label that can't fit without new copy goes to the PM).
- **Security headers (F36 SEC1):** `deploy/nginx/miniapp.conf` serves `out/` with a Content-Security-Policy that
  allows only what the app loads (self, the API and gateway origins from config, `wss:` for the live socket, images
  from the API's image host), plus `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, and
  `frame-ancestors` for the telebirr WebView as TDD §8 says; a test that reads the config and checks each header.
  If a needed origin isn't known (the image host, telebirr's frame origin), ask the PM rather than guess.
- **The States board (F36 D2):** the shared error, empty, offline and loading states against `States.dc.html`:
  spacing, type, icon, button, copy placement, in en and am; the screens keep their own copy.

Out (do not build here):
- The `?id=` fallback's removal and the shared busy-503 helper (after F12's re-review merges).
- Any new copy (ask the PM); the admin app (on hold).

## Acceptance criteria
1. `check-screen.spec.ts`: a cut-off label, an ellipsis and a three-line button fail the check (red), a fitting one
   passes; every `checkScreen()` state in en and am passes with the new check.
2. The nginx config test passes; the headers are listed in report.md with why each origin is allowed.
3. The States board's states: `checkScreen()` screenshots en + am at 360×800 in report.md; design-match passes.
4. Gate output (plan §4): `pnpm verify` green, sizes unchanged or smaller.
