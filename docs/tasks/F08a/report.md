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

## Acceptance criteria

_Filled after the gate._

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
| D1 | celebration (confetti held at 0.9 s) | ✓ | ✓ | yes: a dozen small pieces over the top of the page, not over the button |
| D1 | delivered | ✓ | ✓ | yes: "See prize status", no confetti, no call line |
| D2 | lost | ✓ | ✓ | yes: winner, rows (1 · ETB 22 · 412), "Next drop" card with "Join · ETB 10", all within 800 px |
| D2 | lost, watcher | ✓ | ✓ | yes: only the drop's total |
| D3 | cancelled, refunded | ✓ | ✓ | yes: reason card, green refund line "ETB 15 is back…" |
| D3 | cancelled, watcher | ✓ | ✓ | yes: no refund line |
| D3 | postponed | ✓ | ✓ | yes: own title and the entry refund |
| D4 | no winner | ✓ | ✓ | yes |
| — | pending (live) | ✓ | ✓ | yes: "The result isn't in yet", "Watch live" |
| G3 | offline | ✓ | ✓ | yes |
| — | not found | ✓ | ✓ | yes |

## Review findings

_Filled after the panel._

## Gaps

- No D1–D4 frame is exported: the screens follow design-spec §4 and PRD S5 only.
- Whether `refundedSantim` is null until the refund lands, and `mine.spentSantim`'s meaning, are assumptions until
  contract request 016 is answered.
- The confetti's look is checked on one paused frame; its motion is not checked in a browser beyond that.

## What changed

_Filled at finish._

## Deviations from the design

_Filled at finish._

## Contract requests

- [016 — the result's errors, `mine` and the refunded amount](../../contract-requests/016-result-errors-and-amounts.md)
  (doc only; for drop-backend).

## Follow-ups

_Filled at finish._
