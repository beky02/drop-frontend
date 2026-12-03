---
status: in-contract # proposed → accepted → in-contract → synced · in-contract 0.13.35 (B31, drop-backend 589980a, 3 Dec 2026); synced by F64
requested_by: F57
contract_version: 0.13.32 # synced here (F54); drop-backend's main is at 0.13.34 (F59 syncs it); B31 answers this
---

# The bell refreshes on return, not every 60 s; the public drop and winner reads are shared without a token

The owner, 3 Dec 2026: "We should not overload our backend server and increase cost. We should be very brave on it."
drop-backend's PM weighed five cost items against the server code and took two, as **B31** (drop-backend
`docs/tasks/B31/spec.md`, board 7239eb2), riding the next free patch after 0.13.34. They asked for one request
covering both. This is it.

## Why the frontend needs it

**1. The bell's poll** (Home, Drops, Winners and Me: the AppHeader's bell, V2Home/V2Me; H3 Notifications).
- `GET /me/notifications` says: "`unreadCount` … for the bell (also `Me.unreadNotifications`); refetch on focus and
  every 60 s".
- The app keeps it by re-reading the whole `GET /me` every minute on the four tab pages. That's five server reads each
  time (profile, limits, unread count, pending claim, stats).
- It's the only steady load that grows with users online rather than with what they do: about 167 requests a second
  at 10,000 users.
- Wins and money already go by SMS, and in the live room the socket's `you` tells an outbid. The minute's poll buys
  little.

**2. Shared public reads** (Home, Drops, Detail, Winners, the result).
- Today the app sends its bearer token on every read. A token makes the drop reads private: `no-store` and
  `Vary: Authorization`, because of `isRegistered`. So no cache can share them.
- With F60 (sign in first, the owner's 3 Dec call) every read will carry one. Every player's Home, Drops, Detail and
  Winners then reach the database separately, though the bodies are the same for everyone apart from `isRegistered`.
- The app already knows the user's drops from `GET /me/drops` (Home's "Your drops", My drops). It can take
  "joined" from there and send these reads without a token.

Staging traces of the cost (3 Dec 2026, drop-frontend `docs/tasks/F57/api-audit.md`): 70 calls in 8½ minutes of
browsing, about 65 in 8 minutes of one player's live drop. F57 (the frontend's own cuts) brings most of that down on
its own; this request removes the two parts only the contract can.

## Proposed change

**A. `GET /me/notifications`, the description's bell sentence** (`openapi.yaml`, the operation's `description`):

```yaml
        whatever the filter or page, for the bell (also `Me.unreadNotifications`). Read it when the app comes back
        into view after being away (the client decides how long counts as away; drop-frontend uses 30 s) and
        after the user's own actions that can change it (marking notices read, a join, a bid's outcome, a claim);
        never on an interval (B31: wins and money also go by SMS, and the live room's `you` tells an outbid).
```

(Replaces "refetch on focus and every 60 s (no live updates in phase 1)". No schema change.)

**B. The `Cache-Control` rule** (`info.description`'s list, the bullet that starts "`Cache-Control: no-store` on every
response except …"). Add the shared reads and their header:

```yaml
    - `Cache-Control: no-store` on every response except: the 200s of anonymous `GET /drops`, `GET /drops/{dropId}`,
      `GET /drops/by-code/{code}`, `GET /winners` (with or without `q` and `cursor`) and `GET /drops/{dropId}/result`
      for a drop in a final status (requests without an Authorization header), which send
      `public, max-age=0, s-maxage=<N>` with `Vary: Origin` (N per route, B31: about 5–10 s for the drop lists and
      a drop, longer for a final drop's result); the 200s and 304s of `GET /config` (`public, max-age=60` with an
      ETag and `Vary: Origin`); and the share page's 200s and 302s through the share host (`GET /share/{code}`:
      `public, max-age=60`, `Vary: User-Agent`). Their errors (a 404 included) are `no-store` too. A drop read with a
      token stays private (`no-store`, `Vary: Authorization, Origin`): with a token it carries the per-user
      `isRegistered`.
```

**C. `DropSummary.isRegistered` and `DropDetail.isRegistered`** (descriptions only; the field stays, optional):

```yaml
        isRegistered:
          type: boolean
          description: >-
            Only when the request carried a valid bearer token (a private, uncached answer). Clients that want the
            shared, cached answer send no token and take "joined" from `GET /me/drops` (B31).
```

**D. Privacy note** on `GET /winners` and the drop reads' descriptions:

```yaml
        A shared (anonymous) answer may be up to N seconds old (see the `Cache-Control` rule): a winner turning
        `winnerPhoneMask` off, or a drop's counts, show within N seconds, not at once.
```

No new field, endpoint, enum value or error code: additive (descriptions and headers only).

## Golden cases
None. No clock, fee or limit maths change.

## Clients affected
- Mini-app:
  - the bell stops polling;
  - the drop lists, Detail, by-code, `/winners` and a final drop's `/result` go without the token;
  - "joined" comes from `/me/drops` (and `GET /drops/{dropId}/me` on a drop's own screens, as today);
  - `/result` keeps the token only when the screen needs `mine` or `refundedSantim`.
- Admin: none (its own `adminBearer` reads).

## Until it lands
- **The bell:** keeps the contract's 60 s poll on the four tab pages while visible, as today. F57 takes the poll off the
  return rule's "always" and puts it on one shared `/me` key. It stops polling only once this is in the contract.
- **The reads:** the contract already allows anonymous drop reads and `/winners`. The app may stop sending the token on
  them as soon as F57 takes "joined" from `/me/drops`, with no contract change; the saving at the server comes when
  B31 sends `s-maxage`.
- Nothing is faked meanwhile: no header the contract doesn't define, no cached body the server didn't mark shareable.

## Answered (drop-backend 0.13.35, B31, 3 Dec 2026)
- A as asked: the bell reads on return and after the user's own actions, never on an interval.
- B with two departures:
  - the shared answers send `Vary: Authorization, Origin` (not `Vary: Origin`);
  - an answer that shows a phone mask or a delivery photo is never shared, so an opt-out hides it at once. Write no
    "within N seconds" copy.
  - N: lists 5 s, Detail 5 s, by-code 5 s, `/winners` 10 s, a result 30 s.
  - Staging has no shared cache in front, so the server keeps a bounded per-process copy with single-flight. **The saving
    comes only from reads sent without the token.**
- C as asked. D adds: never take the clock offset from a shared read's anonymous answer; count `deadlineAt` down from
  the socket.
