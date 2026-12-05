# V3 Home and sign-in: what each part needs (the PM, 5 Dec 2026)

Source: the owner's V3 handoff, `docs/drop-handoff-v3/` (README, FRONTEND, BACKEND, API, `strings/`, `screens/`). It
changes only the Home (guest and signed in) and sign-in; every other page stays V2. Today's Home is in
`home-today.md`. This is step (1) of the order agreed with drop-backend's PM: (1) what each part needs, (2) what
drop-backend serves, (3) what ships on today's contract and what waits for a backend task.

## What we keep over the handoff's API sketch (technical: the PM's call)
`API.md` is the designer's sketch ("names are suggestions"). drop-backend's contract stays the contract.
- **Money:** integer santim (CLAUDE.md rule 3), not API.md's integer ETB.
- **Socket:** `/v1/live` with tickets and `sub`/`unsub` per drop, not `/v1/ws` topics.
- **Routes:** query params, because the app is a static export. The drop is `/drop?id=…`. The sign-in sheet is
  `?sheet=signin&step=…&reason=…&next=…` over any page.
- **No `home_changed` refetch.** It would make every open Home read at the same moment at 8 PM, which breaks the 10k
  rule (F75). Socket events change card states in place; lists refresh on return and navigation (F75b lifetimes).
- **No `serverTime` in every response.** The clock offset already comes from `pong` (CLAUDE.md rule 4).
- **Amounts in copy:**
  - lines about every drop ("ETB 10 to join", "max ETB 168") read `/config` `defaultDrop`;
  - cards read the drop's own terms;
  - nothing is hard-coded.
- **Composition:**
  - Home is built from the reads it already makes: `/drops?status=live|upcoming`, `/winners`, `/me`, `/me/drops`,
    and the socket;
  - Next up and the hero slides are picked on the client by the handoff's rules (BACKEND §4–5);
  - a `GET /home` aggregate waits for drop-backend's view (question Q0 below).

## Part by part

| # | Part | Today's contract (0.13.40) | Needs |
|---|---|---|---|
| 1 | Guest top bar: logo, language, Sign in | yes | — |
| 2 | Hero, live and mix slides: live card with the clock and the bidding count | `GET /drops?status=live`. The clock and counts come from the lobby, but `POST /live/ticket` needs a session (B21a), so a guest has no clock | **Q1** guest lobby. Until then a guest's live card shows LIVE and the count, with no clock (never a made-up one) |
| 3 | Hero, winner slide and strip: handle, prize, worth, date, players, entry + bids, total | `/winners`: handle, prize, worth, `winnerBidsUsed`, `winnerSpentSantim`, `closedAt`, mask, delivery | **Q2** the drop's `registeredCount` and `entryFeeSantim` on `Winner` (receipt row "ETB 10 entry + 5 bids", "980 players") |
| 4 | Hero, poster slide | static, bundled | — |
| 5 | Hero, kit slide and strip; "Start a business" row of big cards | none | **Q3** kits: `kind` (product or kit) and `items` (`qty`, name am/en) on the drop's product; kits left out of the product lists |
| 6 | Hero order, on/off, headline overrides | the client applies BACKEND §4 (nothing live → winner, poster, kit) | later, with admin (admin work waits: owner, 29 Nov) |
| 7 | Live & coming up (guest), Starting soon (signed in): short card, row cards, "See all N" | `status=live` and `status=upcoming` lists; card fields as in `home-today.md` | filtering kits out needs Q3 |
| 8 | Winners, "They tapped last": delivery status, mask, spent | `/winners` (`deliveryStatus`, `winnerPhoneMask` only when the winner opts in) | — |
| 9 | Vote, "You pick the next prize" | none | **Q4** polls |
| 10 | Final card: "1 drop live now · 1,284 bidding" | the live list (count of drops, their counts) | — |
| 11 | Signed-in header: bell, wallet chip | `/me`, `/wallet` | — |
| 12 | Greeting: "1 drop is live · you're in 2 more" | `/me/drops?tab=active` + the live list | — |
| 13 | Next up: outbid, leading | room `you` (`isLeader`, `bidsUsed`, `maxBids`, `spentSantim`, `nextFeeSantim`) and `leaderHandle` for registered drops Home already follows | — |
| 14 | Next up: claim, waiting (joined, starts within 15 min), join | `/me/drops` (finished: the award), the lists | — |
| 15 | Next up: starter; Get started step 3 "Join the starter drop" | **the owner's O2: no starter drop** (design-spec §2.11); AIRTIME is "parked" | the owner first |
| 16 | Get started | `/me` `onboarding` (2 steps under O2) | — |
| 17 | Your drops (small cards, sideways) | `/me/drops?tab=active` | — |
| 18 | Card bell: remind me about a drop I haven't joined | the 15-minute reminder exists only for joined drops (`smsReminders`) | **Q5** a per-drop reminder for a drop not joined: on/off, read back on cards, and its channel (SMS has a cost: the owner) |
| 19 | Launch mode: hide small player counts, winners placeholder | none | **Q6** `/config` `display.launchMode` + `minPlayersToShow` (the client hides counts) |
| 20 | Sign-in sheet: phone + 6-digit code, resend, wrong code | `/auth/otp/request`, `/auth/otp/verify` | "Call me with the code" (voice) is **Q7** (paid; the owner). Hidden until then |
| 21 | Sign-in sheet: new player (nickname, suggestions, 18+, Terms) | `/auth/signup` (`handle`, `isAdult`, `consentVersion`, `smsReminders`), `/handles/check`, `/handles/suggest` | — |
| 22 | Sign-in sheet: telebirr one tap | `/auth/telebirr`, hidden while `flags.telebirrLogin` is off | — |
| 23 | Sign-in sheet: Continue with Telegram | none | **Q8** Telegram bot login (the owner first) |
| 24 | Analytics events (FRONTEND §10) | the app has no analytics pipeline | the owner (where events go) |

