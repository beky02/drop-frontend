# Mini-app features

One folder per area, added by the task that builds it (KICKOFF §3): `home`, `drop`, `join`, `topup`, `live`, `result`, `claim`, `wallet`, `settings`, `practice`.

A feature composes `@drop/api` hooks, `@drop/live` and `@drop/ui` components; it never calls `fetch` itself.

| Feature | Task | What |
| --- | --- | --- |
| `locale/` | F02b | `LocaleSync` (the locale follows `/me`; a choice made before consent is sent right after it) and `useChangeLocale()` (`PATCH /me/preferences`; local before consent) |
| `welcome/` | F02c | A1 (`WelcomeScreen`) and `useAcceptConsent()` (`POST /me/consent` with `CONSENT_VERSION`, one key per acceptance until a definitive answer, `markConsented()` on the `204`). Consent routing itself is `SessionGate`'s (`src/lib/session-gate.tsx`); `CONSENT_REQUIRED` from any request → A1 is the app QueryClient's (`src/lib/query-client.ts`) |
| `home/` | F04a | A2 Home (`HomeScreen`): the header chips (`GET /wallet`), the three tabs (`dropsQuery`, keyed by tab and session; nothing fetched before the session settles), a `DropCard` per drop whose action is a link (`cardAction`: live room, waiting room, detail or result), the time badge (`DropBadge`: dates in Addis, no countdown — F04 plan Q1), recent winners from the Results answer, `BottomNav`; G1, G2 with `useDropAlerts()` (`PATCH /me/preferences {newDropAlerts:true}`, a 429 resent with the same key), G3, the generic error |
