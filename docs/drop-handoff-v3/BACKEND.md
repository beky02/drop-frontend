# DROP V3 · Backend handover

What the server needs for the new **home** (guest and signed in, with business kits, hero slides, launch mode) and **sign in / sign up**. Every other page and endpoint stays as in V2. It doesn't pick a language, framework or database. The contract the app expects is in `API.md`. Money, clock, join, bidding, claim and limits rules stay as in the V2 handoff (`02-rules.md`). **Keep every number in one server config** and send it to the app; don't hard-code it in two places.

---

## 1. What changes on the server

| Area | Change |
|---|---|
| Drops | New `kind` (`product` / `kit`), kit `items`, a `category` for pictures. The drop detail endpoint also returns `kind` and `items` so a kit opened from the home shows its items |
| Home | One `GET /v1/home` that builds the guest home (with hero slides) or the signed-in home (with Next up) |
| Hero slides | Picked by rules + an admin-editable order (§4) |
| Next up | One server rule set that picks the most useful next step (§5). Also feeds the Me smart button |
| Launch mode | Hide small player counts and empty winner content (§6) |
| Reminders | Per person, per drop, on/off (§3.2) |
| Polls | "You pick the next prize": one vote per person (§3.3) |
| Sign-in | telebirr one tap, phone + SMS code, **Telegram** (new). One account per phone number (§7) |
| Real-time | Public drop topics for guests + a `home` topic (§8) |

---

## 2. Data model (additions)

Field names are suggestions. "Existing" = already in V2.

### Drop (existing, extended)

| Field | Type | Notes |
|---|---|---|
| `code` | string | `DR-XXXXX`, public id (existing) |
| `kind` | enum | **new** `product` \| `kit` |
| `category` | enum | **new** `phone`, `tv`, `appliance`, `game`, `barber`, … Drives the picture, filters (Phones, TVs) and the illustration |
| `title_am`, `title_en` | string | existing |
| `image_url`, `image_alt_am/en` | string | existing |
| `prize_value_etb` | int | existing. For kits: **the total value of all items** |
| `entry_fee_etb` | int | existing (10; starter 5) |
| `ladder_id` | ref | existing (standard 2…40; starter 1×5) |
| `starts_at` | timestamp | existing |
| `status` | enum | existing: scheduled, live, ended, settled, no_winner, cancelled |
| `players_count` | int | existing (paid entries). Cache it; update on each join |
| `featured_rank` | int? | **new**, optional; manual ordering on Home |
| `published_at` | timestamp | existing |

`max_spend_etb` is **calculated** (entry + sum of the ladder = 168; starter 10). Never store it separately.

### KitItem (new)

| Field | Type | Notes |
|---|---|---|
| `drop_code` | ref | kit drop |
| `position` | int | display order |
| `qty` | int | e.g. 2 |
| `name_am`, `name_en` | string | e.g. "43\" Smart TV" |
| `value_etb` | int? | optional, for admin checks (sum ≈ prize value) |

A kit is **one prize** won by **one person** and delivered together (open decision V3-5). Claim works like any prize.

### Reminder (new)

`user_id`, `drop_code`, `on` (bool), `created_at`. Unique on (user, drop). Sends at 15 min and 1 min before start (V2 §14), only if `on` and the person hasn't joined yet. People who joined get the normal "drop starting" notice.

### Poll, PollOption, PollVote (new)

- Poll: `id`, `starts_at`, `ends_at`, `status` (draft / open / closed).
- PollOption: `poll_id`, `id`, `label_am`, `label_en`, `position`.
- PollVote: `poll_id`, `user_id`, `option_id`, `created_at`. **Unique (poll, user)**: one vote each, can't be changed.
- Percentages are calculated (rounded so they add up to 100). Cache totals; update at most every few seconds.

### HeroConfig (new, admin-edited)

| Field | Notes |
|---|---|
| `slide_type` | `mix`, `winner`, `poster`, `kit`, `live` |
| `position` | default order: mix 1, winner 2, poster 3, kit 4, live 5 |
| `enabled` | admin switch |
| `headline_am`, `headline_en` | optional override; empty → app default copy |
| `active_from`, `active_to` | optional time window |

### User (existing, extended)

| Field | Notes |
|---|---|
| `phone_e164` | **the account key** (unique) |
| `telebirr_id` | optional, from telebirr sign-in |
| `telegram_user_id` | **new**, optional, unique |
| `nickname` | unique, public (V2 rules; open decision 7) |
| `age_confirmed_at` | set at sign-up (18+ tick) |
| `locale` | `am` (default) / `en` |
| `drop_alerts` | bool, default on |
| `first_real_join_at` | **new**: null until the first real (non-starter) join. Drives Get started, starter eligibility and Next up `starter` |
| `starter_used` | existing |

---

