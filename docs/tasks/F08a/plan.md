# F08a — plan: the result screen (D1–D4)

Branch `task/F08a-results`, from main `4ad1e11`.

**Plan gate (23 Nov 2026), the user's answers:** Q1 plan and split approved as written · Q2 the bid log link is **left
out** (C1): a follow-up for F10's Fairness screen (F4), which owns bid logs · Q3 the drafted copy, money lines included,
as written (Amharic drafted and listed for the copywriter) · Q4 write contract request 016 (doc only, A3). Contract 0.10.0 (the user's call at Phase 0: drop-backend's 0.11.0
changes the claim and admin endpoints only, nothing F08 reads; sync before F09).

F08 is two unrelated areas (a REST read and screen; an offline engine that reuses the live room), so it is split
(§ Sub-tasks). This plan details **F08a** only. F08b gets its own plan when it starts.

## Understanding

When a drop ends, the user lands on `/drop/result?id=` (the live room, the waiting room and Detail send them there;
Home's Results tab links to it). The page reads `GET /drops/{id}/result` and draws what the server says happened:
the user won (D1: a restrained celebration and "Claim my prize"), someone else won (D2: the winner, the user's bids and
spend, the drop's total bids and the next drop), the drop was cancelled (D3: the reason and the refunded amount) or
nobody bid (D4). The page charges nothing and decides nothing: "won" is `mine.won`, every amount is the API's santim.
A result that isn't final yet says so and asks again until it is.

## Doc conflicts and decisions

**Conflicts found:**
- **C1 — the bid log link.** design-spec §4 D2 and PRD S5 ask for "See the full bid log", but no bid-log screen exists
  (the live room's "Full bid log" key is unused), no frame designs one, and the contract has only the JSON list
  `GET /drops/{id}/bids` and a CSV file `GET /public/drops/{id}/log.csv`. *Gate question.*
- **C2 — no D frames, no D copy.** `docs/design/frames/` is empty and `docs/design/copy/*.json` has no D1–D4 strings.
  The layout follows design-spec §4 D1–D4 and PRD §5.2 D / S5; the copy below is new, drafted from PRD wording.
  Money lines are copy about money (CLAUDE.md): *gate question*.
- **C3 — PRD "You placed 4 bids (ETB 18)"** counts bid fees only (PRD v2 had no entry fee); `mine.spentSantim` has no
  description in `DropResult`, and the same field in `DropMe` is "entry fee + bid fees paid from the balance" (the mock
  agrees). D2 labels it "You spent" (the total, entry included) and never splits it. *Assumption A2.*
- **C4 — TDD §9 `/drop/:id/result`** → `/drop/result?id=` (ADR-F01, settled). PRD "joining is free / ETB 158" → amounts
  from the API (design-spec §8.5).
- **C6 — the final hash (found at review, S1).** TDD §8.1 says the final hash is shown on the result screen and the
  contract sends `finalHash`; design-spec §4 D1–D4 doesn't show it. Not shown in F08a; it goes with the bid log to
  F10's Fairness screen (F4), as gate Q2 decided for the log (follow-up).
- **C5 — the result operation declares only a 200.** The mock answers 404 for an unknown drop; the screen handles
  `NOT_FOUND`/`VALIDATION`/`NETWORK`/anything else as Detail and B1 do. A doc-only contract request asks for the
  errors, `mine.spentSantim`'s meaning and when `refundedSantim` is set (*A3*, after the gate).

**Design-spec §8 corrections that apply:** §8.5 (no fee or max-spend literal: every amount is `spentSantim` or
`refundedSantim` from the API). §8.2 (the claim's name is locked) is F09's.

**Decisions (mine, unless a gate question says otherwise):**
- **D1 — sources.** `resultQuery` (new, `GET /drops/{id}/result`) and `dropQuery` (existing, for the product name and
  photo) in parallel, both enabled once the session settles, both spectator reads without a session. D2 adds the
  first `dropsQuery(api, "upcoming", signedIn)` item (the contract orders upcoming by soonest start) as "Next drop";
  Home shares the cache.
- **D2 — the view is a pure function** `resultView(result)` → `won | lost | cancelled | postponed | noWinner |
  pending`:
  - `mine.won === true` → **won** (D1), for AWARDED/CLOSED with "Claim my prize"; FULFILLED/FORFEITED → "See prize
    status" (the claim page shows delivered or forfeited; no confetti, no "we'll call you" line).
  - CANCELLED → **cancelled** (D3); POSTPONED → **postponed** (D3's variant: the drop never ran).
  - NO_WINNER, or an ended status with no `winnerHandle` → **noWinner** (D4).
  - AWARDED/CLOSED/FULFILLED/FORFEITED with a `winnerHandle` and not `mine.won` → **lost** (D2).
  - SCHEDULED/LIVE/PAUSED/DRAFT → **pending**.
  Never compares `winnerHandle` with the user's handle (AC 2).
- **D3 — pending.** "The result isn't in yet": for LIVE/PAUSED "It shows here as soon as the drop ends" + "Watch live"
  (→ `/drop/live?id=`), refetched every 3 s while it stays LIVE/PAUSED (the room hands over on the socket's `closed`,
  which can reach the phone before the REST read says AWARDED); for SCHEDULED/DRAFT "This drop hasn't started yet" +
  "See details" (→ `/drop?id=`), no refetch. No socket on this page.
- **D4 — the celebration** is a new `Confetti` in `packages/ui`: about 14 small pieces in token colours, one fall of
  ~1.6 s, `aria-hidden`, `pointer-events-none`, behind `motion-safe:` and not rendered at all when
  `useReducedMotion()` is true. Only on D1 for AWARDED/CLOSED. Keyframes in `packages/ui/styles.css` beside the others.
- **D5 — layout** (360 × 800, as B1's shell): top bar with Back (→ `/?tab=results`) and the visible `h1` "Result" in
  every state (the exported HTML's heading and `routes.ts`'s `headingKey`), then the state's own `h2` headline inside a
  polite live region, so the outcome is read when it replaces the skeleton (TDD §9: announce the result).
  - D1: `ProductPhoto`, confetti over it, "You won the {product}!", the line, a full-width primary link "Claim my prize".
  - D2: `ProductRow`, "{handle} won the {product}", "Thanks for taking part.", a `SheetRows` card (Your bids · You spent
    when `mine` is there; Bids in this drop always), "Next drop" with Home's `DropCard`/`DropBadge`/`cardAction`, and
    "See upcoming drops" when there is none.
  - D3: "This drop was cancelled", the reason (the admin's public text, rendered as text), the refund line when
    `refundedSantim > 0`, "See upcoming drops". Postponed: "This drop was postponed", "It won't take place as planned.",
    its refund line (entry only), the same link.
  - D4: "No winner this time", "Nobody bid in this drop, so nobody won it. The product goes to a later drop." (PRD
    §4.5), the user's two rows when `mine` is there, "See upcoming drops".
- **D6 — states before the result:** G1 skeleton while loading; `NETWORK` on either read → G3 with "Try again"
  (refetches both); `NOT_FOUND`/`VALIDATION` or an id that isn't a UUID → "This drop isn't available" + "See upcoming
  drops" (Detail's copy); anything else → `GenericError`. The next-drop read failing hides the card only.
- **D7 — query key.** `queryKeys.result(id, signedIn)` = `["result", id, signedIn]`; `isUserScopedKey` treats
  `["result", id, false]` as public (a spectator's answer has no `mine`), anything else as the user's; a row in
  queries.test.ts. Stale for 30 s (`DROPS_STALE_MS`): an ended result only changes when a prize is delivered or
  forfeited.
- **Assumptions:** **A1** a `refundedSantim` of 0 or null means no line (nothing to say; free tokens given back aren't
  in the result). **A2** `mine.spentSantim` is entry + bid fees, as in `DropMe`. **A3** a doc-only contract request
  (016) asks: the result's errors, `mine`'s required fields and `spentSantim`'s meaning, whether `refundedSantim` is null
  until the refund lands (PRD §4.6: within an hour). **A4** a cancelled drop's reason can be long; it wraps.

## Design

| Layer | What |
| --- | --- |
| Contract | `GET /drops/{dropId}/result` → `DropResult`; `GET /drops/{dropId}` → `DropDetail`; `GET /drops?status=upcoming` |
| `packages/api` | `queryKeys.result`, `resultQuery(api, id, signedIn)` (`asSpectator` when `signedIn` is false), `isUserScopedKey` row |
| MSW | one handler change: a result read without a token gets `mine: null`, `refundedSantim: null` ("for the caller"). The mock already serves D1–D4 (`FIXTURE_IDS.won/lost/cancelled/noWinner`) and the live Galaxy as not ended. States only one feature needs are set on `mock.db` (a refund, a postponed drop, FULFILLED) |
| Feature | `apps/miniapp/src/features/result/result-view.ts` (pure), `result-screen.tsx` (`ResultRoute`, `ResultScreen`) |
| UI | `packages/ui/src/confetti/Confetti.tsx` (+ story, test); reuse `ProductPhoto`, `ProductRow`, `SheetRows`, `DropCard`, `States`, `buttonClass`, `noBreak` |
| Route | `apps/miniapp/app/drop/result/page.tsx` → `<ResultRoute />`; `useSearchParams` inside `<Suspense>` with the loading shell as fallback |

- **Error codes:** `NETWORK` → G3; `NOT_FOUND`, `VALIDATION` → not available; `CONSENT_REQUIRED` → A1 (the app's
  QueryClient); else → generic error. No write, so no idempotency key.
- **Amounts shown:** `mine.spentSantim` (D2, D4), `refundedSantim` (D3, postponed), the next drop's `entryFeeSantim` on
  its card (Home's `DropCard`). Each through `useFormatEtb()` and `noBreak()` inside text.
- **i18n keys (am + en), all new under `result`:** `title`, `wonTitle`, `wonBody`, `claim`, `lostTitle`, `lostBody`,
  `yourBids`, `spent`, `totalBids`, `nextTitle`, `cancelledTitle`, `reason`, `refunded`, `postponedTitle`,
  `postponedBody`, `noWinnerTitle`, `noWinnerBody`, `pendingTitle`, `pendingLive`,
  `pendingScheduled`. Reused: `claim.status`, `states.watch`, `states.nextDrops`,
  `home.details`, `detail.notFound`, `common.back`.

Draft English copy (gate question 3):

| Key | en |
| --- | --- |
| `wonTitle` | You won the {product}! |
| `wonBody` | It's yours, free. We'll call you to agree a delivery time and place. |
| `claim` | Claim my prize |
| `lostTitle` | {handle} won the {product} |
| `lostBody` | Thanks for taking part. |
| `yourBids` / `spent` / `totalBids` | Your bids / You spent / Bids in this drop |
| `cancelledTitle` / `reason` | This drop was cancelled / Reason |
| `refunded` | {amount} is back in your balance. *(review M1: was "…: your entry fee and bids."; PRD S5's sentence, no breakdown)* |
| `postponedTitle` / `postponedBody` | This drop was postponed / It won't take place as planned. |
| `noWinnerTitle` / `noWinnerBody` | No winner this time / Nobody bid in this drop, so nobody won it. The product goes to a later drop. |
| `pendingTitle` | The result isn't in yet |
| `pendingLive` / `pendingScheduled` | It shows here as soon as the drop ends. / This drop hasn't started yet. |

## Screens and states

No D frames are exported: each is checked against design-spec §4 and PRD S5.

| Frame | Route | State | How a test reaches it | Screenshot |
| --- | --- | --- | --- | --- |
| D1 | `/drop/result?id=` | won (AWARDED) | `FIXTURE_IDS.won` | `result-won-{am,en}` |
| D1 | same | won, confetti held mid-fall (0.9 s) | `FIXTURE_IDS.won`, animations paused | `result-celebration-{am,en}` |
| D1 | same | won, prize delivered (FULFILLED) | `mock.db`: the won result's status FULFILLED | `result-delivered-{am,en}` |
| D2 | same | lost, with the user's bids and next drop | `FIXTURE_IDS.lost` | `result-lost-{am,en}` |
| D2 | same | lost, user not in the drop | `mock.db`: `mine` null on the lost result | `result-lost-watcher-{am,en}` |
| D3 | same | cancelled, refunded | `mock.db`: refund + `mine` on the cancelled result | `result-cancelled-{am,en}` |
| D3 | same | cancelled, user not in it | `FIXTURE_IDS.cancelled` | `result-cancelled-watcher-{am,en}` |
| D3 | same | postponed, entry refunded | `mock.db`: cancelled drop and result set to POSTPONED | `result-postponed-{am,en}` |
| D4 | same | no winner | `FIXTURE_IDS.noWinner` | `result-no-winner-{am,en}` |
| — | same | not final yet (live) | `FIXTURE_IDS.galaxy` (LIVE) | `result-pending-{am,en}` |
| G3 | same | offline | scenario `result:NETWORK` | `result-offline-{am,en}` |
| — | same | not available | `?id=demo-drop` | `result-not-found-{am,en}` |
| D4 | same | no winner, with the user's own rows | `mock.db`: `mine` on the no-winner result | `result-no-winner-mine-{am,en}` |
| G1 | same | loading | the result's read held (e2e), a held request (unit), the exported HTML (smoke) | `result-loading-{am,en}` |

## Files

- `docs/tasks/F08/spec.md`, `docs/tasks/F08a/spec.md`, `docs/tasks/F08b/spec.md`, `docs/tasks/README.md` — the split.
- `docs/tasks/F08a/plan.md`, `report.md` — this task.
- `packages/api/src/queries.ts` — `queryKeys.result`, `resultQuery`, `isUserScopedKey`.
- `packages/api/src/queries.test.ts` — the key's rows, the spectator read sends no token.
- `packages/ui/src/confetti/Confetti.tsx`, `Confetti.stories.tsx`, `Confetti.test.tsx` — D1's celebration.
- `packages/ui/src/index.ts` — export `Confetti`.
- `packages/ui/styles.css` — the confetti keyframes and `--animate-confetti`.
- `packages/ui/README.md` — the new component's row.
- `packages/i18n/src/messages/en.json`, `am.json` — `result.*`.
- `packages/i18n/README.md` — the new Amharic drafts for the copywriter.
- `apps/miniapp/src/features/result/result-view.ts`, `result-view.test.ts` — the status → screen mapping.
- `apps/miniapp/src/features/result/result-screen.tsx` — the route and every state.
- `apps/miniapp/src/features/result/result.test.tsx` — the screen on the app's wiring against the shared mock.
- `apps/miniapp/app/drop/result/page.tsx` — mounts `ResultRoute`.
- `apps/miniapp/src/routes.ts` — `headingKey: "result.title"`, task F08a.
- `apps/miniapp/src/features/README.md` — the result feature's line.
- `e2e/result.ts`, `e2e/screens.spec.ts`, `e2e/a11y.spec.ts` — D1–D4 states at 360 × 800 in am and en, and axe on each.
- `packages/api/src/index.ts` — export `resultQuery`.
- `packages/api/src/mocks/handlers.ts` — a result read without a token gets no `mine`/`refundedSantim` ("for the caller").
- `packages/ui/src/stories.test.tsx` — the Confetti story's coverage and state rows.
- `docs/contract-requests/016-result-errors-and-amounts.md` — A3 (doc only), if the gate agrees.
- `docs/tasks/BACKLOG.md` — tick F08's rows, add F08a's follow-ups at finish.

## Acceptance criteria → tests

Test files: `result-view.test.ts` (RV), `result.test.tsx` (R), `Confetti.test.tsx` (C), `queries.test.ts` (Q).

| AC | Test | How it proves it |
| --- | --- | --- |
| 1 | RV › "maps every status" | every `DropStatus` → its view, exhaustively |
| 1 | R › "D1: won shows the product, the celebration and Claim my prize to /claim" | `FIXTURE_IDS.won`: headline with the product, link `href` `/claim/?id=…`, confetti, Back to Results |
| 1 | R › "D1 once the prize was delivered: See prize status, no celebration, no call line" | FULFILLED on `mock.db` |
| 1 | R › "D2: lost shows the winner, the user's bids and spend, total bids and the next drop" | `FIXTURE_IDS.lost`: Abel_77, rows 1 / ETB 22 / 412, the LG 55" TV card "Join · ETB 10" |
| 1 | R › "D2 for someone who wasn't in the drop: only the drop's total, none of theirs"; "D2 with no upcoming drop: See upcoming drops instead of a card" | `mine` null; empty upcoming list |
| 1 | R › "D3: cancelled shows the reason and the refund, entry fee included" | refund 1,500 santim → "ETB 15 is back…", reason row |
| 1 | R › "D3: postponed shows its own title and the entry fee's refund" | POSTPONED + 1,000 santim |
| 1 | R › "D4: no winner, with the user's own bids and spend when they were in it" | `FIXTURE_IDS.noWinner`; then `mine` set |
| 2 | R › "won only from mine.won: the user's own handle as winner without mine.won is D2, and mine.won with another's is D1" | `winnerHandle: "Selam_42"` + no win → D2, no claim; `mine.won` with Abel_77 → D1 |
| 2 | RV › "never reads the handle: the user's own handle as winner without mine.won is a loss, another's with it a win"; "won only from mine.won: claim while AWARDED (or CLOSED), the prize's status once it is delivered or forfeited" | the same at the unit level |
| 3 | R › "amounts only as the API sends them: no refund line without a refund (null or 0)" | refund null and 0 → no line; D2's "ETB 22" exact |
| 4 | C › "plays once: gone after every piece has fallen, and a re-render doesn't start it again"; "renders nothing under prefers-reduced-motion, also when it is switched on while shown"; "is decoration only: …" | |
| 4 | R › "D1 under reduced motion has no confetti" | the page with reduce |
| 5 | R › "a result that isn't final says so and is fetched again until it is" | LIVE → "isn't in yet", one read per 3 s; db AWARDED → D2; then no more reads |
| 5 | R › "a scheduled drop's result says it hasn't started and isn't fetched again" | one read in 10 s |
| 6 | `e2e/screens.spec.ts` › `result-*`; `e2e/a11y.spec.ts` › "result … has no axe violations in …" | every row of Screens and states, am and en, looked at; axe on each |
| — | R › "offline: G3, and Try again reads the result again"; "an id that isn't a drop's, or a drop that doesn't exist: …"; "the drop's detail can't be read: G3 rather than a headline without the product"; "any other refusal (a 403 on the drop's read): the generic error with Try again"; "the outcome is announced: the headline lands in a polite live region that was there while loading" | D5, D6 |
| — | Q › "resultQuery (F08a) › reads GET /drops/{dropId}/result, …"; "the spectator's read sends no token and gets no caller's part …"; `isUserScopedKey` table | D7 |

## Risks

- **Money (shown, not moved).** A wrong label could misstate what came back: amounts only from `spentSantim` and
  `refundedSantim`, no arithmetic, no line when absent; copy at the gate; money-reviewer.
- **Privacy.** The page shows handles only (winner and none other); no phone number anywhere. Spectator reads strip the
  token so a cached anonymous answer never holds `mine`; a hand-over removes the user's result (`isUserScopedKey`).
- **Accessibility.** The headline in a polite live region, one `h1`, confetti `aria-hidden` and absent under reduced
  motion, links ≥ 48 px. a11y-i18n reviews.
- **Bundle.** One new route chunk and a CSS-only confetti; no dependency. perf-budget compares the size-limit figures.
- **Live/clock.** None: no socket, no countdown on this page. The 3 s refetch runs only while the result says
  LIVE/PAUSED.

## Out of scope

The bid-log link and screen (gate Q2: F10's Fairness, F4), the share card, the claim screens (F09), F7's reality check
(F06c), the practice drop (F08b), the contract sync (its own PR).

## Sub-tasks

- **F08a** (this plan) — the result screen D1–D4, `resultQuery`, the confetti.
- **F08b** — the practice drop A5a–c: `packages/practice`'s engine and bots, the live room in practice mode, A5a's
  intro and A5c's result. Its own branch and plan.
