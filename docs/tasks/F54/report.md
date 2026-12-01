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
- **Smoke (25a2ed9):** a new step after F44's gate. Two dev admins move the upcoming drop the account joined (F27c) by
  two minutes.
  - Its waiting room, open in the room's context, shows the moved banner and counts to the new start from the socket,
    with no reload. The balance doesn't move.
  - Then Home's card, Detail's bar note, My drops' row and H3's DROP_POSTPONED row (also by API) say it moved.
- **Where the risk is:** the live client's move vs the funding gate's stop (both proven red in `client.test.ts`); the
  "entry carries over" money line (approved §8); the cancel step later takes the moved drop (two minutes later).
- **Decisions:** auto-approved plan, D1–D6. Not here: `drop-state.test.ts`'s direct cases and Detail's re-read on a
  live move (follow-ups, D6).

## Automated gate
| check | command | result |
|---|---|---|
| sync | `pnpm contract:sync`; `--check` | 0.13.32, in sync with drop-backend c9de52b |
| unit + lint + types + golden + i18n | `pnpm check` | PASS |
| e2e (area) | `playwright test --project=static e2e/{home,detail,drops,wait-room,my-drops,notifications}.spec.ts` (mock build) | PASS, 186 |
| live build, size | `pnpm build`, `pnpm size` | PASS; the largest route 284.61 kB |
| smoke | the postpone step on drop-backend | pending: the Mac is on battery (the PM told) |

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

## Screens
| frame | state | am | en | matches |
|---|---|---|---|---|
| V2Home | a joined upcoming drop moved | `home-moved-am.png` | `home-moved-en.png` | yes: the card's clock panel carries "Moved to … · your entry carries over and isn't refunded" (Amharic in full) |
| V2Join | the sheet on a moved drop | `join-moved-am.png` | `join-moved-en.png` | yes: "Moved from Yesterday, 9:11 PM. If it moves again, your entry carries over and isn't refunded." under the date, Pay at the entry |

## Gaps
- The smoke step hasn't run yet: the Mac is on battery (drop-backend freezes if it sleeps).
- `drop-state.test.ts` lacks direct cases for the `startAt` form and for the no-`startAt` form outside the room; that
  file isn't in F54's `owns`. `client.test.ts` covers both forms in the room (proven red).
- Detail's and You're in's re-read on a live move (`drop-detail.tsx`, `joined-screen.tsx`) are untested.
