# F05e — report

## Review brief

- **Diff:** `git diff main...HEAD`. The finding ids (C1, L1, SEC4…) are those of `docs/tasks/F05d/report.md`; plan.md
  has every one's triage.
- **The user's decisions (plan gate):** a spent token's sign-in hands over when telebirr has answered (G1 A), 3
  automatic sign-ins in 15 minutes and then the sign-in error (G2), 20 s idle in all for a ticket (X2), contract 0.5.0.
- **Session (`apps/miniapp/src/lib/session.ts`):** one guard for a session (C1), "not used" by status, code and media
  type with no resend before `Retry-After` (SEC6, C4), no sign-in for a 401 already on its way (SEC4), G1 and G2.
- **Live (`packages/live/src/client.ts`):** the ticket's timeout steps each second, skipping session work (L1, L2).
- **Money:** no money file changed. `features/topup/refresh-handover.test.tsx` covers one order and one charge.
- **Risk:** the identity now changes later, so a tap, a create or a 401 can land during the sign-in while the old
  identity is still current; a token replayed or stored; a socket or cache that outlives the hand-over; timers.
- **Not done:** the same-person "no reset", token reuse, a sync, F04e, F06's screens, SEC5 (F12).

## Self-review

- **Server is right:** nothing optimistic. During the deferred sign-in the screen shows what the server last said,
  requests wait, and the hand-over removes the user's queries rather than patching them.
- **Money:** no amount, fee or money file touched. Test amounts are integer santim.
- **Clock:** no countdown or clock maths. The limit and `Retry-After` use `performance.now()`, the ticket counts steps.
- **Idempotency:** no key is created. The money tests assert one key per join through the hand-over.
- **New values:** `refreshNotBefore` is read only in `renew`, `failedRenewals` only in `fetch`, `autoSignIns` only in
  `mayAutoSignIn`. Every reader of `status` was grepped: none needs `signing-in` to see a hand-over.
- **Async tests:** they wait for the request, the code's ask or the identity they assert on; timeouts are literals.
- **Static export and boundaries:** client-only. No import, dependency, route or config changed.
- **Privacy:** no token or code is logged. A bad 2xx is never stored.
- **Copy and screens:** none added. The limit shows the existing sign-in error.
- **Docs:** the four lists of hand-over triggers, the live README, the plan's files and test names match the code.
