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
- **Real-backend smoke not run.** The owner freed 5432 and drop-backend's `make dev` started (Postgres, Redis, SMS sink,
  telebirr mock healthy; seed already present), but its API process died at startup:

  ```
  app/entrypoints/api.py:350 build_resources → build_telebirr(settings)
  app/adapters/telebirr/signing.py:87 load_private_key → path.read_bytes()
  IsADirectoryError: [Errno 21] Is a directory: '.'
  ```

  so `TELEBIRR_PRIVATE_KEY_PATH` is empty in drop-backend's local config (its `.env` is behind a deny rule here, and
  is drop-backend's to fix). Nothing on 127.0.0.1:8000 answered; the stack was stopped after. F26a's flow is ready in
  `e2e/live-backend.smoke.ts` (each Join priced from the server's fee; Your drops and winners hidden until B22/B23).
- Upcoming countdowns use phone time until a live drop on the screen has been followed (then its offset, review L3).
- Home reads the lists' first page (20; F25's query): enough for Home; F26b raises paging for its chip counts.

## Review findings
Panel: spec-verifier (PASS), quality-reviewer, design-match, money-reviewer, live-clock-reviewer, contract-keeper.

| id | reviewer(s) | severity | summary | decision |
|---|---|---|---|---|
| C1 | contract (money note) | BLOCKER | the winners mock invented bids/spend/mask that contradicted the drop's result | fixed `79a13d5`: from the result; counted from the log for a demo close; left out otherwise |
| Q1/L1 | quality, live-clock | MAJOR | a released slot went to the next card while the client still lingered: 11 subs for ~1 s | fixed `976d2ee`: the slot stays counted (not followed) for the linger + 250 ms; peak ≤ 10 tested |
| L2 | live-clock | MAJOR | a frozen last value looked live | fixed `976d2ee`: dimmed and marked stale; an ended drop refreshes the lists |
| L3 | live-clock (spec S2) | MAJOR | upcoming countdowns ignored a known offset (D9) | fixed `976d2ee`: the offset a followed drop saw |
| Q2 | quality | MAJOR | "You're leading" from REST only, stale while the room channel knew | fixed `976d2ee`: the room's `you` first |
| Q3 | quality | MAJOR | failed-read tests asserted before the error | fixed `79a13d5`: wait for the query's error state |
| M1 | money | MAJOR | a free drop read "Join · ETB 0" | fixed `4137a9c`: "Join · Free" (the app's existing line, as Detail) |
| M2 | money (spec S1, quality Q8) | MAJOR | no exact CTA text tested | fixed `4137a9c`: exact "Enter live drop", "Join · ETB 20", "Join · Free" |
| D1 | design | MAJOR | no screenshot of the lower half | fixed `4137a9c`: `home-returning-soon`, `home-returning-winners` |
| D2 | design | MAJOR | first visit showed joined drops | fixed `4137a9c`: nothing joined on a first visit |
| D3 | design | MAJOR | the slow note below the fold | fixed `4137a9c`: above the cards |
| D4 | design | MAJOR | the winner's mask cut | fixed `4137a9c`: the pill beside the prize line, the mask its full line |
| D5 | design | MAJOR | "ETB" / "10" split across lines | fixed `976d2ee`: no-break in the fee |
| C2 | contract | MINOR | `/me/drops` accepted any tab | fixed `79a13d5`: 422 VALIDATION |
| C5 | contract (money note) | MINOR | missing `joinOpen` (before B20) treated as open | fixed `4137a9c`: upcoming open, running closed |
| C6 | contract | MINOR | "0 bids" made up | fixed `4137a9c`: no line without a count |
| M3 | money | MINOR | loose prefix asserts; fixture off the ladder | fixed `9104ba1` |
| D6 | design | MINOR | "You're offline" twice | fixed `4137a9c` |
| D7 | design | MINOR | section rows taller than the board | fixed `4137a9c` |
| Q4/Q5/Q6/Q7 | quality | MINOR | `/me` stale after a join; the hide awaited `/me`; key kept after a refusal; a failed refetch replaced the list | fixed `4137a9c` |
| (privacy note) | money | MINOR | amber while the balance is hidden | fixed `4137a9c` |
| Q10 | quality | MINOR | Your drops linked by id | fixed `976d2ee` (by code); moving the builder into `lib/links.ts` is a follow-up (F27 edits it) |
| C4, C7 | contract | MINOR | no image fallback on MyDropRow; no delivery status on Winner | contract requests 021, 022 |
| C3, M4, M5, Q9, L4–L7, D8–D11, S3–S10 | various | MINOR | see Follow-ups | follow-up (not in five minutes, or outside owns) |

## Tests proven (review fixes)
| Fix | Broken to see it fail |
|---|---|
| C1 winners from the result | bids not the result's → 2 failed |
| C2 422 on an unknown tab | any tab accepted → 1 failed |
| Q3 wait for the error | a section on error → 1 failed |
| Q1/L1 linger | a lingering slot still followed → 1 failed; the slot freed before the unsub → 1 failed |
| Q2 `you` first | `you` ignored → 1 failed |
| L2 stale | a last value not marked → 1 failed; kit: no dimming → 1 failed |
| L3 offset | no offset kept → 1 failed |
| M1 free | free shows ETB 0 → 1 failed |
| M2 exact prices | the wrong key on Join → 2 failed |
| C5 joinOpen | missing joinOpen open → 1 failed |
| Q7 refetch | a failed refetch replaces the list → 1 failed |
| Q6 new key | the key kept after a refusal → 1 failed |
| Q5 no wait | the hide awaits /me → 1 failed |
| D3 slow note | the note under the cards → 1 failed |
| D6 one offline | the banner over the G-state → 1 failed |
| privacy | amber while hidden → 1 failed |

## Screens
`e2e/screenshots/home-<state>-<en|am>.png`, 360 × 800, for: first, first-folded, returning, returning-leading,
returning-soon, returning-winners, empty, loading, slow, error, offline, winners-failed, mine-failed (13 states × 2);
`shell-home-<en|am>.png`. Deviations: plan D2–D8 (no bid range, no Delivered pill, kit sizes and radius, kit avatar
colours, Today not Tonight, all story rings indigo, the hidden h1), the date line in one pill (D8 of the review), no
players/bids icons, the kit's link style for "Don't show on Home".

## Contract requests
- [021: a photo for every My drops row](../../contract-requests/021-my-drop-row-image.md)
- [022: a delivery status on Winner](../../contract-requests/022-winner-delivery-status.md)

## Follow-ups
- F27/links: one code-first link builder in `lib/links.ts` for cards, Your drops and winners (Q10).
- F30: My drops' finished rows: `claimStatus` from the claim, categories always in the fixtures (C3).
- Join: invalidate `/me` and refetch the lists with `refetchType: "all"` after a join (Q4, M4: the shell's `low` reads
  cached lists).
- Smoke: build the expected fee with `formatEtb` and match each card to its drop (M5); run it once 5432 is free.
- Live: a fake server that enforces the 10-sub cap and refuses the 11th (L4); debounce slot churn (L5); a horizontal
  root margin for Your drops' rows (L7); upcoming cards following lifecycle-only within the budget (L6).
- Design: the date line's day word in the pill and the time beside it (D8); players/bids icons (D9); "Don't show on
  Home" grey with the eye-off icon (D10, a kit variant); the empty state's link to Me (D11).
- Tests: fake timers for the latch wait (Q9); a room-sub case among the 14 (S4); the moved lines' two variants (S5).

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

## Final `pnpm verify`
Under the lock, with main `31e7a65` merged in: **PASS**.
- check: 30/30 tasks (miniapp 1175 tests, i18n, golden, contract types, Prettier)
- build: static export OK
- size-limit: 37 routes passed; `/` 275.97 kB, largest `/drop/live` 284.55 kB (none over 290)
- e2e: 681 passed (static), plus 2 passed

Not re-reviewed: the review fixes (`79a13d5`, `976d2ee`, `4137a9c`, `9104ba1`, `36a97a4`); each was seen failing
without its fix (Tests proven, review fixes). The real-backend smoke is not run (Gaps).
