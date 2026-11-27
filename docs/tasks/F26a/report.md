# F26a — report

## Review brief
- **Home** (`apps/miniapp/src/features/home/`): `home-screen.tsx` (V2, over V1's) with `get-started.tsx` (fold this visit,
  `home-ui.ts`; hide = `PATCH /me/preferences {homeChecklistHidden}`, one key until it succeeds, card goes on the 200),
  `your-drops.tsx` (the server's state line: leading / "Outbid · bid back ETB {fee}" from `mine.nextFeeSantim` / in),
  `stories-row.tsx`, `section-header.tsx`, `winners-strip.tsx` + `winner-card.tsx` (mask only if opted in), `home-data.ts`.
- **Shared cards** (`features/drops/`): `drop-card-action.ts` (AC3; each drop's own fee; `?code=` links),
  `drop-card.tsx` (the kit DropCard wired: lobby clock, countdown, moved lines), `live-slots.tsx` + `live-clock.tsx`
  (AC4: ≤ 10 drops followed per connection, by viewport and page visibility; the last value frozen),
  `cheapest-fee.ts` (the owner's low rule: WalletChip amber under the cheapest open drop loaded; F26b's sub line).
- **Data/mocks** (`packages/api`): `winnersQuery` (public), `myDropsQuery`, `patchPreferences`; mocks for `GET /winners`,
  `GET /me/drops` (from what the user joined), `homeChecklistHidden` (and the preset survives a reload); the browser
  mock serves the card photo sizes.
- **Kit** (owns added, PM OK): DropCard (optional CTA, nullable prize, 48 px name target), ClockPanel (optional phase),
  AppHeader (logo mark), MiniDropCard (state line wraps), `safePhoto` export.
- **Removed:** V1 Home's screen, tests, `recent-winners.tsx`, `use-home.ts`, `e2e/home.ts`; `card-action.ts` stays for
  the V1 result screen (F29). `/` is V2 (`routes.ts`, hidden h1 "Home").
- **Risk:** the live slots (the only guard on the server's 10-sub cap); money lines (all approved, every amount from the
  API); the shell reading cached lists for `low`; cross-lane files (`page-messages.ts`, `v1-files.txt`).
- **Owner's answers used:** money-copy §11 and the 27 Nov approvals (mOut, phaseLast, moved, "1 of 1 done"); `low` =
  cheapest open fee (never `defaultDrop`); panel without security.
- **Not done:** the real-backend smoke run (5432 held by a local Postgres: Gaps); Drops tab (F26b).

## Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| 1 | PASS | `e2e/home.spec.ts`: 11 states × en/am (first, first-folded, returning, returning-leading, empty, loading, slow, error, offline, winners-failed, mine-failed), each `checkScreen()`; screenshots `home-<state>-<locale>.png` |
| 2 | PASS | `home-checklist.test.tsx` (4) + `areas/me/handlers.test.ts` (6) + acting-as row |
| 3 | PASS | `drop-card-action.test.ts` (10) |
| 4 | PASS | `live-cards.test.tsx` (5, fake live) |
| 5 | PASS | `e2e/home.spec.ts` › AC5 (phone clock +5 min, within 1.5 s of `deadlineAt − serverNow`) |
| 6 | PASS | `winners-strip.test.tsx` (3); checkScreen's full-number rule on every Home state |
| 9 | PASS (one exception) | `rg` finds no V1 Home file but `features/home/card-action.ts` (the V1 result screen imports it; F29 removes it); size: see Size |

## Size and gate (lean, before review)
| Check | Result |
|---|---|
| `pnpm check` | PASS (30/30) |
| `pnpm build` (live) | PASS |
| `pnpm size` | PASS: `/` **275.34 kB** (F24b's final 259.39; F25 merged in between); `/drops` 255.68; `/me` 255.69; largest `/drop/live` 284.14; no route over 290 |
| e2e (mock build) | PASS: home (23), shell (14), live-demo (11), smoke, routes, messages, check-screen, drop-code, session — 336 + reruns |

`/` grows by the live client and the V2 cards and lists (Home now follows live drops). Under the speed-up, size-limit
stands in for perf-budget (the owner, 26 Nov).

## Self-review
- Server is right: Your drops' lines, the CTAs, the card's lobby counts and the low state come from the server; the
  hide waits for its 200, `/me` invalidated, never patched.
- Money: santim end to end, `formatEtb` at render; fees from each drop or `mine.nextFeeSantim`; no literal 10/168.
- Clock: lobby clocks via `LiveDrop.remainingMs` (pong offset) on `useNow`; upcoming countdowns on phone time (no REST
  clock, plan D9); no `setInterval`, no `Date.now()` in the app code.
- Idempotency: one key per hide action, reused on the 429 resend and Try again; asserted in MSW (AC2).
- Static export: query params only; Home is a client page.
- Privacy: winners' masks only from the API; no phone number elsewhere.
- Copy: every string in `home`/`drops`/`dropCard`/`common`, en + am; money lines approved; no banned words.
- Screens: 11 states × 2 locales; shell screenshots updated (logo mark).

## Gaps
- **Real-backend smoke not run:** drop-backend's `make dev` needs 127.0.0.1:5432, held by the owner's local Postgres
  (PID 1070); the port is fixed in drop-backend's compose file. F26a's flow is in `e2e/live-backend.smoke.ts` (each
  Join priced from the server's fee; Your drops and winners hidden until B22/B23), ready to run.
- Upcoming countdowns use phone time (no server clock from REST); a skewed phone shows a skewed countdown until a live
  drop is followed.
- Home reads the lists' first page (20; F25's query): enough for Home; F26b raises paging for its chip counts.

## Follow-ups
- F29: remove `features/home/card-action.ts` with the V1 result screen.
- F35: Get started's practice step (1 of 2), the stories' "seen" ring.
- F31: winners' search and paging (the query and mock are ready to extend).

## Tests proven
| Test | Broken to see it fail |
|---|---|
| winners handler › lists every awarded drop, newest closedAt first | oldest first → 3 failed |
| winners handler › the phone mask only for a winner who opted in | everyone masked → 1 failed |
| winners handler › q matches the product name or the code | `q` ignored → 1 failed |
| DropCard › no CTA (a paused drop the user hasn't joined) | a CTA always rendered → 1 failed |
| DropCard › no prize from the API (null) | the prize column always → 1 failed |
| ClockPanel › no phase yet: the plain panel, no phase words, never red | a phase always (WARMUP) → 1 failed |
| AppHeader › Home's logo: the mark before the wordmark | the mark's marker removed → 1 failed |
| live cards › 14 near the screen: 10 followed, never an 11th, no TOO_MANY_SUBSCRIPTIONS | no cap (100 slots) → 2 failed |
| live cards › only cards near the screen are followed | the near-the-screen check ignored → 2 failed |
| live cards › a hidden page follows nothing | page visibility ignored → 1 failed |
| live cards › the panel red in FINAL and LAST only | the lobby's phase kind ignored (always HOT) → 1 failed |
| live cards › a card scrolled away gives its slot back; its clock keeps the last value | no frozen last value → 1 failed |
| winners strip › the mask only for the winner who opted in (AC6) | every winner masked → 1 failed |
| winners strip › a failed read hides the section and nothing else | the section drawn with no list → 1 failed |
| Your drops › the state line: leading, outbid, in | "outbid" without a bid of the user's → 1 failed |
| Get started › hidden for good: no card | `checklistHidden` ignored → 1 failed |
| Get started › folding hides the steps for this visit | folding does nothing → 1 failed |
| Your drops › outbid: Outbid · bid back with the next bid's fee | the spent amount in place of `nextFeeSantim` → 1 failed |
| card action › each state's target (AC3) | code links ignored → 6 failed |
| card action › joinOpen false: no action | `joinOpen` ignored → 1 failed |
| card action › the fee is the drop's own entryFeeSantim (LIVE, SCHEDULED) | a fixed ETB 10 → 1 failed each (the LIVE case was added after a fixed live fee stayed green) |
| Home › the list fails: the G-state, announced politely (F04 A8) | the status line emptied → 1 failed |
| Home › no drops: the end card's copy | the empty state without it → 1 failed |
| Home › loading, then the slow note after SLOW_MS | no slow note → 1 failed |
| Home › a first visit shows Get started | Get started never shown → 1 failed |

## Found by the first e2e run (before review)
- The winner card's visually hidden "Won for" (absolute) had the page as its containing block, so the strip's
  scroll box didn't clip it: the page grew to 463 px and the phone zoomed out (the shell's nav checks failed with it).
  Fixed: the card link is `relative`. checkScreen's horizontal-scroll rule caught it in every state.
- The kit DropCard's stretched name link was a 21 px target by its own box (its `::after` covers the card): 14 px of
  inline padding make the box 49 px without moving the line.
- Screenshots now wait for the live card's clock (each state has its own fake live scope answering the sample live
  drop with its lobby).

## Tests proven (the owner's low-balance rule, 27 Nov)
| Test | Broken to see it fail |
|---|---|
| cheapest fee › exactly the fee: not low; shell › equal covers it | `<=` for `<` → 2 failed |
| cheapest fee › a closed drop doesn't count (joining closed, paused, ended, already joined) | joined drops counted → 1 failed |
| shell › amber under the cheapest open drop loaded; no list fetched for it | the shell fetching the list → 1 failed |
| shell › amber under the cheapest open drop loaded | `balanceLow` not wired → 1 failed |

## Tests proven (after F25's merge)
| Test | Broken to see it fail |
|---|---|
| me mock › live first, then the soonest start | the live-first clause removed → 1 failed (added a late-to-start scheduled drop after it stayed green) |
| me mock › leading: isLeader from the drop's leader | `isLeader` false always → 1 failed |
| me mock › PATCH homeChecklistHidden hides it | the PATCH leaving onboarding → 1 failed |
| me mock › the preference survives a reload | the preset leaving onboarding → 1 failed |

AC2 (`home-checklist.test.tsx`, 4 passed): one PATCH with one key, the card going on the 200; a 429 resent with the
same key; a network failure keeps the card with the error line and Try again sends the same key; a 403
CONSENT_REQUIRED asks for consent again (the app-wide rule, F02c → A1) and saves nothing.

| Test | Broken to see it fail |
|---|---|
| AC2 › the network fails; Try again sends the same key | a new key every tap → 1 failed |
| AC2 › a 429 is resent with the same key | no rate-limit resend → 1 failed |
| AC2 › one PATCH; the card stays until the answer | the card hidden while pending → 2 failed |
| AC2 › one PATCH with homeChecklistHidden | the wrong preference sent → 1 failed |
| acting-as › hide Get started: a tap on the previous identity's screen sends nothing; a 429 resend never goes out for the next | the write without the acting-as middleware → 2 failed |

V1's `use-home.ts` is gone: `acting-as.test.tsx`'s "every write hook" row moved from V1's drop alerts to the
hide-checklist write (on the opt-in mocked boot: the field is B22's).

## Found by the e2e on F25's fixtures
- Every Home state failed checkScreen on "Failed to load resource": F25's fixtures carry `imageMedium`/`imageSmall`
  URLs the browser mock didn't answer, and the V2 cards show those sizes. The mock now serves them (a test fails
  without it).
- Your drops' outbid line was cut ("Outbid · bid back E…"): the kit MiniDropCard's state line now wraps to two lines
  (a test pins it), so the amount always shows.
- The demo journey: the demo reschedules the sample drop before it goes live, so the test waits for it under
  Starting soon, then Live now; the card's text runs its lines together, so the bids check has no word boundaries;
  the bot-handle check looks at the card only (Recent winners may name a past winner).
