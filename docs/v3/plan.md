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
  - the card bell for drops you haven't joined;
  - launch mode;
  - a guest's live clock;
  - Telegram;
  - the voice code.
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
| later | Kits row and big cards (Q3), polls (Q4), the card bell (Q5), launch mode (Q6), a guest's live clock (Q1), Telegram (Q8) | — | drop-backend tasks | yes |

**F76** (the socket's lifetime) runs in lane B after F79. It owns `live-slots.tsx`, which F77 only reads. Lane A runs
F77 → F78 → F80.

## Owner calls (asked 5 Dec 2026)
1. The starter drop: O2 said "no starter drop", and V3 brings it back.
2. Sign-in methods: Telegram and the voice code.
3. The default language: ADR-F08 says English, and V3 says Amharic.
4. The lines that promise "max ETB 168" for every drop, when admin can set other terms per drop.

V3-1 to V3-6 take the handoff's suggested defaults unless the owner says otherwise. Analytics (FRONTEND §10) waits:
the app has no analytics pipeline.
