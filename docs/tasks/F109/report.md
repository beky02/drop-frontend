# F109 — Report

## Review brief
- **What:** the three claim pages (`/claim`, `/claim/called`, `/claim/status`) restyled to the owner's final phone row 12
  (FinClaim, FinClaimCalled, FinClaimStatus), and given the Desktop row 6 layout from 1024 px (DeskClaim, DeskClaimCalled,
  DeskClaimStatus). Below 1024 px the phone pages, restyled; the gate, reads, writes and keys are unchanged.
- **Phone:** `confirm-screen.tsx` (the prize card with YOU WON and the won line, the heading, the fields with the pencil,
  What happens next, Not now), `called-screen.tsx` (the board's back arrow, the number pill, the steps, the note),
  `status-screen.tsx` (the board's timeline, the photo switch, Change + Help). Phone CSS in `claim.module.css`.
- **Desktop:** `claim-route.tsx` switches to the lazy `desktop/desktop-claim.tsx` inside `LazyBoundary` (holding and
  first paint: `desktop/claim-skeleton.tsx`; a failed chunk → the phone page). The form's logic moved into
  `use-confirm-form.ts`, shared by both layouts (one key per tap, unchanged `useClaimWrites`). The won line: `use-won-line.ts`
  (`resultQuery`, the server's `mine.bidsUsed` / `mine.spentSantim`, never polled). The Telegram card only for an https
  Telegram link (`telegramHref`).
- **Rule 9:** the full own number only on `/claim` and `/claim/called`; prize status masks the claim's own number
  (`maskOwnMsisdn`, plan D2) although the board draws it in full.
- **Outside owns:** `e2e/desktop-off-phone.spec.ts` (three claim visits, so the phone check covers the new chunk).
- **Risk:** a new ETB amount (the won line: money), the own number (privacy), `/` near the 300 kB gate (bundle), lane A's
  shell edits. **Decisions:** auto-approved plan D1–D12 (lane mode). **Not done:** the avatar pill ring (D11, after F108).

## Automated gate
The task gate (the owner, 9 Dec 2026: small tests per task).
| Check | Result | Command |
|---|---|---|
| lint + typecheck on changed files | PASS (0 errors; 9 warnings, all in files outside the diff) | `pnpm check-changed` |
| the touched Vitest files | PASS 77/77 after the review fixes (76/76 before; claim, claim/desktop, shell/desktop-pages) | `pnpm vitest run src/features/claim src/shell/desktop-pages.test.ts` (in apps/miniapp) |
| i18n key check | PASS (48 namespaces) | `node scripts/check-i18n.mjs` |
| mock build | PASS | `pnpm build:mock` |
| e2e | PASS 94/94 on the review fixes (`c5af9676`, main merged): claim 38, desktop-claim 36, desktop-off-phone 20. The first run had desktop-claim 23/36, fixed before review (the exact YOU WON match, the aside's mark, the 48 px Change, the am Telegram title, the 856 px card) | `pnpm exec playwright test e2e/claim.spec.ts e2e/desktop-claim.spec.ts e2e/desktop-off-phone.spec.ts --project=static --workers=2` |
| live build | PASS | `pnpm build -- --concurrency=2` |
| size-limit | PASS, every route < 300 kB | `pnpm size` |

Size-limit on the review fixes (live build): every route < 300 kB; `/` 297.49, **`/claim` 287.31**, **`/claim/status`
286.60**, **`/claim/called` 283.80**, the rest as below (unchanged). `/claim` +0.83 over the first run: `noBreak` from
`@drop/ui`'s root (review D2).

**After `git merge main` with F108 in** (`0aad44a7`, no conflict: F108 doesn't touch the claim files or
`desktop-pages.ts`): check-changed 0 errors; Vitest claim + shell 159/159; mock build; e2e claim + desktop-claim +
desktop-off-phone 94/94; live build; size every route < 300 kB: `/` 297.50 · `/drop` 296.54 · `/drops` 295.82 ·
`/drop/live` 295.23 · `/me` 293.81 · `/drop/wait` 293.65 · `/drop/result` 291.13 · `/me/drops` 287.90 · **`/claim` 286.53**
· **`/claim/status` 286.49** · **`/claim/called` 283.81** · the rest below.

The first run's size-limit (kB gzipped; F107's figures in brackets): `/` 297.49 (297.55) · `/drops` 295.80 · `/drop` 295.72 · `/drop/live`
295.21 · `/me` 293.79 · `/drop/wait` 293.63 · `/drop/result` 291.11 · `/me/drops` 287.89 · `/winner` 287.56 ·
`/practice/live` 286.93 · **`/claim` 286.48 (281.05)** · **`/claim/status` 286.44 (281.16)** · `/drop/joined` 286.40 ·
`/drop/bids` 285.16 · `/me/wallet` 284.84 · `/me/transactions` 284.18 · `/winners` 283.83 · **`/claim/called` 283.52
(278.35)** · the rest ≤ 282.84.
- The three claim routes +5.2 to +5.4 kB: the first-paint desktop skeleton (its shapes and CSS module, F98's way) and the
  phone restyle's CSS module (`claim.module.css`), on the claim routes only. The desktop bodies are a lazy chunk. Nothing
  reaches `/` (−0.06). perf-budget isn't on the panel: size-limit replaces it (the owner, 26 Nov 2026).

## Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| 1 Boards matched at 360 and at 1440/1280/1024, en + am, `checkScreen()` | PASS (deviations below) | `e2e/claim.spec.ts` claim-* (19 states × en/am at 360); `e2e/desktop-claim.spec.ts` desk-claim-{confirm,called,status}-{1440,1280,1024}-{en,am} + 9 states at 1440; desktop-claim.test (9) |
| 2 Rule 9: full own number only on /claim and /claim/called; status masked | PASS | claim.test "Claim received… the called number masked, never in full", "G7: the called number masked…"; desktop-claim.test "the timeline beside the photo switch; the masked number only", "G7 in the desktop frame… the number masked"; e2e checkScreen passes `ownPhone` only on confirm-* and called |
| 3 One idempotency key per action, retries reuse it | PASS | claim.test's key tests (confirm, retry reuses the key, call again, photo) unchanged and green; desktop-claim.test "the form is the phone's: checked before sending, then one key for the tap, and H5 replaces the page" |
| 4 Every route under 300 kB | PASS | `pnpm size`: `/` 297.49, the claim routes 286.48 / 286.44 / 283.52 |
| 5 The gate | PASS | the table above |

## Tests proven
Each new test, then what was broken to see it fail (restored after):
- claim.test "H4's prize card: YOU WON and the won line…" and desktop-claim.test "the breadcrumb, the title, the form
  card beside the prize card…": `useWonLine` always returned null.
- claim.test "H4's prize card…" (one read, never polled): the result query given `refetchInterval: 60_000`.
- desktop-claim.test "the timeline beside the photo switch; the masked number only" (and claim.test's two masking
  tests): `ownNumber` returned the full number.
- desktop-claim.test "G7 in the desktop frame… the number masked": the same break. With two attempts it stayed green
  (G7's line then says "you twice", no number), so the test now uses one attempt and asserts "+251 7•• ••• 389".
- desktop-claim.test "no Telegram card without a chat link, or with another site's": the card's link taken from
  `config.support.chatUrl` without `telegramHref`.
- claim.test "H6 past the call: its step loses the 'within 24 hours' line (plan D8)": c2's line at every step.
- desktop-claim.test "the form is the phone's…": the desktop form's submit only prevented the default.
- claim.test "H4's prize card…" (the no-break space, review D2): the amount without `noBreak`.
- desktop-claim.test "a failed desktop chunk: the phone page, at every width": the failure not reported and no
  fallback. (A null fallback alone stays green: the shell's `useDesktopLayout()` turns false once the failure is
  reported and the phone path draws the page, so the fallback covers one render.)

## Self-review
- Server is right: nothing optimistic. The pages show the claim as read; H5 comes only after the 201 (unchanged).
- Money: the won line's spend is `mine.spentSantim` (integer santim) through the i18n `useFormatEtb` at render; no
  arithmetic, no literal. The date is the result's `closedAt`, else `endedAt`.
- Clock: no countdown on these pages.
- Idempotency: one `useClaimWrites` per page, shared by both layouts through `use-confirm-form`; the desktop test asserts
  the key in the mock.
- New values: the won line's bids and spend are the result's `mine` (the user's own, not the winner's line); the number
  pill on H5 is the claim's `contactPhone`; status's line is the masked claim number.
- Async tests: each waits past the reads (two `run(600)` after open) and past the tap latch before a second tap.
- Static export: no new route; query params in `<Suspense>` as before; the desktop chunk is a client `lazy()`.
- Privacy: rule 9 as above; the Telegram link only via `telegramHref` (https t.me / telegram.me), `rel="noopener noreferrer"`.
- Copy: every string in `packages/i18n` (claimConfirm, claimCallBack, claimStatus) in en and am, from the boards by
  script; am plural `{bids, plural, other {#}}` to match en's placeholders.
- Screens: every state in en and am at 360, and the desktop states at their widths (e2e/screenshots).
- Docs: plan Files and AC→tests match the code; `e2e/desktop-off-phone.spec.ts` listed as outside owns.

## Screens
| frame | state | am | en | matches? |
|---|---|---|---|---|
| FinClaim | empty, filled, name error, KYC | claim-confirm-*-am | claim-confirm-*-en | yes; the kit phone field (D10) |
| FinClaimCalled | called | claim-called-am | claim-called-en | yes; "Calls come from" kept (D5) |
| FinClaimStatus | confirmed, calling, agreed, out, delivered, photo on/off, refused | claim-status-*-am | claim-status-*-en | yes; masked number (D2) |
| States G7 | unreachable, forfeited | claim-unreachable/forfeited-am | -en | phone states as before, restyled frame |
| — | not yours, loading, error, offline | claim-*-am | claim-*-en | yes |
| DeskClaim | filled at 1440/1280/1024; empty, name error, KYC at 1440 | desk-claim-confirm-*-am | -en | yes |
| DeskClaimCalled | 1440/1280/1024 | desk-claim-called-*-am | -en | yes (856 px card) |
| DeskClaimStatus | calling at 1440/1280/1024; delivered + photo on at 1440 | desk-claim-status-*-am | -en | yes; masked number (D2) |
| — (D9) | unreachable, forfeited, not yours, offline, loading at 1440 | desk-claim-*-1440-am | -en | the phone state in the desktop frame |

## Deviations
- Prize status masks the own number (rule 9; the board draws it in full): planned (spec AC2, plan D2). AC2 names
  `Me.phoneMaskedOwn`; the page masks the claim's own `contactPhone` (the number the team calls), as it did before.
- The won line's date is the app's Gregorian `day` format in am too (the board writes the Ethiopian date): D3.
- "Change name or phone" on desktop status is 48 px tall (the board's 46) for the touch target rule.
- The am line-heights are raised to 1.5 where the board's are tighter (rule 8).
- The phone field stays the kit's (+251 prefix, clear button) where the board draws one text with a pencil: D10.
- "Calls come from" stays under the note when `/config` sends a number: D5.
- Desktop's name field and the kit phone field side by side differ by 4 px in height (D10, design review D3).
- The number pill on H5 uses the app's grouping "+251 912 345 142" (the board writes "+251 91 234 5142"; design D4).
- The avatar pill isn't drawn current on the claim pages: D11 (top-bar.tsx is F108's).

## Findings
Panel of five on `47a84e1a` (main merged in at `bb0ddf55`, docs only): **spec-verifier PASS, quality-reviewer PASS,
design-match PASS, security-reviewer PASS, money-reviewer PASS.** No BLOCKER or MAJOR. MINORs and what became of them
(fixed in `F109: review fixes`; the fixes **were not re-reviewed**):
| # | Finding | Outcome |
|---|---|---|
| M1 / Q5 | The won-line tests didn't pin an amount; the fixture's `mine` spend equals the winner's | Fixed: the phone test sets `mine` to 4 bids / 2,800 santim (≠ the winner's) and asserts "4 bids · spent ETB 28"; desktop asserts "spent ETB 15" |
| S1 / Q5 | "No Telegram card without a chat link" didn't test a null link | Fixed: `it.each` over null and another site's link |
| D2 | The am won line broke "ETB / 15" across lines | Fixed: the amount through `noBreak` (a test asserts the no-break space; proven by removing it) |
| D1 | Phone status's Change was the kit's dark-ring `secondary` (the board: a light ring) | Fixed: the kit's `quiet` variant (the light ring), as desktop |
| D5 | A raw rgba on the switch's knob shadow | Fixed: `color-mix` on `--c-indigo` |
| Q4 | `useWonLine`'s `enabled` never passed | Fixed: removed |
| Q6 | A hard-coded `aria-labelledby` id | Fixed: `useId()` |
| Q7 (part) | claim-route's header said the award is read every 30 s | Fixed: "when the page opens, never on an interval (F57b)" |
| S3 | plan.md listed `claim-view.test.ts` (not changed) | Fixed |
| Q1 / M3 | Crossing 1024 px (a resize or zoom) remounts the form: the typed text and an open claim key are lost | Accepted: the claim isn't chargeable (a second key re-sends the same details as an edit), and only a desktop resize reaches it; the award re-read recovers the page. Follow-up: lift `useConfirmForm` above the layout switch |
| Q2 | Fields, steps, H5 body and prize card markup copied between the layouts | Follow-up: `ClaimFields({ form, look })` / `NextSteps({ look })` like `TimelineSteps` |
| Q3 | `styles as TimelineLook` casts a whole CSS module | Follow-up: explicit look objects (all 12 classes exist in both modules today) |
| Q7 (rest) | `PencilMark`, the icons, `spaced`, `useCalledNote` live in the phone page modules, so the desktop chunk imports them | Follow-up: move them into `components/` |
| D3 | Desktop's name field (55 px) and the kit phone field (59 px) side by side aren't level | Deviation (D10, the kit's PhoneField) |
| D4 | The number pill groups "+251 912 345 142" (the board "+251 91 234 5142") | Deviation: the app's own grouping (E2's, F66a QA3) |
| S2 | README's F109 row says in_progress | For the PM (lane mode) |
| S4 | AC2 names `Me.phoneMaskedOwn`; the page masks the claim's own number | Recorded (plan D2): the PM accepts or rewords AC2 |
| S5 | The name help and step 3 say "telebirr account" to phase 1's phone accounts | Owner ask (as drawn; "the rest as drawn") |
| S6 | `/claim/called`'s back arrow replaces the owner's 3 Dec "Close goes Home" | Owner ask (the newer board draws the arrow; plan D6) |
| M2 | money-copy.md lacks the won line and the delivery lines | For the PM (outside owns) |

## Gaps
- No real-backend smoke (no API, live or money-write change: the reads and writes are unchanged).

## Contract requests
None.

## Follow-ups
- The avatar pill ring on `/claim*` (top bar `SECTION_OF`), after F108 merges (D11).
- money-copy.md: the won line (`claimConfirm.wonLine`) and the boards' delivery lines (`claimCallBack.s1–s3b`,
  `claimStatus.c2b`) for the PM to record.
- Lift the confirm form above the layout switch (review Q1/M3); share the fields and steps markup through `look` props
  (Q2); explicit look objects (Q3); move the shared icons and helpers into `components/` (Q7).
- Owner asks: the name help and step 3 say "telebirr account" in phase 1 (phone login), as drawn (S5); `/claim/called`'s
  back arrow in place of "Close goes Home" (S6); the won line wording.
