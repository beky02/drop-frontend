# F80 plan — V3 Home, part 3: the signed-in Home's top

**Auto-approved** (chain and lane mode, lane B; the PM's brief of 5 Dec 2026). The project-lead's scope step is skipped
in lane mode's spirit: the PM wrote the spec today and its brief names the panel (spec-verifier, quality-reviewer,
design-match, money-reviewer, live-clock-reviewer).

## Understanding
A signed-in player opening Home sees, under the header, a greeting by the time of day with a short line about what's
live and what they're in; one Next up card with the single most useful step; on a first visit Get started (2 steps);
their drops as small sideways cards; then F77's Starting soon and the winners. Next up is picked on the phone from what
Home already reads and follows: `Me.pendingClaim`, `/me/drops?tab=active` rows, the two lists, and the room's `you` and
snapshot for the running drops the player is in. It changes in place on socket messages (no read), shows only the
server's numbers, and its Bid back is a priced link to the live room, never a bid or a sheet.

## Doc conflicts and decisions
None needs the owner except the copy in D10. Assumptions and calls (the PM decides technical calls):

- **D1 Order** (BACKEND §5, the spec): outbid → claim → leading → waiting → join; no `starter` (the owner, 5 Dec).
  Nothing matches → no card.
- **D2 Outbid and leading reuse `rowState()`** (your-drops.tsx, which My drops also uses): outbid = its `mOut` (running,
  has bids, not leading, a next fee: bids and spend left); leading = `mLead`; `mEnded` (past the deadline) and a drop
  ended in the cache or by the socket are neither. Running = LIVE or PAUSED, as Home's other cards (a pause doesn't
  make the card vanish and come back). No wallet-balance check: the spec's condition; the room handles a short
  balance and the server decides.