## 3. Endpoints (behaviour; shapes in `API.md`)

### 3.1 `GET /v1/home`

**Guest version**

1. `hero.slides`: from §4.
2. `liveAndUpcoming.items`: **products only** (kits have their own row). Live drops first (most bidders first), then scheduled drops by `starts_at`, max 3. `total` = all live + scheduled products in the next 7 days.
3. `kits`: scheduled or live kits by `starts_at`, max 6.
4. `winners`: last 3 settled drops with a winner, newest first (§6 for launch).
5. `poll`: the open poll, or null.
6. `liveSummary`: live drops count and total bidding.

**Signed-in version**

1. `viewer`, `nextUp` (§5), `getStarted` (null once `first_real_join_at` is set).
2. `yourDrops`: drops the person joined that aren't finished (live first, then by start).
3. `startingSoon`: same rules as the guest list. Drops the person joined stay in it with `viewer.joined = true` (the card shows "You're in"). Max 3 + `total`.
4. `kits`, `winners`, `poll` (with `viewerChoice`), `liveSummary` (`joinedUpcomingCount` for "you're in 2 more").

Every `DropCard` gets `showPlayers` and `playersCount` from §6, and `viewer` only with a session.

### 3.2 `PUT /v1/drops/{code}/reminder`

Session needed. Idempotent. Turning on for a drop that already started → `409 { "error": "already_started" }`.

### 3.3 `POST /v1/polls/{id}/votes`

Session needed. Unique constraint does the "one vote" rule. Push `home_changed { sections: ["poll"] }` at most every 10 s.

---

## 4. Hero slides: which ones, in what order

Build the list on each guest home request (cache 15 s), from `HeroConfig` order and these rules. **Skip a slide if its data isn't there.**

| Type | Needs | Rule |
|---|---|---|
| `live` | A live product drop | The live drop with the most bidders |
| `mix` | A live product drop | Same live drop + the latest hero-eligible winner (strip left out if none) + the next kit (strip left out if none) |
| `winner` | A hero-eligible winner | Latest settled winner that passes V3-3: settled in the last 7 days, prize ≥ ETB 5,000, winner allowed showing |
| `poster` | – | Always allowed (brand slide). If a drop is live or next, pass it as `drop` so the pill names it |
| `kit` | A scheduled or live kit | The next kit by start time |

- **Nothing live** (V3-4): `mix` and `live` drop out. Send `winner`, `poster`, `kit` (in config order).
- **Launch mode with no winners:** `winner` drops out; `mix` without the winner strip.
- Max 5 slides. Min 1. The app hides dots and autoplay with 1.
- Don't reuse the same drop in two neighbouring slides when another choice exists.

---

## 5. Next up (signed-in home) and the Me smart button

One function returns the single most useful next step. Check in this order and return the **first** match (open decision V3-2 for the order of items 2–6):

| # | Type | Condition | Card shows |
|---|---|---|---|
| 1 | `outbid` | In a **live** drop, has bids, someone else is leading, has bids and money left | Clock, phase, "Outbid by X", **Bid back · ETB {next}**, bids left / spent |
| 2 | `claim` | Won a prize that isn't claimed | "Claim your prize" |
| 3 | `leading` | In a live drop and leading | "You're leading", Back to the live drop |
| 4 | `waiting` | Joined a drop starting within **15 min** | Countdown, Go to waiting room |
| 5 | `starter` | `first_real_join_at` is null, `starter_used` false, and today's starter drop hasn't started | Starter card |
| 6 | `join` | Otherwise: the next drop the person hasn't joined (live first) | Short card |
| – | `null` | Nothing above (no drops at all) | App hides the card |

Notes:
- Live states (1, 3) change by the second. Send the type with the home response **and** push `outbid` on the user channel so the card switches without a refetch.
- The **Me smart button** (V2 §9) keeps its own order (claim first), because Me isn't time-critical. Share the same function, with a `context` flag.

---

## 6. Launch mode

Config: `display.launchMode` (bool, set by admin) + `display.minPlayersToShow` (default **50**, V3-1).

- `showPlayers = playersCount >= minPlayersToShow`. When false, send `playersCount: null`. Applies to cards, hero, `liveSummary.biddingCount` (null too) and `players` events.
- `winners`: send only real settled winners. Empty list → the app shows the placeholder.
- Hero: §4 rules already handle it.
- When `launchMode` is off, still apply the threshold to brand-new drops (it costs nothing and avoids "3 players" cards).

---

## 7. Sign-in (replaces V2 login)

**One account per phone number** (V3-6). All three methods find or create the user by `phone_e164`.

### 7.1 telebirr (inside the super-app)

