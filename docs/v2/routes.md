# V2 routes (static export)

The handoff's routes (`/drops/:code/live`, …) use path segments, which a static export can't serve (CLAUDE.md rule 1).
These are the routes we build. Each page is a static file. A drop is picked with `?code=DR-XXXXX` (the public code,
from contract 0.13.0). Pages still accept `?id=<uuid>` until B19 makes `code` required, and
`apps/miniapp/src/lib/links.ts` builds every link (F21). Sheets that the handoff gives an address stay in the URL as
`?sheet=…`, so Android Back closes them. **A phone number never goes in a URL** (A3 reads it from the tab store).

| Screen | Board(s) in `docs/design/frames/` | Route | Task |
|---|---|---|---|
| A1 Welcome | V2Auth | `/welcome` | F33 |
| A2 Phone number | V2AuthPhone, V2AuthPhoneError | `/login` | F33 |
| A3 Enter code | V2AuthCode, V2AuthCodeError, V2AuthCodeResend | `/login/code` | F33 |
| A4 New account | V2AuthProfile | `/signup` | F33 |
| B1 Home | V2Home, V2HomeFirst | `/` | F26 |
| B2 Story | V2Story | `/story?id=how\|prices\|claim` | F35 |
| B3 Practice | Final · Practice · 1 watch a round, · 2 who wins?, · done; Desktop · Practice ×4 (`docs/tasks/F110/design/`) | `/practice`, `/practice/quiz`, `/practice/done` (opened on its own: the title alone) | F35, F110 |
| B3b Practice live | A5Intro, Final · Practice · 3 free round, Desktop · Practice · 3 free round; at its end Done in place (the URL stays) | `/practice/live` | F35, F110 |
| B4 Starter | V2Starter, V2StarterJoin | — parked (O2) | — |
| C1 Drop detail | V2Detail, V2DetailLow, V2DetailJoined, A3cLive | `/drop?code=` | F27 |
| C1b Bid prices | A3bPrices | `/drop?code=&sheet=prices` | F27 |
| C2 Join sheet | V2Join, V2JoinLive, V2JoinLow | `/drop?code=&sheet=join` | F27 |
| C3 Joining | V2Joining | `/drop/joining?code=` (phase 2: only after a top-up) | F27 |
| C4 You're in | V2Joined | `/drop/joined?code=` | F27 |
| C5 Waiting room | V2Waiting | `/drop/wait?code=` | F29 |
| F1 Live room | V2LiveJoined, V2Live, V2LiveLeading, V2LiveLoading, V2LiveFinal, V2LiveLowBal | `/drop/live?code=` | F28 |
| G1 Drops | V2Drops | `/drops` | F26 |
| G2 My drops | V2MyDrops, V2MyDropsFinished, V2MyDropsEmpty | `/me/drops?tab=active\|finished` | F30 |
| G3 Winners | V2Winners | `/winners` | F31 |
| G4 Result | V2Result, D1Won, D3Cancelled, D4NoWinner | `/drop/result?code=` | F29 |
| G5 Bid log | A8BidLog | `/drop/bids?code=` | F31 |
| Winner detail | Final · Winner detail (signed in, guest), Desktop · Winner detail (+ guest) | `/winner?code=` (every public result and bid-log link: `lib/result-href.ts`) | F103 |
| G6 Share sheet | V2Share | `?sheet=share` on `/drop` and `/drop/result` | F31 |
| H0 Me | V2Me, V2MeStates, V2MeLanguage | `/me` (`?sheet=language`) | F30 |
| H1 Wallet | V2Wallet | `/me/wallet` | F34 |
| H1b telebirr hand-over | B3Telebirr | — phase 2 (top-ups off) | — |
| H2 Transactions | V2Transactions, V2TransactionsEmpty | `/me/transactions` | F34 |
| H3 Notifications | V2Notifications, V2NotificationsEmpty | `/me/notifications` | F32 |
| H4 Claim: confirm | E1Confirm | `/claim?code=` | F32 |
| H5 Claim: we'll call | E2CallBack | `/claim/called?code=` | F32 |
| H6 Claim: status | E3Status | `/claim/status?code=` | F32 |
| I1 How it works | F3HowItWorks | `/how-it-works` | F34 |
| I2 Fairness | F4Fairness | `/fairness` | F34 |
| I3 My limits | F5Limits | `/me/limits`, hidden while `flags.saferPlay` is off | F34 (hidden), V11 later |
| I4 Reality check | F7RealityCheck | — parked with safer play (P5) | — |
| I5 Help & support | F6Help | `/help` | F34 |
| Terms | Final · Terms, Desktop · Terms (+ guest); text: the owner's drafts, `docs/legal/` | `/legal/terms?lang=en\|am`, open to anyone | F61, F111 |
| Privacy | Final · Privacy, Desktop · Privacy (+ guest); text: the owner's drafts, `docs/legal/` | `/legal/privacy?lang=en\|am`, open to anyone | F61, F111 |

**Every route exists from F21** as a placeholder (so lanes never add routes to the same files at once), and
`apps/miniapp/src/routes.ts` lists them with the task that builds each.

**Old routes go when their V2 route lands** (no real users yet, so no redirects):
- `/settings` and `/settings/how` → F30 / F34
- `/settings/limits` and `/settings/fairness` → F34
- `/settings/help` → F34
- `/wallet` → F34
- the bid log's `/settings/fairness?id=` → F31
