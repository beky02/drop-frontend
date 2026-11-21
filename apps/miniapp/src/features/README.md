# Mini-app features

One folder per area, added by the task that builds it (KICKOFF §3): `home`, `drop`, `join`, `topup`, `live`, `result`, `claim`, `wallet`, `settings`, `practice`.

A feature composes `@drop/api` hooks, `@drop/live` and `@drop/ui` components; it never calls `fetch` itself. Pieces two
features share live in `src/components/` (`DropBadge`, `GenericError`) and `src/lib/` (`useSettledSession`).

| Feature | Task | What |
| --- | --- | --- |
| `locale/` | F02b | `LocaleSync` (the locale follows `/me`; a choice made before consent is sent right after it) and `useChangeLocale()` (`PATCH /me/preferences`; local before consent) |
| `welcome/` | F02c | A1 (`WelcomeScreen`) and `useAcceptConsent()` (`POST /me/consent` with `CONSENT_VERSION`, one key per acceptance until a definitive answer, `markConsented()` on the `204`). Consent routing itself is `SessionGate`'s (`src/lib/session-gate.tsx`); `CONSENT_REQUIRED` from any request → A1 is the app QueryClient's (`src/lib/query-client.ts`) |
| `home/` | F04a | A2 Home (`HomeScreen`): the header chips (`GET /wallet`), the three tabs (`dropsQuery`, keyed by tab and session; nothing fetched before the session settles), a `DropCard` per drop whose action is a link (`cardAction`: live room, waiting room, detail or result), the time badge (`DropBadge`: dates in Addis, no countdown — F04 plan Q1), recent winners from the Results answer, `BottomNav`; G1, G2 with `useDropAlerts()` (`PATCH /me/preferences {newDropAlerts:true}`, a 429 resent with the same key), G3, the generic error |
| `drop/` | F04b | A3 Detail (`DetailRoute` → `DropDetailScreen`, `/drop?id=`): `dropQuery` once the session settles (G1, G3, "not available", the generic error), the content from the API (`DetailContent`: photo, stats, specs, `FeeTable`, phases, rules), the pinned bar by state (`detailCta`: join at its price, "Joining opens …", the waiting room, postponed, outside telebirr; G5 for live/paused or a `JOIN_CLOSED` answer; ended → its result), Share (`useShareDrop`: Web Share, else copy). Owns the join flow's state (`JoinView`) so the join's lock and key outlive its sheet |
| `join/` | F04b | A4, A4b and the Joined sheet as one `Sheet` (`JoinSheet`, one step each); `useJoin` (`POST /drops/{id}/registrations`: one key per join, kept in `sessionStorage` by drop id through INSUFFICIENT_FUNDS, unknown outcomes and the top-up, resent once on NETWORK and on a ≤ 10 s 429, invalidating wallet, lists and drop); `viewAfterJoinError` (design-spec §6); `presetFor` (A4b's shortfall → 50/100/200); `useSmsReminders` |
| `topup/` | F04b | The top-up stub (`runTopup`, `useTopup`): `POST /wallet/topups` with its own key → `bridge.pay(telebirrPayload)` → poll `GET /wallet/topups/{id}` (1 s × 60; once after a cancel). F07 builds B2–B4, `BALANCE_CAP`'s message and the return path after a reload on it |