1. App gets an auth code from the telebirr mini-app SDK and calls `POST /v1/auth/telebirr`.
2. Server swaps the code with telebirr (server-to-server, using DROP's merchant credentials) for the phone number and name.
3. Find or create the user. `isNew` = no nickname yet.

### 7.2 Phone + SMS code

Same rules as V2 §12: 6 digits, valid 5 min, resend after 60 s (SMS or voice call), 3 wrong tries → locked 10 min, rate limits per number, per device and per IP. **Never reveal whether a number has an account** (start always succeeds for a valid number). Store only a hash of the code.

### 7.3 Telegram (new)

1. `POST /v1/auth/telegram/start` creates a one-time `nonce` (valid 5 min) and returns the bot deep link `https://t.me/<DropBot>?start=<nonce>`.
2. The person opens Telegram, taps **Start**, and the bot asks to **share their phone number** (Telegram's contact request button). The design promises: Telegram shares only the phone number.
3. The bot receives the contact. **Check that the shared contact's user id equals the sender's id** (people can share someone else's contact). Normalise the number to E.164.
4. Find or create the user by phone; store `telegram_user_id`. Mark the nonce `confirmed` and attach a new session.
5. The app polls `GET /v1/auth/telegram/status` (or gets `auth_confirmed` on the WebSocket) and closes the sheet.
6. Nonces are single-use; expired or used nonces return `expired`.

### 7.4 New player

`POST /v1/me/profile`: nickname (unique, V2 rules / open decision 7), `ageConfirmed: true` required (store `age_confirmed_at`), locale, drop alerts. Real name is asked only at claim time (V2 §11).

### 7.5 Return to the intended action

The app keeps `reason` and `next` itself; the server only needs to accept the follow-up call (e.g. the join) right after sign-in.

---

## 8. Real-time

- Public topics (guests allowed): `drop:<code>` (`clock`, `players`, `status`) and `home` (`home_changed`).
- Private: the user channel (`outbid`, V2 user events) and `auth:<nonce>`.
- `clock` is sent on **every accepted bid** (new `clockEndsAt`) and on phase change. The server owns the clock (V2 §4).
- `players` is throttled to **one event per 5 s per drop**.
- `home_changed` is sent when a home section changes in a way people should see soon: a drop goes live or ends, a winner is settled, a new kit is published, poll results move. Throttle to one per 10 s; the app refetches.
- Guests on the home subscribe only to drops shown on screen. Expect many guest connections at 8 PM: plan connection limits and fan-out.

---

## 9. Caching and performance

| Data | Cache |
|---|---|
| Guest `GET /v1/home` | Shared cache / CDN, **15 s**, keyed by nothing personal (locale isn't needed: content carries both languages) |
| Signed-in home | No shared cache. Build from cached pieces (drop list, winners, poll totals) + the person's own data |
| Counts (`players_count`, poll totals) | Counter cache, written on each join/vote |

Every response carries `serverTime`. Keep server clocks synced (NTP); the countdowns on every phone depend on it.

---

## 10. Admin (what DROP staff need)

1. **Create a drop or kit**: kind, category, names (am/en), picture, prize value, kit items (qty + names), entry/ladder (standard or starter), start time, publish.
2. **Hero**: turn slide types on/off, change order, optional headline overrides (am/en), time windows. A preview of what guests see now.
3. **Launch mode** switch + `minPlayersToShow`.
4. **Polls**: create options (am/en), open/close, see results; publish the winning prize as a drop.
5. **Winners**: delivery status, "show delivery photo" consent, hide a winner from the hero.
6. **Kits coming next** line (am/en) under the kits row.

Every admin change is logged (who, what, when).

---

## 11. Analytics (server side)

Log `signin_done` (method, is_new), `reminder_set`, `vote_cast`, `join` with `source` (card type + section, sent by the app), and hero slide taps that lead to a join (attribution: last `hero_slide_tap` within 30 min). The app events are listed in FRONTEND §10.

---

## 12. Done checklist

- [ ] Drops have `kind`, `category`; kits have items; `maxSpendEtb` is calculated (168 / 10).
- [ ] `GET /v1/home` returns the guest version without a session and the signed-in version with one, matching `API.md`.
- [ ] Hero slides follow §4, including nothing-live and launch cases; max 5.
- [ ] Next up returns the right type for each case in §5; `outbid` is pushed live.
- [ ] Launch mode hides counts below the threshold everywhere (cards, hero, events).
- [ ] Reminders: idempotent on/off, sent at 15 and 1 min, not to people who joined.
- [ ] Polls: one vote per person, closed polls refuse votes, percentages add up to 100.
- [ ] Sign-in: telebirr, phone code (all V2 limits) and Telegram (contact check, single-use nonce) all land on one account per phone number.
- [ ] WebSocket: guests can follow public drop topics; `players` and `home_changed` are throttled.
- [ ] Guest home is cached 15 s and contains nothing personal.
- [ ] Every response includes `serverTime`.
