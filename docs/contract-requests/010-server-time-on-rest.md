---
status: accepted # proposed → accepted → in-contract → synced · 0.13.0: X-Server-Time on every response + CORS exposing Retry-After (B18)
requested_by: F04
contract_version: 0.4.0
---

# A server time on REST, for countdowns outside the live room

## Why the frontend needs it
Every countdown must run on the server's clock (TDD §6.3; frontend CLAUDE.md rule 4). Today the only source is the
live socket's `pong`, so screens without a socket can't count down: A3 drop detail ("Starts in 5:14:30"), Home's
live cards (a running clock, PRD S1), and G6 "on a break" after a join answers `ON_BREAK` (its countdown to
`breakUntil`), and deciding before a join whether `registrationOpensAt` (0.3.0) has passed, so Home and Detail can
say "joining opens at …" instead of sending a join that answers `JOIN_CLOSED`. `Date` is not a CORS-readable response
header, and a phone's clock can be minutes off. Until this
lands, F04 shows the start as a date and time in Addis ("Starts Nov 21, 8:00 PM", plan gate Q1), and G6 from a join
shows no countdown.

## Proposed change
Additive. Either (a) expose the server clock on the reads those screens make:

```yaml
    DropSummary:
      properties:
        serverTime: { type: string, format: date-time, description: "The server's clock when this was answered (ms)" }
```

(on `GET /drops` items or the page object, and `GET /drops/{dropId}`), or (b) a header on every response with
`Access-Control-Expose-Headers: X-Server-Time` (epoch ms). The client takes `serverTime − (sentAt + rtt/2)` as the
offset, as with `pong` (round to whole ms). (b) is cheaper and also serves `/me` (G6).

**Also expose `Retry-After`** (0.4.0's `RateLimited`, `Busy` and the auth 503s): it is not a CORS-safelisted response
header, so a mini-app served from another origin than the API reads `null` and waits a fixed 1 s instead of the
server's delay (F04a review). Please send `Access-Control-Expose-Headers: Retry-After` (with `X-Server-Time` if (b)),
or say that the mini-app and the API share an origin in production. drop-backend has no CORS middleware yet.

*Added by F05e (22 Nov 2026, F05d review C2):* on `POST /auth/refresh` the header decides more than a delay. The
contract leaves the token unused after a 429 `RATE_LIMITED`, and after a 503 `INTERNAL` **only if it carries
`Retry-After`**. Cross-origin the app can't read it, so every briefly-busy 503 spends the token and costs the user a
telebirr sign-in and a hand-over (the screen resets), and the fourth in 15 minutes is the sign-in error. Please treat
exposing `Retry-After` on the auth operations as required, or confirm the shared origin.

## Golden cases
None (`clock_cases.csv` already covers the maths once the offset exists).

## Clients affected
Mini-app: A3 (F04b), Home (F04a), G6 (F04b, F10), B1 before its socket connects (F07).

## Until it lands
Dates and times, no countdowns, outside the live room; Detail can switch to `useLiveDrop(id).serverOffsetMs` once
the mini-app's live client is wired (F05b).
