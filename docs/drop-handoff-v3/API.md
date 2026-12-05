# DROP V3 · Shared API contract (home and sign in / sign up)

Both sides build against this file. Endpoints and fields not listed here (All drops, drop detail, join, bids, live room, wallet, claim, limits) stay as in the V2 handoff. Names are suggestions; keep them consistent once chosen.

## Conventions

- JSON over HTTPS. Base path `/v1`. Auth: `Authorization: Bearer <session token>`. Guest calls have no header.
- **Every response** includes `serverTime` (ISO 8601, UTC, milliseconds).
- Times: ISO 8601 UTC. The app formats them in Addis Ababa time (UTC+3) and adds the E.C. date where V2 says so.
- Money: **integer ETB** (`85000`), never strings, never decimals. The app formats `ETB 85,000`.
- Content written by DROP (product names, kit items, prize lines) comes as `{ "am": "…", "en": "…" }`. UI copy (button labels and so on) lives in the app's `strings/*.json`, not in the API.
- Counts are numbers. If a count must be hidden (launch mode) the server sends `null` and `showPlayers: false`.
- Errors: HTTP status + `{ "error": "<code>", "message": "<for logs>", …extra }`.

---

## 1. Objects

### DropCard

```jsonc
{
  "code": "DR-4P7ZK",
  "kind": "product",                 // "product" | "kit"
  "category": "tv",                  // phone | tv | appliance | game | barber | … (picks the picture/illustration)
  "title": { "am": "LG 55\" Smart TV, 4K", "en": "LG 55\" Smart TV, 4K" },
  "image": { "url": "https://…/lgtv.png", "alt": { "am": "…", "en": "…" } },
  "prizeValueEtb": 85000,
  "items": [],                        // kits only: [{ "qty": 2, "name": { "am": "43\" ስማርት ቲቪ", "en": "43\" Smart TV" } }]
  "entryFeeEtb": 10,
  "maxSpendEtb": 168,
  "startsAt": "2026-12-05T17:00:00.000Z",
  "status": "scheduled",              // scheduled | live | ended | settled | no_winner | cancelled
  "playersCount": 2140,               // null when hidden
  "showPlayers": true,
  "live": null,                       // when status = live:
                                      // { "clockEndsAt": "…", "phase": "hot", "resetToSec": 60, "biddingCount": 1284, "bidsCount": 312 }
  "viewer": null                      // signed in only:
                                      // { "joined": true, "reminderOn": false, "leading": false, "outbid": false,
                                      //   "bidsUsed": 4, "spentEtb": 28, "nextBidEtb": 10 }
}
```

`phase`: `warmup` (5:00) · `heating` (3:00) · `hot` (1:00) · `final` (0:30).

### WinnerCard

```jsonc
{
  "dropCode": "DR-7K2Q9",
  "product": { "am": "Tecno Spark 30, 256 GB", "en": "Tecno Spark 30, 256 GB" },
  "image": { "url": "…", "alt": { "am": "…", "en": "…" } },
  "category": "phone",
  "prizeValueEtb": 16500,
  "nickname": "Hana_08",
  "maskedPhone": "+251 9•• ••• •21",   // or null when the winner hides it → app shows "Verified · number hidden"
  "totalSpentEtb": 38,
  "entryFeeEtb": 10,
  "bidsCount": 5,
  "playersCount": 980,
  "settledAt": "2026-11-24T18:14:07.000Z",
  "deliveryStatus": "delivery_booked", // claim_pending | call_scheduled | delivery_booked | delivered
  "deliveryPhotoUrl": null             // only if the winner agreed to show it
}
```

### HeroSlide

```jsonc
{ "id": "s1", "type": "mix",    "drop": { DropCard (live) }, "winner": { WinnerCard }, "kit": { DropCard (kit) } }
{ "id": "s2", "type": "winner", "winner": { WinnerCard } }
{ "id": "s3", "type": "poster", "drop": { DropCard } }          // drop optional: names the pill ("Galaxy A17 · final seconds")
{ "id": "s4", "type": "kit",    "kit": { DropCard (kit) } }
{ "id": "s5", "type": "live",   "drop": { DropCard (live) } }
```