## Questions for drop-backend
- **Q0:** a `GET /home` aggregate, or Home composed from today's reads? The PM's lean is to compose: no new reads,
  and the guest reads are already token-less and server-cached.
- **Q1:** can a guest get a lobby-only ticket (clock and counts of LIVE drops, nothing else), and at what cost at 8 PM?
- **Q2:** `registeredCount` and `entryFeeSantim` on `Winner`.
- **Q3:** kits as a product kind with items.
- **Q4:** polls: public read, one vote per person, the voter's choice.
- **Q5:** per-drop reminders for drops not joined.
- **Q6:** the launch-mode keys in `/config`.
- **Q7:** voice OTP.
- **Q8:** Telegram login.

## The owner's answers (5 Dec 2026)
- **Starter:** parked.
- **Vote:** yes (Q4 is needed).
- **Card bell for drops not joined:** no (Q5 dropped).
- **Telegram:** yes (Q8 is needed).
- **Voice code:** removed (Q7 dropped).
- **One account per phone number:** yes.

## Step (3): drop-backend's answers and the split (5 Dec 2026; their record: drop-backend `docs/v3-joint-plan.md`)
- **Ships on today's contract (A):**
  - F77 (cards, guest body, Starting soon, winner cards);
  - F78 (the hero, built in the app);
  - F79 (the phone sign-in sheet);
  - F80 (the signed-in top). Next up needs no server rule:
    - claim comes from `Me.pendingClaim`;
    - outbid and leading from the room's `you`;
    - waiting and join from the lists.
- **drop-backend's small additive version (B):**
  - Q2: `Winner.registeredCount` and `entryFeeSantim`;
  - Q3 kits: the product's `kind` and `items` [{qty, name}] in one language like product names, new categories, an
    optional `kind` filter on the lists (no filter = everything);
  - Q6: `/config` `display.launchMode` and `minPlayersToShow`;
  - `DropSummary.maxSpendSantim`.

  Then our kits row and big cards, launch mode, and the hero's receipt split.
- **After their specs (C):**
  - polls (Q4) → F81;
  - Telegram (Q8, L, security review) → F82.
- **Q1, a guest's live clock:**
  - a guest lobby ticket is M–L plus a load run, because caps keyed per IP lock out phones behind carrier NAT;
  - the owner decides;
  - until then: LIVE + the count, no clock;
  - a guest's "starts in" offset comes from `X-Server-Time`.
- **Agreed:**
  - Q0: compose, no `GET /home`;
  - a mask is never copied into anything cached or shared;
  - the "max ETB 168 for every drop" claim isn't true (admin sets each drop's terms), so general lines read
    `defaultDrop` and the honesty line's wording goes to the owner.

