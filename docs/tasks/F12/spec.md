---
id: F12
title: "Hardening"
status: in_progress # its first part (the combined re-review) started 29 Nov 2026, lane A; devices and UAT after F11 · todo → in_progress → planned → verifying → done | blocked
depends_on: [F01, F02, F03, F04, F05, F06, F07, F08, F09, F10, F11, F13, F14]
frames: ["all"]
touches_money: true # true → money-reviewer
touches_live: true # true → live-clock-reviewer
touches_ui: true # true → design-match + a11y-i18n
touches_api: true # true → contract-keeper
touches_security: true # true → security-reviewer
---
> **29 Nov 2026, split at the plan (the PM):** F12 is the parent of [F12a](../F12a/spec.md) (the combined re-review of
> BACKLOG §1, now, lane A), [F12b](../F12b/spec.md) (devices, telebirr UAT, the real-backend journeys; after F11) and
> [F12c](../F12c/spec.md) (the re-review's MAJOR-only rows, after F12a). F36 covered axe, TODO(am), reduced motion,
> the size-limit and the nginx `try_files` config.
>
> **25 Nov 2026 (V2 plan):** after F36: its non-device parts are in F36, the device and real-backend runs stay here.

# F12 — Hardening

**Design frames:** all  
**Depends on:** all  
**Read first:** CLAUDE.md, docs/design/design-spec.md, docs/tdd.md §0/§6/§9, contracts/

## Scope
- Low-end Android profiling (throttled 4× CPU, slow 3G): first load < 300 KB gz, TTI < 4 s, live room input-to-spinner < 100 ms.
- a11y audit (axe + manual screen-reader pass of the live room), reduced motion.
- Amharic copy review pass (remove all TODO(am)); English review.
- Full e2e journeys against a local drop-backend (not mocks): join → top-up → bid → win → claim; a spectator who joins while live (ADR-F10); cancelled drop refunds. Paid bids only (ADR-F09). F06h's mock journey is the template.
- telebirr UAT app run on real devices; nginx config for `out/` with `try_files $uri $uri.html $uri/ =404`.

## Acceptance criteria
1. Budgets met (size-limit + Lighthouse CI report attached).
2. Zero axe violations; no TODO(am) left.
3. E2E green against the real backend.

## Notes
- From F02e's review (22 Nov 2026): a hand-over remounts the route under `SessionGate` (keyed on the session's
  identity), and focus falls to `body`. Move it to the route's heading after the remount.
- From F02e's review (SEC-E2): `LocaleSync`'s `useChangeLocale` callbacks sit above `SessionGate`. A previous
  identity's language PATCH that answers after a hand-over can set the screen's language until the next `/me`
  change. Ignore answers whose identity is no longer the session's (language only, no data).
- From F05c's review (22 Nov 2026): serve the API over HTTP/2, because an aborted ticket request costs a new TLS
  handshake on HTTP/1.1. On real devices, check that the WebView honours the abort of a ticket request, its re-send
  after a 401 included (tested here in Node and jsdom; the reviewer also tried headless Chromium).
- From F05d (22 Nov 2026): on real devices, check the session's bounds (`SESSION_TIMING`) while telebirr's permission
  prompt covers the WebView: timers may be paused or late, and 60 s must be enough to answer it.
- From F05e (22 Nov 2026), what F05d's review left for a device or production:
  - SEC5 (C6, SEC8): whether telebirr restores or duplicates the document. One restored with an old refresh token in
    memory sends a used token, which revokes the session: compare with storage before the send if it does.
  - L4, N2, SEC7: frozen timers, and "Try again" opening a second telebirr prompt while the first is still up after
    its 60 s. Also whether `getAuthCode()` prompts at all for a user who consented before: a spent refresh token's
    sign-in runs by itself, over a live room.
  - C7: automatic sign-ins behind carrier NAT against `POST /auth/telebirr`'s per-IP limit (3 in 15 minutes per app).
  - `performance.now()` may stand still while the phone sleeps: the sign-in limit's window then lasts longer.
