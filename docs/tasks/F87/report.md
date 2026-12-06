# F87 — report

## Review brief
- **What changed (UI and copy only):** `apps/miniapp/src/features/home/final-card.tsx`, the guest Home's sign-up card, redrawn
  from the Final board (`docs/tasks/F85/design/V3GuestFinal.dc.html`, "Final call", `th.fc*` of the white theme): the
  glow at the board's place, the 64 px drop mark at −12° (aria-hidden), the tag, the 36/40 headline (am 30/45) with the
  board's marker, the new `finalSub` line, two tiles (38 px, 19 px icons, 13/12 px text), "Sign up free" then an 18 px
  arrow, the 32 px pill (13 px semibold, 7 px dot). The board's off-scale measures are inline (plan D6).
- **Copy:** `home.finalSub` in en and am (`packages/i18n/src/messages/home/*.json`), the am derived by a script from the
  board, equal codepoint by codepoint to the spec's line (plan D1).
- **Icons:** Sparkle, KeyOff and List leave `apps/miniapp/src/features/home/icons.tsx` (only the final card used them;
  outside `owns`, Home's own file); the card draws the board's paths at the board's sizes (plan D5).
- **Tests:** `final-card.test.tsx` (new, 6 tests); `home-screen.test.tsx` unchanged and green.
- **Risk:** low. No API, live, money, session or contract change; the card is in Home's lazy lower chunk.
- **The owner's decisions:** the number-only line and two tiles (6 Dec 2026, in the spec). Deliberately not done: One
  tap and the full line (F82), the mint/cream themes, the pill's blink (plan D9), the 18 px gap above the card (D8).

## Self-review
- Server is right / money / clock / idempotency: not touched (no API, no amount, no countdown).
- New values: `finalSub` is shown once, in the card; grep finds no other reader.
- Async tests: each test opens the card and asserts on its rendered region; the threshold test sets `/config` in the
  cache before render (`prepare`).
- Static export: no new route, no server API.
- Boundaries and privacy: no phone number; imports within the app and `@drop/*` packages.
- Copy: every string through `home.*` in en and am; no banned words.
- Screens: see Screens.
- Docs: Files and AC→tests in plan.md match the code (`guest-final` added: `guest-lower` cuts the card in am).

## Tests proven
| test | what was broken |
|---|---|
| the number-only line, en / am | red before the change (no line); then the line with " telebirr" appended: both red |
| two tiles: No password and Nothing hidden, no One tap | a third "One tap" tile added: red |
| Sign up free, then its arrow | red before the change (person-plus icon before the words); then the arrow moved before the words: red |
| the drop mark: 64 px, −12°, hidden from screen readers | red before the change (no mark); then `aria-hidden` removed: red |
| the pill: the count at or above the threshold, none under it | `shows(…)` replaced by `true`: red |

## Automated gate
| check | result | command |
|---|---|---|
| `pnpm check` (lean gate, `140bb19b`) | PASS: miniapp 146 files / 2,433 tests, i18n, format, static export | `pnpm check` |
| `pnpm build` | PASS (live build, static export OK) | `pnpm build` |
| `pnpm size` | PASS: `/` 288.39 (F86: 288.52), `/drop` 289.56 (289.57), `/drop/live` 288.6, `/me` 287.0, `/drop/wait` 287.29; all under 290 | `pnpm size` |
| final `pnpm verify` (`f86bb029`, main merged: up to date at 5af4a779; under `final-verify.lock`, battery 95 %) | PASS in 13 min, 1 flaky outside F87 (Gaps). Check: unit 2,434 (miniapp) + packages, golden, i18n, format; build; size `/` 288.31, `/drop` 289.56 (all under 290); live 106/106; static 1,081 passed + 1 flaky (10.7 min); dev 2/2 | `pnpm verify` |
| Home e2e (static) | PASS 62/62: `e2e/home.spec.ts`, `e2e/home-hero.spec.ts`, incl. `home-guest-final-{en,am}` and `home-guest-lower-{en,am}` | `pnpm build:mock && playwright test --project=static e2e/home.spec.ts e2e/home-hero.spec.ts` |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | met | `final-card.test.tsx` 7/7: the line en and am (exact, a `<p>`, no telebirr/Telegram), two tiles (exact text, no One tap), Sign up free then its one arrow (first text node before the svg), the drop mark (aria-hidden, −12°, 64 × 64), the pill at the threshold and under it; the region named "Ready for your last tap?" / "ለመጨረሻው ንክኪዎ ዝግጁ ነዎት?" (review Q2). `home-screen.test.tsx` unchanged, green |
| 2 | met | `home-guest-final-{en,am}` and `home-guest-lower-{en,am}` with `checkScreen()` green; design-match PASS on them against the board |
| 3 | met | final `pnpm verify` green (Automated gate), 1 flaky outside F87 |

## Screens
| frame | state | am | en | matches the board? |
|---|---|---|---|---|
| Final · Guest home | `guest-final`: the whole card under the header (pill with the mock's count) | `home-guest-final-am.png` | `home-guest-final-en.png` (equals `guest-lower`'s: the scroll stops at the page's end) | yes (design-match PASS; D3, D7–D9, D11, D12 deliberate) |
| Final · Guest home | `guest-lower`: the page's end, the card and the footer | `home-guest-lower-am.png` (the card's top under the header) | `home-guest-lower-en.png` | yes |

## Review findings
One pass: spec-verifier PASS, quality-reviewer PASS, design-match PASS. No BLOCKER or MAJOR.

| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| S1, Q5 | spec-verifier, quality | MINOR | report.md incomplete and its self-review contradicted the added `guest-final` state | fixed (this report, committed) |
| S2 | spec-verifier | MINOR | spec `planned` vs README `in_progress` | spec set to `verifying`, then `done`; the README row is the PM's in lane mode |
| S3 | spec-verifier | MINOR | plan's Screens row said "no count"; the mock shows 1,284 (≥ 50) | fixed in plan.md |
| S4 | spec-verifier, design-match | MINOR | `home-guest-final-en` equals `home-guest-lower-en` (the page's end) | noted in Screens and the plan; kept for the en/am pair |
| Q1 | quality | MINOR | `guest-final` scrolled before the parts above the card came in; nothing checked the card's place | fixed: scroll after `settled`, then poll that the whole card sits between the header and the nav (proof below) |
| Q2 | quality | MINOR | nothing checked the space between the headline's lines in the region's name | fixed: the tests find the region by its full name, which caught a real bug: the name read "Ready foryour last tap?" (the trailing space in the block span was trimmed); the space is now its own text node (proof below) |
| Q3 | quality | MINOR | the pill test rendered twice in one test | fixed: two tests, at the threshold and under it |
| Q4 | quality | MINOR | `FC.hl` spread `HL_MINT` and overrode its gradient | fixed: the board's band written out in full, `HL_MINT` no longer imported |
| D1 | design-match | MINOR | am: the mark's tip touches the first line's last glyphs by 2–3 px | rejected: the board places them the same (plan D12); text paints over and reads in full |
| D2 | design-match | MINOR | no screenshot of the pill without count or of no pill | rejected for this task: both states are unit-tested (the threshold pair here; launch mode in `home-screen.test.tsx`); one more screen pair isn't worth the e2e time for a branch the tests cover |
| D3 | design-match | MINOR | radius 28 and the shadow inline from the board, not the V3 card token | rejected: deliberate (plan D6; the spec asks for the board's measures); a token for the board's final-card style is a follow-up if the owner wants it |
| D4 | design-match | MINOR | headline at 800 vs design-spec §2 item 3 | recorded as plan D11 for the owner (the V3 boards and F85's hero both use 800; both change together if wrong) |

Notes: quality-reviewer — the drop path is now inline in five places (AppHeader, auth DropLogo, share-card, share-preview, this card); a shared mark is a kit follow-up.

### Fixes proven (red, then green)
| fix | red | green |
|---|---|---|
| Q2: the headline's space as its own text node | with the region found by its full name, all 7 card tests red: `Unable to find … role "region" and name "Ready for your last tap?"` — computed name "Ready foryour last tap?" | after the fix 7/7 and `home-screen.test.tsx`, 51/51 |
| Q1: the card's place checked after `settled` | the scroll broken to put the card's top 8 px from the viewport's top: `home-guest-final-am` red on the poll | restored: `home-guest-final-{en,am}` and `home-guest-lower-{en,am}` green |
| Q3, Q4 | refactors (no behaviour); the two pill tests were each proven by `shows(…)` → `true` before the split | green |

Nobody re-reviewed the fixes (the owner's one-pass rule); each is proven by its test.

## Gaps
- Flaky, outside F87 (passed on retry): `e2e/api-calls-live.spec.ts:216` "(4) a result visited twice (≤ 3 reads in all), and its bid log reads no result" — first error `4-result-again: over budget`: one `POST /live/ticket` on the result's second visit (budget 0). F75's live/result area; not seen in F86's verify; new to the flake list.
- The pill's no-count and no-pill states are proven by unit tests, not screenshots (D2).
- The pill's dot doesn't blink (plan D9).

## What changed
- The guest Home's sign-up card is the Final board's: the glow and the 64 px DROP drop mark at −12° (aria-hidden), the tag,
  the 36/40 headline (am 30/45) with the board's marker, the owner's number-only line, two tiles, "Sign up free →", the
  32 px pill (F83's threshold kept).
- `home.finalSub` in en and am, the am scripted from the board and checked codepoint by codepoint.
- The headline's accessible name keeps its space ("Ready for your last tap?"; it read "Ready foryour last tap?" before).
- Sparkle, KeyOff and List leave Home's `icons.tsx` (only this card used them); `/` first load 288.39 kB (−0.1).
- A `guest-final` screen in `e2e/home.spec.ts`: the whole card between the header and the nav, en and am.

## Deviations from the design
- Amharic headline line-height 45 instead of 40 (design-spec §2.2, rule 8; plan D3).
- Two tiles in two columns, no One tap; the line without telebirr/Telegram (the owner, 6 Dec 2026; F82 brings them).
- The glow uses the app's `--glow-mint` (0.28 → 68 %) instead of the board's 0.30 → 70 % (plan D7).
- The gap above the card stays the page's 32 px, not the board's 18 px (plan D8).
- The pill's dot doesn't blink (plan D9).

## Contract requests
None.

## Follow-ups
- For the owner: headlines at 800 (the V3 boards, F85's hero, this card) vs design-spec §2 item 3's "800 only for clock
  digits and prize amounts" (plan D11): confirm 800 for V3 headlines, or change both together.
- The pill's blink as the board's `v3s-blink` (plan D9), if the owner wants it: the hero's loop in the lower chunk.
- A shared DROP mark in the kit: the drop path is drawn inline in five places (AppHeader, auth DropLogo, share-card,
  share-preview, this card).
- Optional: a token for the board's final-card style (radius 28, `0 6px 20px rgba(27,26,58,.08)`) if more cards use it.
