# F04c — report

## Review brief
- **Diff:** `git diff main...HEAD`. It fixes main's money bugs (a join charged to the next identity, two top-up orders).
- **K1** `lib/acting-as.ts` and the six writes: the tap's identity is in the variables, checked before every send.
- **K2, K3** `features/topup/{use-topup,pending-topup}.ts`: one top-up at a time; the action stores the order before
  telebirr's sheet and releases it by the server's answer.
- **K4** `features/drop/detail-screen.tsx` › `topUpAndJoin`: `here()` after each await.
- **K5** `features/join/{use-join,join-view}.ts`: a 401/403 keeps the key; an unknown outcome is never shown refused.
- **Where the risk is:** a release or a continuation that allows a second payable order or join; a lock that never opens.
- **The user's decisions:** "Approve plan" with its three visible changes; "Fix on 0.5.0" (no contract sync here).
- **Not done:** B2–B4, app restart / second WebView (F07), bids (F06), refresh rules (F05d, blocked).
- **Don't trust the break list below: write your own.**

## Self-review
- **Server is right:** nothing optimistic; the balance and "Joined" still come from refetches. A 401 or a 403 after an
  unanswered attempt is shown as unknown.
- **Money:** no amount, fee or formatting code changed. Santim pass through as they came.
- **Clock and live:** not touched. `Date.now()` in `runTopup` is the existing polling deadline.
- **Idempotency:** keys are created where they were. Resends and "Try again" reuse the variables (key and identity).
  Asserted on the headers sent (J3, J4, T2).
- **New values:** `acting` goes to every write (grepped `POST(`/`PATCH(`: six, plus the session's own auth calls and
  the live ticket, which aren't user actions). `topup.running` replaces `topup.isPending` in the one busy state.
- **Async tests:** "nothing was sent" is asserted after the held request was released or the mutation settled.
- **Static export:** no route, config or build change.
- **Boundaries and privacy:** nothing new is logged or persisted. The kept order is still an id and an amount.
- **Copy and screens:** no string and no new state.
- **Docs:** the false claims in F02e, F04b, frontend-patterns and `query-client.ts` are corrected; F06 and F07 noted.