Optional on any slide: `"copy": { "headline": { "am": "…", "en": "…" } }` to override the default headline from `strings`.

### NextUp (signed in)

```jsonc
{ "type": "outbid", "drop": { DropCard }, "byNickname": "Meron_19" }
{ "type": "leading", "drop": { DropCard } }
{ "type": "claim", "claimId": "PZ-19F2", "drop": { DropCard } }
{ "type": "waiting", "drop": { DropCard } }
{ "type": "starter", "starter": { "code": "ST-1205", "startsAt": "…", "entryFeeEtb": 5, "bidEtb": 1, "maxBids": 5, "maxSpendEtb": 10,
                                  "prize": { "am": "ETB 1,000 የአየር ሰዓት", "en": "ETB 1,000 airtime" } } }
{ "type": "join", "drop": { DropCard } }
```

### Poll

```jsonc
{
  "id": "PL-2026-12",
  "endsAt": "2026-12-06T20:59:59.000Z",
  "totalVotes": 2318,
  "options": [ { "id": "iphone17", "label": { "am": "iPhone 17", "en": "iPhone 17" }, "percent": 41 } ],
  "viewerChoice": null                 // option id once the signed-in person has voted
}
```

### Viewer (signed in)

```jsonc
{ "id": "U-82KQ", "nickname": "Selam_42", "balanceEtb": 85, "unreadCount": 2, "locale": "am",
  "isFirstVisit": false, "hasJoinedRealDrop": true, "starterUsed": true }
```

---

## 2. Home

### `GET /v1/home`

Same endpoint for guests and signed-in people; the session decides what comes back.

**Guest**

```jsonc
{
  "serverTime": "…",
  "viewer": null,
  "display": { "launchMode": false },
  "hero": { "slides": [ HeroSlide, … ] },
  "liveAndUpcoming": { "items": [ DropCard, DropCard, DropCard ], "total": 5 },   // live first, then soonest
  "kits": [ DropCard, … ],
  "kitsComingNext": { "am": "…", "en": "Coming next: coffee stand, juice bar and tailoring kits." },
  "winners": [ WinnerCard, WinnerCard, WinnerCard ],                              // [] at launch
  "poll": { Poll },
  "liveSummary": { "liveCount": 1, "biddingCount": 1284 }
}
```

**Signed in**

```jsonc
{
  "serverTime": "…",
  "viewer": { Viewer },
  "display": { "launchMode": false },
  "nextUp": { NextUp } ,                                   // null if nothing useful
  "getStarted": { "steps": [ { "id": "signed_in", "done": true }, { "id": "practice", "done": false }, { "id": "starter", "done": false } ] },  // null once a real drop was joined
  "yourDrops": [ DropCard, … ],                            // joined, not finished
  "startingSoon": { "items": [ DropCard, … ], "total": 5 },
  "kits": [ DropCard, … ],
  "winners": [ WinnerCard, … ],
  "poll": { Poll },
  "liveSummary": { "liveCount": 1, "joinedUpcomingCount": 2 }
}
```

Guest responses contain nothing personal and can be cached for 15 s (see BACKEND §9).

---

## 3. Drop actions used on the home

The All drops list and the drop detail page don't change (V2). Only add `kind`, `category` and `items` (from `DropCard`) to the V2 drop detail response, so a kit opened from the home can show its items.

### `PUT /v1/drops/{code}/reminder` · session needed

Body `{ "on": true }` → `{ "serverTime": "…", "reminderOn": true }`. Reminders fire 15 min and 1 min before start (V2 §14). `401` for guests (the app opens sign-in first).

---

## 4. Polls

### `POST /v1/polls/{id}/votes` · session needed

Body `{ "optionId": "iphone17" }` → updated `Poll`. One vote per person per poll: `409 { "error": "already_voted" }` on a second vote. `410 { "error": "poll_closed" }` after `endsAt`.

