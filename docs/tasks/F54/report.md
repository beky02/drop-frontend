# F54 report: sync 0.13.32 (drop-backend B25 part 1), postponed drops on the server

## Review brief
- **Sync (c0f241e):** 0.13.31 → 0.13.32. `postponedFromStartAt` is required on DropSummary/DropDetail/AdminDropRow and
  set on MyDropRow; the WS `postponed` carries `startAt` and `postponedFromStartAt` for a move; there's a DROP_POSTPONED
  notice. The marks keep only `AdminPhase.kind` (B26c).
- **Fallout (d6ee866):** `implemented.test.ts`'s operation and WS-property cases read synthetic marks. The marks test
  pins no operation, value or WS property marked. The mock's summary always sends `postponedFromStartAt` (null unless
  moved).
- **Readers:** no app change; they were built against the mock in V2. New tests fill the gaps (4517225):
  - the cards (`drops-screen.test.tsx`): a joiner's `dropCard.moved`, anyone else's `movedOpen`, an unmoved one's
    "Starts in";
  - V2 Detail's stage `movedOpen`, its bar's `noteMoved`, and the join sheet's `sheet.moved` (`drop-detail.test.tsx`).

  Each new and existing reader test is red with its reader broken (Tests proven).
- **Screens:** `home-moved-{en,am}` and `join-moved-{en,am}` (8f7e5e3). The others exist: `detail-moved*`,
  `wait-postponed`, `conn-wait-moved`, `my-drops-moved`, `notifications-all`.
- **Smoke (rewritten after the review, a615172):** a new step after F44's gate.
  - It takes its own upcoming drop 32+ minutes out (`make seed-drop MINUTES=45`), joins it by API, and two dev admins
    move it five minutes later. The contract only takes a new start 30+ minutes away.
  - The gateway's `postponed` with both starts is read on the account's socket. The waiting room, open in the room's
    context, shows the banner and counts to the new start (±3 s) with no reload. The balance doesn't move.
  - Then Home's card, Detail's bar note, My drops' row and H3's DROP_POSTPONED row (also by API) say it moved.
- **Where the risk is:** the live client's move vs the funding gate's stop (both proven red in `client.test.ts`); the
  "entry carries over" money line (approved §8); the extra drop the step joins (one more entry fee on the account).
- **Decisions:** auto-approved plan, D1–D6. Not here: `drop-state.test.ts`'s direct cases and Detail's re-read on a
  live move (follow-ups, D6).

## Automated gate
| check | command | result |
|---|---|---|
| sync | `pnpm contract:sync`; `--check` | 0.13.32, in sync with drop-backend c9de52b |
| unit + lint + types + golden + i18n | `pnpm check` | PASS |
| e2e (area) | `playwright test --project=static e2e/{home,detail,drops,wait-room,my-drops,notifications}.spec.ts` (mock build) | PASS, 186 |
| live build, size | `pnpm build`, `pnpm size` | PASS; the largest route 284.61 kB |
| final | `pnpm verify` under the lock, after merging main c15d33f (33046908) | attempt 1 FAIL: four `code-screen.test.tsx` tests (F48's area) timed out at 5 s under load (load average ~23, lane A's F58 running); the file passed 21/21 twice alone. Attempt 2 PASS: unit miniapp 1,925, root 385; e2e live 100, static 971, dev 2; build; size, the largest route 284.63 kB |
| smoke, full | `make seed-drop`, `make seed-drop MINUTES=45`; `DROP_PORT_BASE=4173 SMOKE_ADMIN_TOKENS=… pnpm smoke` (no `--grep-invert`), drop-backend c9de52b+ (0.13.32), on AC power, after merging main c15d33f | **40 passed, none skipped**, F54's step among them |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | done | `contracts/VERSION` 0.13.32; `pnpm contract:sync --check` clean; `pnpm check` PASS |
| 2 | done | a test per reader and per `postponed` form, each red with its reader broken (Tests proven); the moved screens in en and am |
| 3 | done | "F54 postpone: DR-89VWN moved by two admins from 06:17:32.809Z to 06:22:32.809Z — the gateway's postponed with both starts, the waiting room's banner and countdown with no reload, the balance unchanged; Home, Detail, My drops and H3 say it moved" (the full run, 40 passed) |
| 4 | done | the final `pnpm verify` green (attempt 2); the panel's BLOCKER and MAJORs fixed (Review findings); no BLOCKER or MAJOR open |

