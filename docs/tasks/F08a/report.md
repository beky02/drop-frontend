# F08a — report: the result screen (D1–D4)

Branch `task/F08a-results` from main `4ad1e11`. Plan: [`plan.md`](plan.md).

## Review brief

- **Read layer** — `packages/api/src/queries.ts` (`queryKeys.result`, `resultQuery`: spectator read strips the token;
  `isUserScopedKey` treats `["result", id, false]` as public), `index.ts`; the mock's result handler gives a tokenless
  read no `mine`/`refundedSantim` (`mocks/handlers.ts`).
- **Screen** — `apps/miniapp/src/features/result/result-view.ts` (status + `mine.won` → won/lost/cancelled/postponed/
  noWinner/pending; never the handle) and `result-screen.tsx` (`ResultRoute`: two reads once the session settles, one
  `Shell` in every state with the headline in a polite live region, D1–D4 bodies, the next drop as Home's card, a 3 s
  refetch only while LIVE/PAUSED); `app/drop/result/page.tsx`, `routes.ts`.
- **Kit** — `packages/ui/src/confetti/` (fixed pieces, one fall, native `animationend`, none under reduced motion),
  its keyframes in `styles.css`, story and coverage rows.
- **Copy** — `result.*` in en and am (`packages/i18n`), drafted without a frame.
- **Risk** — money shown, not moved: "You spent" (`mine.spentSantim`), the refund lines (`refundedSantim`, only when
  > 0); a win only from `mine.won`; privacy (handles only); the live region and confetti (a11y).
- **User's decisions (plan gate):** split F08 → F08a/F08b; bid-log link left out (F10's Fairness); the drafted copy,
  money lines included; contract request 016 (doc only). Phase 0: build on contract 0.10.0 (0.11.0 is claims/admin).
- **Not done on purpose:** bid log, share card, claim screens (F09), F7, practice (F08b), the contract sync.

## Automated gate

`pnpm verify` passed on the first run (`5093c31` + docs), with the user's `pnpm dev` up on :3000 (it answered 200).

