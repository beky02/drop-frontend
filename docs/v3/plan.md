# V3 plan: the new Home and sign-in (the PM, 5 Dec 2026)

**Source:** the owner's V3 handoff, `docs/drop-handoff-v3/`:
- `README.md`, `FRONTEND.md`, `API.md`;
- `strings/en.json` and `strings/am.json`;
- `screens/` (9 boards at 360 px, @2x).

The design artifact is https://claude.ai/artifact/HrUPZnUf5jjBGAEtbKzqjW, pages "Final · English/Amharic (home & sign in)".

V3 changes only the Home (guest and signed in) and sign-in. Every other page stays V2. Where V3 and V2 disagree on the
Home or sign-in, V3 wins. Everywhere else, `docs/design/design-spec.md` and CLAUDE.md still hold.

What each part reads, and what's new: [`docs/tasks/F77/v3-map.md`](../tasks/F77/v3-map.md).

## Rules we keep over the handoff (the PM's technical calls, 5 Dec 2026)
- **Our contract is the contract.** API.md is the designer's sketch. Money stays in santim. The socket stays
  `/v1/live` with tickets. Routes stay query params: the drop is `/drop?id=…`, and the sheet is
  `?sheet=signin&step=…&reason=…&next=…`.
- **No new reads.** Home is built from what it reads today: `/drops?status=live|upcoming`, `/winners`, `/me`,
  `/me/drops`, `/wallet`, and the socket. Next up and the hero are picked on the client by the handoff's rules
  (BACKEND §4–5). A `GET /home` aggregate waits for drop-backend's view.
- **No `home_changed` refetch.** It would make every open Home read at the same moment, which the 10k rule forbids
  (F75). Socket events change cards in place.
- **No made-up values.** A part whose data isn't in the contract yet is hidden, never faked. A part shows only after its
  backend task syncs:
  - kits;
  - polls;
  - launch mode;
  - Telegram.

  The card bell for drops you haven't joined and the voice code are out (the owner, 5 Dec 2026).
- **Amounts in copy:** lines about every drop read `/config` `defaultDrop`. Cards read the drop's own terms.
- **Copy:** from `strings/*.json`, pasted literally (Amharic never retyped), into `packages/i18n` in both languages.
- **The V2 pages that V3 links to stay as they are.** That covers `/drops`, the drop detail, the join sheet, the room,
  Winners, Me and the rest. The new cards are the Home's own; `/drops` keeps the V2 card.
- **No carousel or animation library.** Animations use CSS transforms and opacity, and stay inside the 290 kB route
  gate.

## Tasks

| Task | What | Lane | Depends on | Backend |
|---|---|---|---|---|
| [F77](../tasks/F77/spec.md) | Foundations, the Home's drop cards (short, row, live, small) with counters and states, the guest Home's body and the signed-in Starting soon list, the new winner cards | A | — | none |
| [F78](../tasks/F78/spec.md) | The hero slides on the guest Home | A | F77 | Q1 and Q2 widen it later |
| [F79](../tasks/F79/spec.md) | The sign-in sheet (phone and code, new player), replacing `/welcome`, `/login`, `/login/code` and `/signup` | B | — | none |
| F80 | The signed-in Home's top: greeting, Next up, Get started, Your drops | A or B | F77; the owner's starter call | none |
| F81 | The vote: "You pick the next prize" on both Homes (the owner: yes) | A or B | F77; drop-backend's polls (Q4) | yes |
| F82 | Continue with Telegram in the sign-in sheet (the owner: yes) | B | F79; drop-backend's Telegram login (Q8) | yes |
| later | Kits row and big cards (Q3), launch mode (Q6), the hero's receipt split (Q2) | — | drop-backend's small version | yes |

**F76** (the socket's lifetime) runs in lane B after F79. It owns `live-slots.tsx`, which F77 only reads. Lane A runs
F77 → F78 → F80.

## Owner calls (answered 5 Dec 2026)
- **Starter drop:** none for now, it stays parked (O2 holds). Next up never shows `starter`; Get started has 2 steps.
- **Vote:** yes. Polls need a drop-backend task (Q4), then F81.
- **Card bell for drops you haven't joined:** not wanted. No bell on the Home's cards; Q5 dropped.
- **Telegram sign-in:** yes. It needs a drop-backend task (Q8: the bot, the contact check), then F82 adds it to F79's sheet.
- **"Call me with the code" (voice):** removed. Q7 dropped.
- **One account per phone number (V3-6):** yes, whatever the method.
- **Guest live clock (Q1):** "No clock for guests". A guest's hero and live cards show LIVE and the bidding count; the
  clock appears once they sign in and join. Upcoming drops' "starts in" counters still tick, on `X-Server-Time`. No
  guest socket.
- **The "every drop" max lines:** "Keep it, default terms". The lines, including the winner slide's "nobody ever
  spends more than ETB 168 on a drop", show `/config` `defaultDrop`'s maximum, and the owner keeps every public drop on
  the default terms. Cards and the join sheet show each drop's own maximum (`DropSummary.maxSpendSantim` once it
  syncs).
- **The rest:** "Accept all".
  - V3-1: hide player counts below 50.
  - V3-3: hero winners from the last 7 days with a prize worth ≥ ETB 5,000.
  - The default language stays English (ADR-F08).
  - Analytics wait until there's somewhere to send them.