## Tests proven
| test | how it went red |
|---|---|
| cards: joined "Moved to … · your entry carries over", not joined "Moved to …" (F54) | the moved branch off: both red; the two lines swapped: both red |
| V2 Detail: the stage's moved line, not joined (F54) | the stage's line off: red |
| V2 Detail: the bar's note, joined (F54) | the note's moved branch off: red |
| the join sheet's "Moved from …" (F54) | the sheet's line off: red |
| the waiting room's postponed tests (existing, F29b AC4) | the banner's `moved` off: 3 red (the gate's stop stays green) |
| My drops' moved row (existing) | the row's moved line off: red |
| H3's DROP_POSTPONED row (existing) | the type made generic: 2 red |
| the live client's two `postponed` forms (existing `client.test.ts`) | the forms swapped in `drop-state.ts`: red |
| V2 Detail: a joined, unmoved bar never says Moved (review Q3) | the bar's note always moved: red |
| V2 Detail: the field absent, an API before 0.13.32 (D3) | the stage checking `!== null` instead of truthy: red |
| V2 Detail: the bar's note, scoped to the bar (review Q4) | the note's moved branch off: red |

## Screens
| frame | state | am | en | matches |
|---|---|---|---|---|
| V2Home | a joined upcoming drop moved | `home-moved-am.png` | `home-moved-en.png` | yes: the card's clock panel carries "Moved to … · your entry carries over and isn't refunded" (Amharic in full) |
| V2Join | the sheet on a moved drop | `join-moved-am.png` | `join-moved-en.png` | yes: "Moved from Yesterday, 9:11 PM. If it moves again, your entry carries over and isn't refunded." under the date, Pay at the entry |

## Review findings
Panel: money PASS, spec PASS (pending runs), contract-keeper FAIL (C1), live-clock FAIL (L1, L2), quality FAIL (Q1, Q2),
design-match FAIL (D1).

| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| C1 / L1 / Q1 | contract-keeper, live-clock, quality | BLOCKER | The smoke moved a drop starting in ~5 min by 2 min: the contract refuses a new start under 30 min away (422 `guardrail.start_too_soon`), and the serial smoke would then skip every later step | fixed in a615172: the step's own drop 32+ min out (`make seed-drop MINUTES=45`), moved 5 min later (30+ min away when approved); skips with that reason otherwise. Not yet run (the Mac on battery) |
| L2 | live-clock | MAJOR | An accepted move would push the cancel step's drop out of its 10-minute window: the cancel, the pause and the Finished row would skip silently | fixed with C1: the cancel step keeps its soon drop |
| D1 / Q2 | design-match, quality | MAJOR | The Amharic screens waited on the line's head ("ወደ ", "ከ"), which other text shares, so `home-moved-am` could frame the wrong card | fixed: the LG card by the line's tail (Home), the sheet by its tail inside the dialog; both PNGs re-looked: the moved line in frame |
| C2 | contract-keeper | MINOR | The step assumed a first postpone | fixed: never a moved drop (`postponedFromStartAt` null) |
| C3 | contract-keeper | MINOR | No admin-token probe (a 401 would fail the serial run) | fixed: F12e's probe, a 401 skips |
| C4 | contract-keeper | MINOR | Hand-typed 202/200 bodies | fixed: `Schemas["AdminApproval"]`, `Schemas["AdminDropRow"]` |
| L3 / Q6 | live-clock, quality | MINOR | The countdown check was a loose difference | fixed: against the server's start, ±3 s, before and after |
| L4 / L5 | live-clock | MINOR / NOTE | The move wasn't proven as the socket's message; a client-side redirect wouldn't count as a reload | fixed: the gateway's `postponed` read on the account's socket (both starts); the waiting room's URL checked |
| M1 | money | MINOR | The moved sheet's price wasn't asserted | fixed: "Pay ETB 10 & join" in the moved sheet's test |
| M2 | money | MINOR | `balanceOf` undefined would pass "unchanged" | fixed: the balance must be an integer |
| Q3 / Q4 | quality | MINOR | The "not moved" test never reached a joiner's bar; the bar note was matched across the page | fixed: a joined unmoved case; the note read from the bar's own `[data-note]` (both red-proven) |
| S1 / Q5 | spec, quality | MINOR | D3 promised absent-field tests; all used null | fixed: an absent-field test for Detail and the sheet (red-proven); D3 says the cards can't receive one |
| S2 | spec | MINOR | No AC table or Follow-ups in the report | fixed |
| D2 | design-match | MINOR | The moved line's tone differs by screen (amber, grey, body, banner) | follow-up: the owner's or designer's call (no frame draws it) |
| D3 (design) / D4 | design-match | NOTE | "Your drops" strip shows no moved sign; the Amharic sheet title wraps (before F54) | noted for the lead |
| Q7 / Q8 / S3 / S4 / S5 | quality, spec | MINOR / NOTE | A long comment; no-op deletes uncommented; `implemented.gen.ts` not in owns (the sync's own); the README row; the plan's test file | fixed (comments, plan); the README is the PM's |

## Follow-ups (for the PM)
- One tone for the moved line across the card, Detail, the sheet and My drops (design-match D2): the owner's call.
- `drop-state.test.ts` direct cases: the `startAt` form in the reducer, and the no-`startAt` form outside the room (not
  in F54's `owns`).
- Detail's and You're in's re-read on a live move (`drop-detail.tsx`, `joined-screen.tsx`): untested.
- The smoke's README: `make seed-drop MINUTES=45` beside the usual seed, for F54's postpone step.

## Gaps
- Flaky under load (attempt 1 of the final verify, F48's file, not F54's): `code-screen.test.tsx` "Send SMS again
  answered 503 with a long Retry-After…" timed out at 5,082 ms and three tests after it in the file failed with it;
  21/21 alone, twice, and green in attempt 2.
- The review fixes after the panel (a615172) weren't re-reviewed; the smoke's rewritten step passed on drop-backend,
  and each tightened test was red with its reader broken.
- `drop-state.test.ts` lacks direct cases for the `startAt` form and for the no-`startAt` form outside the room; that
  file isn't in F54's `owns`. `client.test.ts` covers both forms in the room (proven red).
- Detail's and You're in's re-read on a live move (`drop-detail.tsx`, `joined-screen.tsx`) are untested.