| Check | Result | Command |
| --- | --- | --- |
| typecheck, lint (boundaries), Vitest | PASS: api 446, core-ts 140 (golden rows unchanged), config 57, telebirr 15, i18n 19, ui 471, live 222, miniapp 843, scripts/e2e 118 = 2,331 | `pnpm check` |
| i18n keys | PASS: am has every en key with the same placeholders (the 1 `TODO(am)` is main's `admin.signInTitle`) | `node scripts/check-i18n.mjs` |
| contract types, Prettier, static export (source) | PASS | `pnpm check` |
| live build + static export (out) | PASS: one HTML per route, `/drop/result` included; no MSW in `out/` | `pnpm build` |
| size-limit (live build) | PASS: `/drop/result` **259.66 kB** gz (new screen; was the placeholder), `/drop/live` 268.75 (267.79 at F07a: +0.96), `/drop` 267.64 (+0.99), `/drop/wait` 259.79 (+0.95), `/` 259.41 (+0.99); the ~1 kB on every route is the `result.*` strings in both catalogues (the shared messages chunk, F07a P4). All under 300 kB | `pnpm size` |
| Playwright live build | PASS 14 | `playwright test --project=live` |
| Playwright mock build (smoke, axe, flows) | PASS 296, incl. 24 new result axe runs (12 states × am/en) and the route's smoke rows | `playwright test --project=static` |
| Playwright dev | PASS 2 | `E2E_DEV=1 playwright test --project=dev` |
| Storybook (axe, 48 px, Amharic, 360 px) | PASS 244, incl. `Confetti › Celebrate` × am/en | `E2E_STORIES=1 playwright test --project=stories` |
| Screens | 24 `result-*` PNGs | `pnpm screens --grep "result-"` |

No test passed only on a retry.

**Final run after round 1** (`9f3f6dd` + docs): `pnpm verify` PASS. Vitest: api 446, core-ts 140, config 57, telebirr
15, i18n 19, ui 472, live 222, miniapp 846, scripts/e2e 118 = 2,335. Playwright: live 14, static 299 (**1 flaky**, see
Gaps), dev 2, stories 244. size-limit: `/drop/result` **259.59 kB** gz, `/drop/live` 268.70, `/drop` 267.60,
`/drop/wait` 259.74, `/` 259.36, all under 300 kB. Screens re-shot: 28 `result-*`.

## Acceptance criteria

| AC | Status | Evidence |
| --- | --- | --- |
| 1. Each final status shows its screen | MET | `result-view.test.ts` "maps every status" (all 11 `DropStatus` values); `result.test.tsx` D1 (claim link `/claim/?id=…`), D1 delivered, D2 (rows 1 · ETB 22 · 412, the next drop "Join · ETB 10"), D2 watcher, D2 without an upcoming drop, D3 (reason, "ETB 15 is back in your balance."), postponed, D4 with and without the user's rows: pass. Screens `result-*`. |
| 2. "You won" and the claim entry only from `mine.won` | MET | `result.test.tsx` "won only from mine.won: …" and `result-view.test.ts` "never reads the handle: …": the user's own handle as winner without `mine.won` → D2, no claim link, no confetti; `mine.won` with Abel_77 → D1. Pass. |
| 3. Amounts are the API's santim via `formatEtb()`; no line when absent | MET | `result.test.tsx` "amounts only as the API sends them: no refund line without a refund (null or 0)" and "only the amounts the API sends: mine without spentSantim shows no spend row"; exact "ETB 22", "ETB 15", "ETB 10". Self-review greps: no arithmetic, no literal. |
| 4. The celebration plays once and not under reduced motion | MET | `Confetti.test.tsx` (4 tests: once, reduced motion incl. switched on while falling, decoration only, no single-meaning token); `result.test.tsx` "D1 under reduced motion has no confetti". Screens `result-celebration-*` (held at 0.9 s, over the photo). |
| 5. A result that isn't final says so and is fetched again until it is | MET | `result.test.tsx` "a result that isn't final says so and is fetched again until it is" (LIVE → one read per 3 s → AWARDED → D2 → no more reads), "a paused drop's result is asked again too …", "a scheduled drop's result says it hasn't started and isn't fetched again". Pass. |
| 6. D1–D4 match design-spec in am and en at 360 × 800 | MET (against design-spec text and PRD S5; no frame exported) | 14 states × am/en `e2e/screenshots/result-*`, looked at after the fixes; axe on every state (28 runs). design-match's one MAJOR (D1) fixed. |

## Tests proven

Each new test was green, then failed against the break, then green again once restored.

| Test | What was broken |
| --- | --- |
| Q › "the spectator's read sends no token and gets no caller's part" | `resultQuery` sent the token on the spectator's read (`middleware: []`) |
| Q › `isUserScopedKey` "every queryKeys entry is classified" | `result` dropped from the public roots |
| C › "plays once: gone after every piece has fallen, …" | the layer never removed itself after the last `animationend` |
| C › "renders nothing under prefers-reduced-motion, …" | the reduced-motion check removed (`shown = !done`) |
| RV › "never reads the handle: …" | `winnerHandle === "Selam_42"` also counted as a win |
| RV › "not final yet: live or paused is asked again, scheduled isn't" | LIVE/PAUSED mapped to `running: false` |
| RV › "won only from mine.won: claim while AWARDED (or CLOSED), …" | FORFEITED treated like AWARDED (claim) |
| R › "D1: won shows the product, the celebration and Claim my prize to /claim" | the claim link pointed at `/drop/?id=` |
| R › "D1 once the prize was delivered: …" | confetti on every win (`celebrate={view?.kind === "won"}`) |
| R › "D1 under reduced motion has no confetti" | Confetti's reduced-motion check removed |
| R › "D2: lost shows the winner, the user's bids and spend, …" | "Your bids" showed the drop's total |
| R › "D2 with no upcoming drop: …" | no fallback link when the list is empty |
| R › "won only from mine.won: … is D2, and mine.won with another's is D1" | the handle check above |
| R › "amounts only as the API sends them: no refund line without a refund (null or 0)" | a 0 refund shown (`santim === null` only) |
| R › "D3: postponed shows its own title and the entry fee's refund" | the cancelled refund line used for postponed |
| R › "a result that isn't final says so and is fetched again until it is" | no refetch (`refetchInterval` → false) |
| R › "a scheduled drop's result says it hasn't started and isn't fetched again" | refetch every 3 s whatever the status |
| R › "offline: G3, and Try again reads the result again" | Try again didn't refetch the result |
| R › "an id that isn't a drop's, or a drop that doesn't exist: …" | the UUID guard removed (a read went out) |
| R › "the drop's detail can't be read: G3 rather than a headline without the product" | only the result's error considered |
| R › "any other refusal (a 403 on the drop's read): the generic error with Try again" | every non-network code shown as not available |
| R › "the outcome is announced: …" | the loading state rendered its own `Shell` (the region remounted) |

**Round 1 (review fixes, `9f3f6dd`).** Each test failed before its fix (or against the break, where the code already
held) and passed after it:

| Finding | Test | Before → after |
| --- | --- | --- |
| D1 | R › "D2 for someone who wasn't in the drop: only the drop's total, none of theirs, and no thanks for taking part" | failed (the thanks line was there) → passes |
| M1 | R › "D3: cancelled shows the reason and the refund, entry fee included"; "D3: postponed shows its own title and the entry fee's refund" (now "ETB 15 / ETB 10 is back in your balance.") | failed (the old breakdown) → pass |
| D2 | R › "D1: won shows the product, the celebration and Claim my prize to /claim" (confetti inside the photo's wrapper, outside the headline's region) | failed (layer over `<main>`) → passes |
| D3 | C › "uses no token kept for one meaning: not the tag's yellow, not the Final phase's red" | failed (`bg-tag`, `bg-phase-4`, `rounded-[1px]`) → passes |
| Q1 | R › "a paused drop's result is asked again too (the same rule as the copy: not final, running)" | passed on the old code; failed when the interval skipped PAUSED while the view still said running; passes with the interval derived from `resultView` |
| S4 | R › "only the amounts the API sends: mine without spentSantim shows no spend row" | passed (the guard held); failed with the guard removed; restored |

## Self-review

- **Server is right:** read-only page; won only from `mine.won`; nothing optimistic; no cache patching. PASS
- **Money:** santim from the API to `useFormatEtb()` + `noBreak()`; no `/ 100`, `toFixed`, `parseFloat` or literal;
  no arithmetic on amounts. PASS
- **Clock:** no countdown on this page; no `Date.now()` or `setInterval` (TanStack's `refetchInterval` only). PASS
- **Idempotency:** no write on this page. N/A
- **New values:** `spentSantim` → "You spent" only; `refundedSantim` → the refund line only; `bidsUsed` → "Your bids";
  `totalBids` → "Bids in this drop"; the next drop's `entryFeeSantim` → its card's button. Each checked by grep. PASS
- **Async tests:** each assertion follows the headline (the data) or a read count after the timers ran. PASS
- **Static export:** `useSearchParams` inside `<Suspense>`, the loading `Shell` as fallback with the `h1`; no server
  features. PASS (build in the gate)
- **Boundaries and privacy:** handles only, no phone number; the tokenless read has no caller's part. PASS
- **Copy:** every string through `useT()`, en and am; none of the banned words. PASS
- **Screens:** 12 states × am/en, looked at (below). PASS
- **Docs:** plan Files and AC → tests updated to the code's names. PASS

## Screens

`e2e/screenshots/result-<state>-<am|en>.png` at 360 × 800, compared with design-spec §4 D1–D4 and PRD S5 (no D frame
is exported).

| Frame | State | am | en | Matches? |
| --- | --- | --- | --- | --- |
| D1 | won | ✓ | ✓ | yes: product photo, "You won the Galaxy A17!", the line, "Claim my prize" |
| D1 | celebration (confetti held at 0.9 s) | ✓ | ✓ | yes: a dozen small pieces over the photo (round 1: was over the headline) |
| D1 | delivered | ✓ | ✓ | yes: "See prize status", no confetti, no call line |
| D2 | lost | ✓ | ✓ | yes: winner, rows (1 · ETB 22 · 412), "Next drop" card with "Join · ETB 10", all within 800 px |
| D2 | lost, watcher | ✓ | ✓ | yes: only the drop's total, no thanks line (round 1) |
| D3 | cancelled, refunded | ✓ | ✓ | yes: reason card, green refund line "ETB 15 is back in your balance." |
| D3 | cancelled, watcher | ✓ | ✓ | yes: no refund line |
| D3 | postponed | ✓ | ✓ | yes: own title and the refund |
| D4 | no winner | ✓ | ✓ | yes |
| — | pending (live) | ✓ | ✓ | yes: "The result isn't in yet", "Watch live" |
| G3 | offline | ✓ | ✓ | yes |
| — | not found | ✓ | ✓ | yes |
| D4 | no winner, with the user's rows (round 1) | ✓ | ✓ | yes: "Your bids 0 · You spent ETB 10" |
| G1 | loading (round 1) | ✓ | ✓ | yes: the h1 over the skeleton |

After round 1 the 28 PNGs were re-shot (`pnpm screens --grep "result-"`, 30 passed): the confetti now falls over the
photo only, D2's watcher has no thanks line, D3's refund line reads "ETB 15 is back in your balance."

## Review findings

| ID | Reviewer | Severity | Summary | Decision |
| --- | --- | --- | --- | --- |
| D1 | design-match (security noted it too) | MAJOR | D2 thanked a watcher ("Thanks for taking part" with no `mine`) | Fixed in `9f3f6dd`: the line only with `mine` |
| M1 | money (spec S3, contract-keeper's note) | MINOR | The refund line's "your entry fee and bids" can be false (a scheduled drop cancelled, a free entry, token bids) | Fixed in `9f3f6dd`: PRD S5's sentence, no breakdown ("{amount} is back in your balance."); `postponedRefund` removed. A change to the copy approved at gate Q3: told to the user at finish |
| Q1 | quality | MINOR | The 3 s re-read decided apart from the view's `running`; PAUSED untested | Fixed in `9f3f6dd`: the interval from `resultView`; a PAUSED screen test |
| D2 | design-match (quality noted it) | MINOR | Confetti over the headline and top bar | Fixed in `9f3f6dd`: inside a `relative` wrapper around the photo |
| D3 | design-match | MINOR | Confetti used the tag's yellow and the Final red; an arbitrary radius | Fixed in `9f3f6dd`: mint, phase-1–3, indigo-2; no radius |
| S4 | spec | MINOR | `mine` without `spentSantim` untested | Fixed in `9f3f6dd`: a test |
| Q3 | quality | MINOR | Unused exports (`PENDING_REFETCH_MS`, `ResultScreen`, `CONFETTI_PIECES` from the index) | Fixed in `9f3f6dd` |
| D6 | design-match | MINOR | G1 and D4-with-`mine` had no screenshot | Fixed in `9f3f6dd`: `result-loading-*`, `result-no-winner-mine-*` (and their axe runs) |
| S5 | spec | MINOR | The plan's MSW row said "no handler change" | Fixed: plan Design table |
| S1 | spec | MINOR | TDD §8.1's final hash on the result screen, not listed | Recorded as plan C6; follow-up with the bid log (F10's Fairness, F4) |
| S2 / A2 | spec, a11y-i18n | MINOR | `aria-live="polite"` where TDD §9 says assertive | Kept polite (the result is the page's own content after a navigation; assertive would cut off the route's announcement): Deviations, and a comment in `Shell` |
| C1–C4 | contract-keeper | MINOR | 016: wrong claim about other reads' errors, 401/403 not copied, summary undersold the `security`/`required` changes, a response-level example | Fixed: 016 rewritten |
| M3 | money | MINOR | 016: does `spentSantim` net out dispute refunds? | Added to 016 |
| A3 | a11y-i18n | MINOR | `cancelReason` has no language | Added to 016 (item 5) |
| A1 | a11y-i18n | MINOR | Focus falls to the body when Try again or the re-read swaps the body | Follow-up (Home's pattern, review A2 there) |
| P1 | perf-budget | MINOR | D2's upcoming read waits for the other two | Follow-up |
| P2 | perf-budget | MINOR | The 3 s re-read never backs off while a drop runs | Follow-up |
| M2 | money | MINOR | D1's "It's yours, free" next to delivery (free only in Addis, PRD §4.5) | Follow-up for the copywriter (copy approved at Q3) |
| Q2 | quality | MINOR | A 5th UUID regex, a 3rd local not-available state | Already in the backlog (`isDropId`, F07a Q8); the not-available state added to it |
| D4 | design-match | MINOR | "LG 55" TV" wraps inside D2's English headline | Rejected: a long product name in a 26 px headline wraps at 360 px; `noBreak` on any product name could overflow |
| D5 | design-match | MINOR | G3's "Wi-Fi" breaks at the hyphen (en) | Follow-up: main's shared G3 copy, not this diff |

Notes (no decision needed): security PASS with no findings; perf-budget PASS (the ~1 kB per route is the known both-
catalogues item); contract-keeper confirms drop-backend has no result route yet (F08a runs on the mock for this read);
quality notes the confetti plays again on every visit to an AWARDED result (once per mount, as AC 4 reads); CLOSED with
no winner's handle stays D4 (the contract reserves CLOSED).

**Verdicts were on `1e4cd4d`:** seven PASS, design-match FAIL (D1). The round-1 fixes (`9f3f6dd`) were not
re-reviewed (the user's rule: one review pass, each fix proven by its test).

## Gaps

- **Flaky in the final run:** `e2e/live-socket.spec.ts` › "the mock build's live client connects with a mock ticket,
  subscribes and goes live" failed once and passed on retry. First error: `state.connections` held two connections on
  `mock-ticket-1` (one closed, one open) where one was expected (line 66). F08a touches no live code; this matches the
  backlog's open chore (a run id in `scopeFor()`, e2e/live.ts: the user's `pnpm dev` fake live server on :4175 shares
  scopes with the gate). The first full run passed with no retry.

- No D1–D4 frame is exported: the screens follow design-spec §4 and PRD S5 only.
- Whether `refundedSantim` is null until the refund lands, and `mine.spentSantim`'s meaning, are assumptions until
  contract request 016 is answered.
- The confetti's look is checked on one paused frame; its motion is not checked in a browser beyond that.

## What changed

- `/drop/result?id=` is built: D1 won (confetti over the photo, "Claim my prize" → `/claim?id=`; "See prize status" once
  delivered or forfeited), D2 lost (winner, the user's bids and spend, total bids, the next upcoming drop), D3 cancelled
  (reason, refund) and postponed, D4 no winner, "isn't in yet" (asked again every 3 s while live or paused), G1, G3,
  not available, the generic error. A win only from `mine.won`; every amount as the API sends it.
- `resultQuery` in `packages/api` (spectator read without a token; the result key is public only without a session);
  the mock gives a tokenless read no caller's part.
- `Confetti` in `packages/ui`: a dozen fixed pieces, one fall, nothing under reduced motion.
- `result.*` copy in en and am (drafted; the refund line reduced to PRD S5's sentence at review).
- F08 split into F08a (this) and F08b (the practice drop, next); contract request 016 for drop-backend.

## Deviations from the design

- **No bid-log link on D2** (design-spec §4, PRD S5): no bid-log screen or frame exists. Gate Q2: left out; F10's
  Fairness screen (F4) owns bid logs.
- **No final hash** (TDD §8.1; not in design-spec §4): goes with the bid log (plan C6).
- **No share card** (PRD S5, optional): out of scope.
- **The live region is polite**, where TDD §9 says assertive: the result is this page's own content right after a
  navigation; assertive would cut off the route's announcement (spec S2, a11y A2).
- **The refund line names no breakdown** ("ETB 15 is back in your balance.", PRD S5) where design-spec §4 says
  "refunded amount incl. entry": the contract doesn't say what `refundedSantim` is made of, so naming it could be
  false (money M1). This changes the copy approved at gate Q3; the user can ask for the breakdown back once 016 is
  answered.
- **D3 has a postponed variant and D1 a delivered/forfeited variant**, which the design doesn't draw: both are final
  statuses the result can return.

## Contract requests

- [016 — the result's errors, `mine` and the refunded amount](../../contract-requests/016-result-errors-and-amounts.md)
  (doc only; for drop-backend).

## Follow-ups

- a11y A1: focus to the content after Try again or a re-read swaps the body (Home's pattern, its review A2).
- perf P1: start D2's upcoming read with the result's (it waits for the drop's read today).
- perf P2: back off the 3 s re-read after ~30 s, with jitter.
- money M2: copywriter — D1's "It's yours, free" next to "delivery" (free delivery only in Addis, PRD §4.5); also the
  Amharic drafts of `result.*`.
- spec S1 / plan C6: the final hash and the bid log on F10's Fairness screen (F4).
- design D5: G3's "Wi-Fi" breaks at the hyphen in English (main's shared copy; a non-breaking hyphen).
- quality Q2: one shared not-available state beside the backlog's `isDropId` (F07a Q8).
- Contract request 016: raise it in drop-backend; when answered, sync and revisit the refund line and "You spent".