---

## 5. Sign-in

One account per phone number, whatever the method. Every success returns:

```jsonc
{ "serverTime": "…", "session": { "token": "…", "expiresAt": "…" }, "viewer": { Viewer }, "isNew": true }
```

`isNew: true` → the app shows the nickname step before closing the sheet.

### telebirr (inside the telebirr super-app)

`POST /v1/auth/telebirr` · body `{ "authCode": "<from the telebirr mini-app SDK>" }`. The server swaps the code with telebirr for the person's phone number and name.

### Phone + SMS code

| Call | Body | Success | Errors |
|---|---|---|---|
| `POST /v1/auth/phone/start` | `{ "phone": "+251911234142" }` | `{ "challengeId": "…", "expiresAt": "…", "resendAt": "…", "maskedPhone": "+251 9•• ••• 142" }` | `400 invalid_phone`, `429 too_many_codes { retryAt }` |
| `POST /v1/auth/phone/resend` | `{ "challengeId": "…", "channel": "sms" \| "call" }` | same as start | `425 too_early { resendAt }`, `429` |
| `POST /v1/auth/phone/verify` | `{ "challengeId": "…", "code": "482913" }` | session (above) | `400 wrong_code { triesLeft }`, `410 code_expired`, `423 locked { retryAt }` |

The app normalises `0911…`, `911…` and `+251911…` before sending. The server validates again (9 digits after +251, starting with 9 or 7).

### Telegram

| Call | Body | Success |
|---|---|---|
| `POST /v1/auth/telegram/start` | `{}` | `{ "nonce": "…", "deepLink": "https://t.me/<DropBot>?start=<nonce>", "expiresAt": "…" }` |
| `GET /v1/auth/telegram/status?nonce=…` | – | `{ "status": "pending" }` → `{ "status": "confirmed", …session }` or `{ "status": "expired" }` |

The app polls `status` every 2 s while the Telegram step is open (or listens for `auth_confirmed` on the WebSocket with the nonce), up to `expiresAt`.

### New player profile

| Call | Body | Success | Errors |
|---|---|---|---|
| `GET /v1/nicknames/suggestions` | – | `{ "suggestions": ["Selam_42", "Abebe_7", "Lucky_Kidus"] }` | – |
| `GET /v1/nicknames/check?nickname=…` | – | `{ "available": true }` / `{ "available": false, "reason": "taken" \| "not_allowed" \| "format" }` | – |
| `POST /v1/me/profile` | `{ "nickname": "Selam_42", "ageConfirmed": true, "locale": "am", "dropAlerts": true }` | `{ Viewer }` | `409 nickname_taken`, `422 age_required` |

---

## 6. Real-time (WebSocket `/v1/ws`)

Guests can connect too (public topics only).

**Client → server**

```jsonc
{ "type": "subscribe",   "topics": ["drop:DR-4P7ZK", "home"] }
{ "type": "unsubscribe", "topics": ["drop:DR-4P7ZK"] }
```

**Server → client**

| `type` | Topic | Payload | App does |
|---|---|---|---|
| `hello` | – | `{ serverTime }` | Re-sync the clock offset |
| `clock` | `drop:<code>` | `{ code, clockEndsAt, phase, resetToSec }` | Update live clocks (hero, cards, live room) |
| `players` | `drop:<code>` | `{ code, playersCount, biddingCount }` (null when hidden) | Update counts (max once per 5 s per card) |
| `status` | `drop:<code>` | `{ code, status }` | Switch card state (upcoming → live → ended → leaves list) |
| `home_changed` | `home` | `{ sections: ["hero", "liveAndUpcoming", "kits", "winners", "poll"] }` | Refetch `GET /v1/home` (debounced 2 s) |
| `outbid` | user (automatic with a session) | `{ code, byNickname, nextBidEtb }` | Next up card switches to `outbid` |
| `auth_confirmed` | `auth:<nonce>` | session | Close the Telegram step |

Bid, join and live-room events stay as in V2.