- **D3 Fresh numbers:** the room's `you` (while followed) wins over the row's `mine` (`rowState`'s `fresh`);
  `leaderHandle`, `maxSpendSantim` and `registeredCount` from the room snapshot when there is one, else the row's
  (`leaderHandle`, `mine.maxSpendSantim`) and the lobby's count. Never optimistic.
- **D4 Following:** Next up follows each running row's drop through the card slots (`useFollowedDrop`, counted once per
  drop with Starting soon's card). Your drops' small cards show no clock, so they stop following: the set of followed
  drops stays main's (the player's running drops and the lists' live cards). The followers sit inside the Next up
  section at the top of Home (near the screen).
- **D5 Claim:** `Me.pendingClaim` while it waits on the winner (`waitsOnWinner`: UNCLAIMED, UNREACHABLE; Me's rule).
  Yellow strip: "You won!" (`myDrops.wonChip`) or "We couldn't reach you" (`states.urTitle`); button "Claim your
  prize" (`meSmartButton.claim`) → `/claim?code=…`. No picture: `pendingClaim` carries none and no new read (the
  trophy on the stage instead). A claim waiting on DROP (the call, the delivery) is no Next up: nothing to do.
- **D6 Waiting:** a joined drop in the upcoming list (`isRegistered`) starting within 15 min on the server's clock
  (the slots' offset, the phone's before any, as F77 D10). The countdown (core-ts, mm:ss) and "Go to waiting room"
  (`join.toWaiting`'s words) → `/drop/wait`. At 0 it stays until the lists or the socket say LIVE (no LIVE from a clock).
- **D7 Join:** the first drop of `merged(live, upcoming)` still to play (live first, then the soonest) whose
  `cardAction` is `join`/`joinLive`: "Join · ETB 10" / "Join live · ETB 10" (`dropCard` keys, "Join · Free" for a free
  drop) → its join sheet. A live one shows its clock through its slot (the same slot as its Starting soon card).
- **D8 Greeting:** device hours 05:00–11:59 morning, 12:00–16:59 afternoon, else evening (FRONTEND §4.2: "by device
  time"); re-read each minute. Handle from `/me`. First visit (`onboarding.dropJoined` false): "Welcome to DROP. Here's
  a good first step." instead of the counts.
- **D9 Greeting counts:** live = the live list's drops still to play; "you're in … more" = the joined drops still to come
  (not running; after review S1: the board counts the others). Both
  > 0 → "N drop(s) live · you're in N more"; one of them → its part alone; none → no line.
- **D10 New copy (drafts, to the PM for the owner):** "Good morning, {handle}", "Good afternoon, {handle}" (en, am);
  the plural "drops are live" (am plural); the "you're in N" part alone. **Approved as drafted** by the owner (via
  the PM, 5 Dec 2026), en and am exactly as sent; the JSON checked against the sent lines character by character.
- **D11 Your drops** = F77's small cards for the joined drops still to come: picture, "Tonight · 8:00 PM", name, "✓ You're
  in" (after review S2/D2: a running drop is Next up's and Starting soon's, as on the board). The V2 state lines go:
  `home.mOut` is removed; `home.mOutbid` stays (Next up's strip without a leader handle); `rowState` keeps its keys for
  My drops.
- **D12 Get started** in V3's look (the board): the card style, "Get started" with "1 of 2 done" and its progress bar,
  ✓ Signed in (struck through) and "2 · Free practice · 1 min · Go ›". V3's copy replaces V2's (`gsTitle`, `gsDone`,
  `gs1`, `gs2`, new `go`); the V2 sub-lines and the fold go (`gs1s`, `gs2s`, `gsFold`; the board has neither).
  "Don't show on Home" stays as a small link under the rows: the spec says it hides as today (`checklistHidden`), and
  without it a player who neither practises nor joins could never hide it (deviation: not drawn).
- **D13 Bid back** = a link to `/drop/live?code=…` labelled "Bid back · ETB {nextFeeSantim}" (rule 7, the server's
  fee). No bid from Home, no sheet (rule 7, O38).
- **D14 Spend line** = the room's words (`liveRoom.spend`, the handoff's "6 of 10 bids left · spent ETB 28 of 168")
  copied into `home` as `nuSpend`; spent `ETB 28` unbroken, the maximum without "ETB" (the room's `amountOnly`).
  left = maxBids − bidsUsed, all from `you` (else the row).
- **D15 Phase line** = the handoff's "Hot · each bid puts the clock back to 1:00": `nuPhase` "{phase} · each bid puts
  the clock back to {time}" (the am is the handoff's, = `liveRoom.resets`), the word from `common`'s phase keys by
  kind; no line when the kind is null (0.13.28); red in FINAL and LAST.
- **D16 Copy pasted from the handoff** (`strings/*.json` `home`): `greet` (evening), `greetFirst`, `nextUp`, `outbid`
  (= `myDrops.outbid`), `bidBack` (= `myDrops.bidBack`), `phase`, `spend`, `gsTitle`, `gsDone`, `gs1`, `gs2`, `go`,
  with their sample values made placeholders. V2 words copied into `home` (their pages' namespaces aren't loaded on
  `/`): `myDrops.wonChip`, `meSmartButton.claim`, `join.toWaiting`. Reused in place: `home.mLead`, `home.backLive`,
  `home.bidding`, `home.liveNow`, `home.join`/`joinFree`, `dropCard.joinLive`, `dropCard.startsIn`, `states.urTitle`.
- **D17 Size:** `/` is 285.73 kB with F77+F79 and lane A's hero adds to it. Next up is in the first load (above the
  fold); new styles inline over tokens (no new utilities for every route's stylesheet). If `/` passes 290 kB, the
  signed-in top moves into a lazy part only if it shares no module with another route's first load (F77's lesson).

## Design
- **Reads (unchanged):** `useMe` (`handle`, `onboarding`, `pendingClaim`), `useMyDrops` (active rows), the two lists
  (`HomeScreen`'s `live`/`upcoming`, passed down), the slots' server offset. No new query, no invalidation.
- **Live:** per running row, `useFollowedDrop(row.dropId, {listSettled, ended})` → `live.you`, `live.snapshot`
  (`leaderHandle`, `maxSpendSantim`, `registeredCount`), `live.lobby?.registeredCount`, `live.end`, `live.status`; the
  clock via `useCardClock` (one ticker, server offset); overdue via `useOverdue` (my-drops), as Your drops did. The
  followers report each drop's fresh state into the section's state; `pickNextUp()` decides.
- **`next-up/pick.ts`** (pure): `pickNextUp({ claim, rows, fresh, live, upcoming, serverNowMs })` →
  `{type: "outbid"|"leading", row, fresh} | {type: "claim", claim} | {type: "waiting", drop} | {type: "join", drop,
  action} | null`.
- **`next-up/next-up.tsx`**: the section (followers + the card), lazy (its own chunk, D17: `/` was 290.17 kB with it in the
  first load); `next-up/next-up-card.tsx`: the frame (NEXT UP label,
  pill, count, name, main line, sub line, picture, strip, button, foot) and the per-type bodies.
- **`greeting.tsx`**: the h2 and sub-line.
- **`get-started.tsx`**: V3 card (lazy as today).
- **`your-drops.tsx`**: small cards; `rowState` kept.
- **`signed-in-home.tsx`**: order: greeting, Next up, Get started, Your drops, Starting soon, winners.
- **Error codes:** none new (no write). A failed `/me` or `/me/drops` read: Next up picks from what it has (no claim /
  no outbid), never a made-up state; the greeting waits for `/me` (no handle, no line).
- **Idempotency:** no write in F80 (the hide keeps F26a's one key per action).
- **ETB shown:** Bid back fee = `you.nextFeeSantim` (else `row.mine.nextFeeSantim`); spent = `you.spentSantim`; max =
  snapshot or row `maxSpendSantim`; Join = the drop's `entryFeeSantim` via `cardAction`. All `formatEtb` at render.
- **i18n keys (home, both languages, one F80 block):** `greetMorning`, `greetAfternoon`, `greetEvening`, `greetSub`,
  `greetLive`, `greetMine`, `greetFirst`, `nextUp`, `nuPhase`, `nuOutbid`, `nuBidBack`, `nuSpend`, `nuWon`, `nuClaim`,
  `nuToWaiting`, `go`; changed: `gsTitle`, `gsDone`, `gs1`, `gs2`; removed: `gs1s`, `gs2s`, `gsFold`, `mOut`,
  `mOutbid`.

## Screens and states
| frame | route | state | how a test reaches it | screenshot |
|---|---|---|---|---|
| V3 Home (Next up outbid) | `/` | outbid: greeting with counts, Next up outbid, Your drops small cards | mock db: the user in Galaxy (live) and LG; fake live: Galaxy's room snapshot (leader Meron) + `you` (bids used, not leader) | `home-signed-in-outbid-{en,am}` |
| V3 Home | `/` | leading | the same, `you.isLeader` true | `home-signed-in-leading-{en,am}` |
| V3 Home | `/` | claim | db `me.pendingClaim` UNCLAIMED | `home-signed-in-claim-{en,am}` |
| V3 Home | `/` | waiting | db: a joined drop starting in 10 min, not in a live drop | `home-signed-in-waiting-{en,am}` |
| V3 Home · first visit (without the starter) | `/` | first visit: "Welcome to DROP…", Next up join, Get started 1 of 2 | db onboarding first visit, no rows | `home-signed-in-first-{en,am}` |
| V3 Home | `/` | none (nothing matches) | unit test only | — |

## Files
- `docs/tasks/F80/{plan,report}.md`, `spec.md` status.
- `apps/miniapp/src/features/home/next-up/pick.ts` (+ `pick.test.ts`): the pure pick.
- `apps/miniapp/src/features/home/next-up/next-up.tsx` (+ `next-up.test.tsx`): the section, followers, card.
- `apps/miniapp/src/features/home/next-up/next-up-card.tsx`: the card frame and bodies.
- `apps/miniapp/src/features/home/greeting.tsx` (+ `greeting.test.tsx`).
- `apps/miniapp/src/features/home/get-started.tsx` (+ `get-started.test.tsx`): V3 card.
- `apps/miniapp/src/features/home/your-drops.tsx` (+ `your-drops.test.tsx`): small cards.
- `apps/miniapp/src/features/home/signed-in-home.tsx`: the order.
- `packages/i18n/src/messages/home/{en,am}.json`: keys above.
- `e2e/home-signed-in.spec.ts`: the screens above, the no-extra-socket check.
- **Outside `owns` (lane A doesn't touch them):**
  - `apps/miniapp/src/features/home/small-card.tsx`: a `live` flag (the "Live now" line for a running drop). F77
    built it for F80.
  - `e2e/home.spec.ts`: its returning states asserted Your drops' V2 state lines and the fold (`first-folded`): now the
    small cards' "You're in" and no fold state. F77's file; F78 adds its guest hero states there too, so the merge may
    touch it.
  - `apps/miniapp/src/features/home/home-checklist.test.tsx` / `home-screen.test.tsx`: only where they assert the
    removed fold or Your drops' state lines.

## Acceptance criteria → tests
| AC | test | proves |
|---|---|---|
| 1 | `next-up/pick.test.ts` "outbid first…", "claim comes before leading…", "leading…", "leading comes before waiting", "waiting…", "join…", "none when nothing matches", "no outbid without bids made, without bids left, or once the drop is done", "is 15 minutes on the server's clock…" | the order and each type |
| 1 | `next-up/next-up.test.tsx` "outbid ⇄ leading on a you message, no request" | a `you` message flips the card; MSW sees no request |
| 1 | `next-up.test.tsx` "Bid back's price is you.nextFeeSantim", "the spend line from you" | the server's numbers |
| 1 | `get-started.test.tsx` "two steps, 1 of 2 done" | Get started at 2 steps |
| 1 | `greeting.test.tsx` time of day, counts, first visit | greeting |
| 2 | `e2e/home-signed-in.spec.ts` `home-signed-in-{outbid,leading,claim,waiting,first}-{en,am}` with `checkScreen()` | screens |
| 3 | `e2e/api-calls.spec.ts` (F75's per-endpoint budgets, signed in) + `next-up.test.tsx` "follows only what Home followed before" (the fake server's subs) | no new reads, no extra socket |
| 4 | `pnpm verify` | the gate, routes < 290 kB |

## Risks
- **Money:** every amount from `you`/the row/the drop; no arithmetic beyond bids left (an integer count). Bid back is a
  link. money-reviewer.
- **Live/clock:** stale `you` after a resubscribe (`you` null → the row's numbers, never "leading" from an old read
  when followed? `rowState` with `fresh` null uses the row); overdue and ended drop out; the clock through
  `useCardClock` (frozen and dimmed when not live). live-clock-reviewer.
- **Privacy:** only handles (`leaderHandle`), never a phone mask.
- **A11y:** the card is an `article` labelled by its name; the strip is text; buttons 52 px; Amharic ≥ 13 px.
- **Bundle:** `/` near the gate with lane A's hero (D17); the home namespace grows on `/drops`, `/drop/wait`,
  `/drop/result`, `/drop/bids` (≈ 0.3 kB).

## Out of scope
The hero (F78), the starter, kits (F83), the vote (F81), analytics, the live room, the bell and wallet chip (V2's
header stays), a balance check on outbid.

## Sub-tasks
None (M–L, ~3 h).
