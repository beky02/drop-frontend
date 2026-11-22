---
id: F05d
title: "Follow-up to F05c: bound the wait for a token — session and live client"
status: done # todo → in_progress → planned → verifying → done | blocked
depends_on: [F02e, F05c]
frames: []
touches_money: true # true → money-reviewer (what becomes of a join or bid whose refresh got no answer)
touches_live: true # true → live-clock-reviewer (the ticket attempt's deadline)
touches_ui: false # true → design-match + a11y-i18n (existing states only)
touches_api: true # true → contract-keeper (the contract's refresh rules)
touches_security: true # true → security-reviewer (refresh tokens, sign-in)
---
# F05d — Bound the wait for a token

**Design frames:** — (existing states: G1, G3, the sign-in error, C10)  
**Depends on:** F02e (identity rules), F05c (teardown aborts; on `task/F05c-live-close` until it merges)  
**Read first:** CLAUDE.md, contracts/openapi.yaml (Sessions; `POST /auth/refresh`, `POST /auth/telebirr`,
`POST /live/ticket`), `apps/miniapp/src/lib/session.ts`, `packages/live/src/client.ts` (`connect`),
docs/tasks/F05c/report.md (L3, P2), docs/tasks/F02b/plan.md (the refresh rules)

## Goal
Every API request waits for the session's sign-in or refresh, and neither has a timeout. One that never answers
freezes the app: every screen loads for ever, "Try again" stays busy and the live room sits on `connecting` with no
retry. One that answers after 10 s makes the live client drop its ticket and show `offline`. After this task the wait
always ends, a slow token is not mistaken for a dead network, and a refresh token is never sent twice when the
contract says it may have been used.

## Scope
- The session bounds the refresh and the sign-in.
- A refresh token that may have been used is never sent again, reloads included (the contract's Sessions rule).
- The live client's 10 s ticket timeout doesn't run out while the session works on a token.
- The package and app docs say so.

Out (do not build here):
- A timeout for every other API request (F01b's follow-up).
- The automatic retry after a refresh's 429/503 `Retry-After` (F04's follow-up).
- The telebirr bridge itself (F02b's follow-up "telebirr bridge names").

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. A `POST /auth/refresh`, `POST /auth/telebirr` or telebirr `getAuthCode()` that never answers ends within its
   bound (plan H1, H2). No request waits after that, a failed sign-in shows the existing error screen, and
   "Try again" works.
2. After a refresh got no answer, or one the contract says may have used the token, that token is never sent again,
   also after a reload. The next 401 signs in with a new telebirr code. A 429 `RATE_LIMITED` or 503 `INTERNAL` with
   `Retry-After` keeps the token.
3. A token that takes 13 s (sign-in) or 12 s (refresh after the ticket's 401) connects when it arrives: no
   `offline`, one ticket with that token. A ticket request with no answer on the network is still abandoned after
   10 s. A session that never answers no longer leaves `connecting` for ever.
4. F02d D9, F02e E6 and F05c hold: no waiting request, a join included, goes out with the next identity's token,
   and teardown still aborts and leaves no timer.
5. The existing suites pass unchanged, except the two session tests that assert F02b's superseded refresh rule
   (named in the plan). `pnpm verify` passes; size-limit within budget (figure recorded).

## Notes
- 2026-11-22: created from F05c's review (L3, P2). Built on `task/F05c-live-close`.
- **2026-11-22, blocked: do not merge.** The review failed (report.md, "Review findings"). Two money blockers also
  exist on main `f791860`. Waiting for the user: fix main first as its own task, or inside F05d. The "defer login"
  decision is to be put to the user again, because its cost was understated at the plan gate.
- **2026-11-22, later: merged into local main at the user's request, still blocked.** This replaces "do not merge"
  above and in report.md. On the merged code M1 and M2 don't reproduce (F04c, F04d): one order, one charge. The other
  findings are not fixed, so acceptance criteria 2 and 3 are still not met. Seen on the merge, and not on main
  before it: one failed refresh signs in through telebirr again and resets the screen (L3), and ten failed
  refreshes make ten sign-ins (SEC3). Settle "defer login" with the user before the live room ships (F06).
- **2026-11-22, after F05e (status corrected, still blocked; true once F05e's branch is merged):** criteria 1, 2 and 4
  are met, 5 is re-decided. **3 is not met (L1)**, and the user hasn't accepted L3. SEC3, C1, SEC6, S1, S2 and S4 are
  fixed. M3 and M4 were fixed by F04c, so the note above that called them open was wrong. What is left is F05f.
- **2026-11-22, done (resolved by F05e and F05f; true once F05f's branch is merged):** criterion 3 is met (L1 fixed),
  5 was re-decided. The user accepted L3, SEC4, C4 and CK1 as they are. See docs/tasks/F05f/report.md.
