# F57b report: API calls, the owner's brave pass

## Review brief
- **Lifetimes** (`packages/api/src/queries/*`): `/me` and `/wallet` 5 min (inside drops the socket's `you`, F57),
  `/winners` 10 min, the drop lists 60 s, `/drops/{id}` 10 min, `/me/drops` 2 min, the ledger 5 min, the inbox 2 min
  (and marked stale when the bell's count changes, `shell/use-shell-data.ts`), `/awards/{id}` 2 min.
- **The return rule** (`lib/query-client.ts` `returnRule`): TanStack's focus listener reports a return only after 30 s
  away; hidden, intervals pause as before. Home's cards keep following through a hide under 30 s
  (`features/drops/live-slots.tsx`).
- **`/config`** (the owner's "Decided"): 5 min, never on a return, no interval; a `FLAG_OFF` or `CONSENT_REQUIRED`
  answer marks it stale (the app's query client).
- **Write answers for `/me`** (`writeSavedPreferences`, `PREFERENCES_SCOPE`): Me's switches, the language, the Home
  checklist and the SMS reminders write the `PATCH`'s saved preferences into `/me`; one at a time; an answer after a
  hand-over writes nothing; a refusal or unknown outcome reads `/me` as before.
- **By-code seeds the drop** (`lib/use-drop-id.ts`, `dropByCodeQuery`): the lookup waits for the settled session, sends
  its token (the contract: "the token is optional") and its answer seeds `/drops/{id}` for that session.
- **No claim poll** (the owner: "On open only"; `features/claim/claim-route.tsx`): read on open and on a return past
  its 2 min. F36's timeline test now says the change shows the next time the page opens.
- **Where the risk is:** money (5-minute wallet and `/me`: every write invalidates or writes the server's answer);
  the claim timeline no longer moving while open (the owner's decision); by-code with a token (the session's key).
- **Split:** the join in ≤ 2 calls is F57c (plan D1). Outside `owns`: live-slots, home-data's checklist write,
  claim-route and claim-view, the `session` passed to `useDropId` in drop-detail and claim-route.

## Automated gate
| check | command | result |
|---|---|---|
| unit + lint + types + golden + i18n | `pnpm check` | PASS (one Prettier warning on a test, fixed) |
| e2e, every static spec | `playwright test --project=static` | first run 923 passed, 70 failed: the e2e helpers held or failed the drop's own read, which by-code now replaces (fixed: they hold or fail its first read, by its code; the room's stuck state waits for its ladder); the seven affected specs after: 237/237 |
| call budget | `playwright test --project=static e2e/api-calls.spec.ts` | 12/12 |
| live build, size | `pnpm build`, `pnpm size` | PASS; the largest route 286.07 kB (F57: 285.62 kB) |

## Call budget (AC 1): the mock journeys
| journey | before F57 | F57 | F57b | target |
|---|---|---|---|---|
| (a) cold start → Home, signed in | 9 | 9 | 9 | the reads Home shows, once |
| (b) Home → Drops → Winners → Me → Home | 9 | 2 | 2 (G3's winners key, a ticket) | 0 within lifetimes |
| (c) Detail → join → You're in → waiting room | 20 | 15 | 14 | ≤ 2 for the join: F57c |
| (d) the live room, 3 bids | 12 | 3 | 3 | a bid = 1 |
| (e) hidden 20 s, Home | 5 | 3 | 1 (a ticket) | 0 |
| (e) hidden 20 s, the room | 5 | 0 | 0 | 0 |
| (e') hidden 40 s, Home | — | — | 2 (the bell's `/me`, a ticket) | only past-lifetime reads |
| (f) the room's socket cut | 3 | 1 | 1 (a ticket) | — |
| (g) a settings switch on Me | — | — | 1 (the `PATCH`) | 1 |
| (h) Detail by its code, cold start | — | — | 6: the drop read once (by-code), with the start's config, session, wallet, `/me`, ticket | the drop 1 |
| (i) a claim page open 35 s | — | — | 0 | no poll |

The tickets on Home (b, e) are the live client's own: Home's cards no longer let go under 30 s hidden, but the client
replaces a socket it heard nothing on while the page was hidden, and opens one again when the tab comes back to Home.
Its reconnect rules are out of scope: a follow-up.

## Tests proven
| test | how it went red |
|---|---|
| `query-lifetimes.test.tsx` "a return after less than 30 s away reads nothing…", "a return after 40 s reads only…", "past 60 s … 5 min … 10 min" | F57's code (no return rule, F57's lifetimes): all three red; `RETURN_AFTER_MS` 0: the first red |
| me "a switch costs the PATCH alone…" | the answer not written (`/me` re-read): red |
| use-drop-id "signed in, a ?code= costs one call…" | the seed dropped: red (`GET /drops/{id}` sent) |
| live-cards "a page hidden under 30 s keeps its cards followed…" | the provider's immediate hide (main's): red (3 `unsub`s at once) |
| query-client "/config marked stale … a FLAG_OFF / CONSENT_REQUIRED answer" | the mark dropped: both red |
| query-client "the return rule (F57b)…" | every return reported (the 30 s check dropped): red |
| claim "H6 polls nothing; the timeline shows the team's change the next time the page opens" | the 30 s poll (main's): red (10 extra reads in 5 min) |
| me-refetch "the bell's count changing marks the inbox stale" | the mark dropped: red |
| claim Q4 "a new status settles an action…" (rewritten: statuses read on returns, no poll) | ran green with the poll gone; its premise (a read showing another status) now comes from a return |