## Requirements sent for polls (F81) and Telegram (F82) (5 Dec 2026)
drop-backend writes the specs from BACKEND §3.3 and §7.3 plus these notes. There are no separate contract requests.
- **Polls:**
  - a token-less, shared read of the open poll (cached 30–60 s, read with Home's lists, no socket event);
  - labels in one language;
  - the voter's choice in `/me` (e.g. `openPollChoice`), not a new private read;
  - `POST` the vote with an Idempotency-Key, answering with the updated poll and the choice;
  - errors: 409 for a second vote, 410 after the end, 401 for a guest;
  - percentages add to 100.
- **Telegram:**
  - start returns the deep link and a secret `statusToken` (the nonce in the link alone never fetches a session);
  - the status is pending, confirmed, expired or rejected (with a reason);
  - "confirmed" carries `/auth/otp/verify`'s answer (a session, or a `signupToken` for the usual sign-up);
  - the app polls every 2 s up to `expiresAt`;
  - it's shown only outside telebirr.
  - The rejection copy goes to the owner.

## drop-backend's B33 (the small version, spec 30a00fb)
- **Winner:** `registeredCount`, and `entryFeeSantim` (the winner's paid entry; entry + bid fees =
  `winnerSpentSantim`).
- **Kits:**
  - `kind` `PRODUCT` | `KIT` and `items` on `DropSummary.product` and the detail's product; `kind` only on `Winner`;
  - lists take `kind=product|kit`, and a cursor is tied to its kind;
  - a kit has 2–12 items, qty 1–99;
  - new categories, e.g. GAMING, BARBER, CAFE, TAILORING. The app shows OTHER's picture for an unknown one.
- **Launch mode:** `/config` `display.launchMode` and `minPlayersToShow` (50), from server settings, with no admin
  switch yet.
- **Cards:** `DropSummary.maxSpendSantim`.
- It starts on the owner's go in drop-backend. We sync it as its own commit when it merges.

## drop-backend's B34 (polls) and B35 (Telegram), specs cbd331f
- **Order:** B28b + B33 → B34 → B35 → B32. Ours: F81 after B34, F82 after B35.
- **B34:**
  - `GET /polls/current` is public, shared for about 10 s, and returns the poll or null (percentages add to 100);
  - `POST /polls/{id}/votes` takes a session, the current consent and an Idempotency-Key. It answers 409
    `ALREADY_VOTED` or `POLL_CLOSED`, 422 for another poll's option, and returns the poll and the choice;
  - the choice: our preference is `/me`. Otherwise `GET /polls/{id}/me`, read once a session only when a poll is open.
- **B35:**
  - start returns `{deepLink, pollToken, expiresAt}`, and the status takes the `pollToken` in a header;
  - the status is `PENDING` | `SIGNED_IN` | `PROFILE_REQUIRED` | `EXPIRED`, like `/auth/otp/verify`;
  - it sits behind `flags.telegramLogin`;
  - **our view for the forwarded-link defence:** a matching code. The sheet shows 2 digits and the bot asks the player to
    pick them from 3. A wrong pick ends the nonce. The copy goes to the owner;
  - the first link to an existing account needs one SMS code (the sheet reuses its code step);
  - the owner creates the bot.
- **Step 3 closed (drop-backend f140824):**
  - B35 start also returns `matchCode` (2 digits), and a wrong pick gives `REJECTED` `CODE_MISMATCH`;
  - B35's plan may add choices or cap fresh starts after its security review (a blind guess is right 1 in 3), and will
    tell us before its gate;
  - B34 keeps the choice on `/me` (`Me.openPollChoice`);
  - each backend task starts on the owner's go.
- **B33's plan (contract 0.13.41):**
  - categories GAMING, BARBER, CAFE, JUICE, TAILORING;
  - `items` is required ([] for a product);
  - a kit's `referencePriceSantim` is the whole kit's value;
  - `DropSummary.maxSpendSantim` is required;
  - `/config` `display` is required;
  - `MyDropRow.product` doesn't change (no kind or items), and neither does the WS schema;
  - pre-change cursors keep paging with no kind.
- **B34 (polls), split:**
  - **B34a, 0.13.43:** `GET /polls/current`, token-less, always 200 `{poll: Poll | null}`, shared 30 s. Poll is `{id,
    title, endsAt, totalVotes, options[{id, label, votes, percent}]}`, in array order, with integer percents adding to
    100.
  - **B34b, 0.13.44:** `POST /polls/{pollId}/votes` `{optionId}` with an Idempotency-Key, answering
    `{poll, choice}`. Errors: 409 `ALREADY_VOTED`, 410 `POLL_CLOSED`, 404, 422, 401, 403. Plus `Me.openPollChoice`.
  - F81 starts after B34b.
- **B34a is ready to merge (0.13.43).**
  - `GET /polls/current` has no 429; it answers only 200 and 503 `INTERNAL`.
  - The sync isn't types-only. It needs a mock area: alias `currentPoll`, errors `{503: [INTERNAL]}`, a handler for null
    and for a poll, and scenarios `currentPoll:INTERNAL` and `:NETWORK`. `contract.test.ts` goes 41 → 42 operations and
    230 → 231 scenarios.
  - F81 starts by syncing 0.13.43 and 0.13.44 together after B34b, with the owner's OK for that sync.
- **The owner, in drop-backend's session (5 Dec 2026):** "Yes, sync 0.13.43", then "Yes, both": syncing 0.13.43 and 0.13.44
  together at the start of F81 is approved.
- **B34b is built (0.13.44, not merged yet).**
  - The vote answers 201 `{poll, choice}`.
  - 410 `POLL_CLOSED` is final: hide the section at once.
  - On 409, read `/me` only if our copy is null or for another poll.
  - `Me.openPollChoice` is required.
  - The sync work is listed in F81's spec.
