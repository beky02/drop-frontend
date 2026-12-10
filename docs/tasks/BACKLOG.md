# Backlog

Every open follow-up across tasks, in one place. A task's `report.md` keeps its own list; this file is where those
lists meet, so nothing is lost between tasks. Rules for using it: [README § Backlog](README.md#backlog).

Built on 23 Nov 2026 from the follow-ups and review findings of all 23 reports (main `b7ce59e`). Each item names
its source as `task id` (for example `F06a L3` = F06's report, finding L3). Items already in a future task's spec are
not repeated here. They are listed under "Already in its spec" only so the plan gate knows they exist.

## 1. Fixes nobody re-reviewed

The user's rule (22 Nov 2026): one review pass per task, and each fix is proven by a test that fails before it and
passes after it. Not reviewed again is not the same as passed review. Before real users (telebirr UAT or F12), run
**one combined review pass** over these areas: money, live-clock and security reviewers on the files these fixes
touch. Proposed for F12. Not decided yet.

**Re-reviewed (29 Nov 2026): F12a and F12c.** Every row below up to F40, except F40's own (corrected 30 Nov 2026 by F12f's
spec verifier: F12c's scope left F40's back controls out and its review commit 2edc59c predates F40's merge; F12f
re-reviews F40's row), was re-reviewed on main's code by the
money, live-clock, quality, security, contract (and design) reviewers: each original BLOCKER and MAJOR still holds, no
longer applies, or its code is gone; 10 rows closed on proof; none regressed. The verdicts, file:line and guarding test
per row are in `docs/tasks/F12a/report.md` and `docs/tasks/F12c/report.md`; their MINORs are F12d. Drift corrected by
F12a: F32a's 298e81a changed app files too (not mock-sample only); F29b's fix is 51f2c6d (01690dd is the report);
F33's fixes are 01c9908..6f4f609; F34c's are ef859df..fe28d2e. **Re-reviewed (30 Nov 2026): F12f**, every row from F40 through F12e, F40's own included (verdicts, file:line, guarding
tests and reviewers in `docs/tasks/F12f/report.md`): every original BLOCKER and MAJOR still holds; two earlier fixes were
incomplete and are now whole (F40's SEC1, F12e's SEC3). **Re-reviewed (1 Dec 2026): F12g**, F12f's own row and every row from F43 through F52, plus five commits their lines
missed (verdicts, file:line, guarding tests and reviewers in `docs/tasks/F12g/report.md`): every original BLOCKER and
MAJOR still holds; F44's SEC4 was incomplete (a multi-certificate dev CA) and F47b's step order had regressed: both whole
again. **Re-reviewed (4 Dec 2026): F12h**, F12g's own row and every row from F55 through F66b, plus F70b (verdicts, file:line, guarding tests and reviewers in `docs/tasks/F12h/report.md`; five reviewers on main c85ef115): every original BLOCKER and MAJOR still holds or no longer applies (F57b S1 moved to F57d; F66a L1 done by F66b; F63 SEC3's sign-in half done by F70); none regressed, none new above MINOR; the three money BLOCKER fixes (F57 `fb9de994`, F57c `3aa64e46`, F66a) hold; the session's refresh, sign-in, logout channel and `safeLinkHref` compose. Corrected by F12h: F57c's money fix (`3aa64e46`, not `509dddb4`), F54's findings (a smoke BLOCKER and MAJORs, not MINORs only). **Re-reviewed (4 Dec 2026, evening): F12i**, F72 (its first review), F71, F73 and F62 (verdicts in `docs/tasks/F12i/report.md`; six reviewers on main 4892c201): no BLOCKER or MAJOR, new or regressed; every original MAJOR holds (F73 Q1, F62 S1/Q2); one regression from F72 (the English legal line wrapped, D1) fixed by F12i. **Still not re-reviewed: F12i's own fix (`e439ae83`) and every row after it.** The release-readiness review's first blocker (3 Dec 2026) is cleared.

| Task | Review pass on | Verdicts then | Fixes not re-reviewed |
| --- | --- | --- | --- |
| F04d | `f5229fa` | money FAIL (2 blockers), security not cleared | everything after `f5229fa` |
| F05d | — | merged while still blocked (`7635d24`) | M1 and M2 don't reproduce on the merge. L3, SEC4, C4 and CK1 accepted by the user in F05f |
| F05e | `1d875a9` | money, live-clock, quality, spec FAIL | the safe core up to `f73f6a9` |
| F05f | `4836bec` | spec, live-clock FAIL | `0f227e4` |
| F06a | `b87b452` / `4e1000a` | blocker A1 + majors, fixed | `448305a` and the other fixes |
| F06b | `3a064e9` | spec, quality, live-clock, a11y FAIL | `b5a4295`, `fe39cdc` (blocker L1 + 5 majors) |
| F06d | `ec59e09` | money, quality, a11y FAIL | `4ec3937`, `a840992` (moot: F13 removed the ask, ADR-F09) |
| F06e | `1e79324` | all PASS (minors only) | `81e7e61` |
| F05g | `51917d7` | — | `deeee13` |
| contracts 0.10.0 sync | never reviewed | — | `5c7ae76` (`fromSeq` gap rule, wallet mocks) |
| F07a | `bd5fd3a` | money FAIL (blocker M1, fixed and confirmed), quality, live-clock, design FAIL (majors) | `3e4ef23`: Q1 (REST only after a successful answer since mount), L1 (a bid on SCHEDULED is a gap, in `packages/live`), D1, D2 and the minors |
| F08a | `1e4cd4d` | seven PASS; design FAIL (major D1, fixed) | `9f3f6dd`: D1 (no thanks for a watcher), M1 (the refund line without a breakdown), Q1, D2, D3, S4, Q3, D6 |
| F10a | `2fa500b` | six PASS; quality FAIL (Q1), a11y FAIL (A1), design FAIL (blocker D1) | `7c0bdae` (Q1: `/me`'s data before its error, keeping a lost answer's key), `dc9c528` (A1: `Sheet` `focusOnClose`; D1: the save failure above the nav), `48c9d29` (minors) |
| F10b | `b9f8f2d` | design, security, perf, contract PASS; spec FAIL (S1), quality FAIL (Q1, Q2), a11y FAIL (A1) | `c895e08` (S1/S4 copy, Q1 data first, Q2 tests, A1 focus, SEC1/C2 commands only when anchored, P1, the minors) |
| F13 | `4b8a329` (code `f732f76`) | all eight PASS (minors only) | `2aa87bc` (Q1 C1 state, L2 confirm past 0:00, Q2 header, tests, comments) |
| F06h | `43ad1f2` | seven reviewers (design, a11y not run: `touches_ui: false`); contract FAIL (BLOCKER C1), spec and quality FAIL (MAJOR Q1 = S1), live-clock MAJOR L1 (in F06g's code); money, security, perf PASS | `219b66d` (C1 the result's hash from the mock's chain head, Q1/S1 a deterministic D1 → Claim → E1 journey, L1 the reply before the push, C2, C3, C5, Q3, Q4; Q2, Q5, Q6, M2, M4, S4 test edits). Each red then green in the report |
| F07b | `22865ac` | security, perf, spec, contract PASS; money FAIL (blocker M1), live-clock (L1), a11y (A1), quality (Q1), design (D1) FAIL on majors | `729cd48` (M1 no stated room without the server's, L1 PAID re-sub after leaving, A1 focus, Q1 fresh room after BALANCE_CAP, M2 A4b room under the shortfall, minors) |
| F06c | `5e571be` | spec, quality, live-clock, perf, contract PASS; money FAIL (major M1), a11y FAIL (major A1); design PASS on `d8ef897` | `d8ef897` (M1 no priced G4 retry in the final phase, A1 focus to B2's title when paused, A4 focus when the chips go, M4 only a covering chip, L1 one `isFinalPhase`, minors) |
| F04e | `9188b58` (code `2a2c757`) | spec FAIL (major S1: a report section only, fixed in the report); quality, money, security, contract PASS | `20ee01b` (Q1/M1 one hold per action through a token or `Retry-After` wait, Q5 every ended key stays ended, Q2, Q3/M2, Q6 in part, Q7, M3, S3/C4 and C1–C6 in request 020) |
| F20a | `58e71b9` | spec, quality, security: MINORs only (no BLOCKER, no MAJOR); L1 a red gate in the AC1 lane run | `7772e88`: L1 (ports print plain digits under `FORCE_COLOR`), SEC1 (next.config always takes ports.mjs's fake-live port; any loopback `ws:` URL fails a live build), SEC2 (the admin's `start` stays on 3001), Q2–Q5 (fixed test paths, `DROP_PORT_BASE` stubs, `resolveFakeLivePort`, a digit boundary), Q8 (board test title), S2–S5 (docs). Red then green in the report: L1, SEC1, Q3, Q4, Q5; the others are test or doc edits |
| F20b | `0426b17` | spec, quality, design, a11y PASS (MINORs only) | `a7f6a30` (Q1: the V1 alias pin in `tokens.test.ts` reads design-spec-v1.md itself and fails on a fourth alias; test code only, red then green in the report); `10f4286` docs only (S1, S2, D1) |
| F22a | `5af0d44` | spec, quality, money, contract PASS (MINORs only) | `67fd7b6` (M1 join's sample spend, wallet's ledger and `me.limits` compared; Q1 every composer lists all 13 areas; Q4 no area value-imports a composer; Q2 co-located area tests allowed; Q3, Q5, Q6 comments). Red then green in the report: M1, Q1, Q4, Q2; C1, S1, S2 report or spec text only |
| F20d | `35cdfe0` | spec, quality, money PASS (MINORs only) | `42e6b56` (test code only: Q1 use-join's 429 resend bounded on both sides of `Retry-After` with no real-time `waitFor` before the jump; Q2 one `jump` helper; Q3 a comment; Q4 kept-order 5f checks a `/me` resend one limit later; S3 a plan row). Red then green in the report: Q1 (R1, R1'), Q4; Q2, Q3, S3 naming, comment or doc edits |
| F22b | `52f67c0` (code `05eced2`) | spec, quality, contract, money PASS (MINORs only); perf-budget not on the panel (size +0.90 to +0.99 kB per route, below its +3 kB trigger) | `8357fad` (S1/Q1 `areas.test.ts`'s fixed list of query names removed, red then green with a spare query in the report; Q7 the `…Query` naming rule and Q8 the shim's reason and `keys.ts`'s roots in comments; S3 plan D7 reworded) |
| F22c | `8ce54be` | spec, quality, contract PASS (MINORs only) | `ca92bb1` (script and test code: Q1/C2 a path-level parameter's values and pending keyed per operation; Q2/C3 two marks with one key and one task kept; Q3 every problem in one refusal; C4 an unmarked `$ref` to a marked schema refused; C5 a `requestBody` property; Q4 Prettier asserted; Q5 `toEqual`; Q6 five x-pending cases; Q7 `found` asserted; S1 plan names). Red then green in the report: all (7 tests failing before the fix) |
| F21a | `e160d39` | spec, quality, design-match, a11y-i18n PASS (MINORs only) | `d8e4ede` (S1 Amharic H1–H3 and Title at 1.5 via `text-v2-title`; Q1 the guard reads `var(--x, …)`, `text-(--x)` and theme variables; Q3 Tailwind's default shadows and `leading-*` reset; Q2, Q4–Q8 guard and contrast tests; A2 reduced motion on `::backdrop`; A4 the exact `muted` list), `b106f3a` docs only (S3, D3, A1, A6). Each proven by a break in the report |
| F21b | `25e89a9` (code `733c0c0`) | spec, quality, a11y-i18n, perf-budget PASS (MINORs only); design-match not run (no screen or app file) | `175405a` (Q1 `check-i18n` compares every `index.ts` with one template; Q6 a file wrapped in its own namespace refused; A1 folder names are identifiers; Q3 the type case on `liveRoom.noSuchKey`; Q2 `e2e/routes.ts` comment; S1–S4, P1 docs). Red then green in the report: Q1, Q6, A1, Q3 |
| F20c | `4232730` | spec PASS; quality FAIL (MAJOR Q1–Q3), a11y-i18n FAIL (MAJOR A1 = Q1, A2, A3); no BLOCKER. **V2's first MAJOR fixes merged without re-review** | `2f724a5` (e2e only, no app code: Q1/A1 the width rule checks inside vertical scrollers and the Sheet; Q2 MSW's "no handler" and escaped `net::ERR_*` fail; Q3 `251…` without the plus fails the phone rule; A2 the copy rules read `aria-label`, `alt`, `title`, `placeholder`; minors Q4, Q5, Q9–Q12, A5, S1–S5). A3 rejected (`tokens.test.ts` keeps V1 classes in V1 files). Red then green in the report: 13 tests. Re-review: quality, a11y-i18n on `e2e/check-screen.ts`, `e2e/fixtures.ts` |
| F21d | panel before `55f5528` | spec, design-match, a11y-i18n, perf PASS; quality MAJOR Q1 | `55f5528` (Q1: strict test mounts no longer depend on "no custom route"; `src/test/copy.tsx`, `renderLiveRoom` defaults to the room's namespaces; P1: the merge cache keeps one entry per namespace set). Proven by 7 breaks in the report. Re-review: quality on the test mounts |
| F25 | `51f5628`, `fa759bc` | money BLOCKER M1, quality BLOCKER Q1, MAJOR S1=Q3, Q2, L1 | `6ee116a` (M1: `useConfig()` never hands out `defaultDrop`; Q1: a failed code lookup never suspends V1 pages again; S1=Q3: no reload without a tab store; Q2: offline is a retryable error) and the commit after `fa759bc` (L1: ConfigGate decides once per page load, never in the live room). **Two BLOCKER fixes not re-reviewed** (the owner's no-re-review rule). Re-review: money and quality on `apps/miniapp/src/config/**`, `use-drop-id.ts` |
| F26a | panel on F26a's review commit | contract BLOCKER C1 (the winners mock invented bids, spend, mask), MINOR/MAJOR rest | `79a13d5` (C1: winners from the drop's result, counted from the log for a demo close, left out otherwise) and the other fixes, proven red then green. **A BLOCKER fix not re-reviewed** (the owner's rule). Re-review: contract, money on `mocks/areas/winners/**` |
| F27a | `d74a8df` | quality Q1, money M1–M3, live-clock L1 MAJOR | `b6ef608` (L1: a resend window ends when either clock says so), `f2515ee` (Q1: join waits out Retry-After; M2: the tick travels with a kept key; M3: any open send counts), `7d77454` (M1: a 422 isn't "nothing charged"; the busy 503 never says it), proven red then green, not re-reviewed. Re-review: money on `features/join/**`, `lib/owner.ts`, `features/live/use-bid.ts` |
| F26b | the 27 Nov panel | money M1, design D1, D2, live-clock L1, quality Q1 MAJOR | the "F26b: review fixes" commit (M1: a free cheapest drop hides the sub line, no "ETB 0"; D1: the end card alone is the empty state; D2: the kit DropCard CTA keeps one line in am; L1: core-ts `serverNowMs`, no tick → nothing is today; Q1: the chip checks measure the pills), proven by breaks, not re-reviewed. Follow-ups: paging past 20 per status; APPLIANCE, AIRTIME, OTHER chips wait for the owner's labels |
| F27b | `7354b09` | design BLOCKER D1, money BLOCKER M1, live-clock BLOCKER L1; MAJOR S1, S2, M2, L2–L4, D2 | `a065884` (M1: no before → after row when the fee isn't covered; M2, S2), `fb0dc64` (L1: `serverNowMs`/`remainingMs` from core-ts; S1 join-closed holds; L2–L4; D2 no LIVE pill when paused), `200a160` (D1: the fake live server scripts lobby, room, pause and final). **Three BLOCKER fixes not re-reviewed** (the owner's rule). Re-review: money, live-clock, design on `features/drop/**`, `features/join/**` |
| F23b | `2be1852` | quality Q1 MAJOR | the commit after `2be1852`, proven, not re-reviewed |
| F27c | `70092d6` | quality Q1, Q2, live-clock L1 MAJOR | `cabf796` (Q1: a failed refetch after C4 keeps what it showed; Q2: a failed wallet read offers Try again; L1: the socket tests ported), proven, not re-reviewed. The real-backend join flow is written, not run (drop-backend down) |
| F28a | the six-reviewer panel | MAJOR M1/Q1/L2, D1, D2, L1, S1/D3 and MINORs | `7b247ee`, `2bcd5b8`, `72223ca` (the bid toast once per answer; the leader block's own lead; the feed's 48 px link; the live join into the room with its toast), proven, not re-reviewed. Merged back after the revert via the revert-of-revert `7760db2` |
| F29b | the six-reviewer panel | BLOCKERs S1=M2 (max spend missing), L1 (a stale moved start beat the snapshot), 1 more; MAJORs Q1, Q2 and 3 more | `01690dd`, each proven red then green; **three BLOCKER fixes not re-reviewed** (the owner's rule). Re-review: money, live-clock, quality on `features/wait/**` |
| F32a | `2f8487d` | contract BLOCKERs C1–C3 (sample notices contradicting the sample), MAJORs | `298e81a` and the commits after, proven red then green; **three BLOCKER fixes not re-reviewed** (the owner's rule); they were mock-sample only, no app code |
| F34a | the six-reviewer panel | money BLOCKER (a signed-out visitor saw "ETB 0"), MAJORs (the refund fold's entry claim, "Verified by SMS" without `Me.verification`, the fold's exact-text test, the three draft lines) | `bd7e35c`, each proven red then green; **a BLOCKER fix not re-reviewed** (the owner's rule). Re-review: money on `features/wallet/**`, `features/transactions/**` |
| F31b | the seven-reviewer panel | MAJOR D1 (the inbox refund split across lines), L1 (a busy 503 still said "You weren't charged." when its resend never went or got 429) | `9cc10f6` (MAJORs), `3da1650` (MINORs), each proven by a break; not re-reviewed. Re-review: live-clock on `features/live/use-bid.ts`, design on `features/notifications/**` |
| main fix (live join) | none (found by main's verify after F31b + F34a) | a live join stayed on Detail: the room sent the lobby back to the join sheet while REST, mid-refetch, already said joined | `8335a9b` (merged 7921d52): the lobby leaves only once a fresh REST read agrees the user isn't in; while REST says joined the room asks the socket again once and loads. **Never reviewed.** Re-review: live-clock on `features/live/room-screen.tsx` (does a socket still on the lobby after the one resync load for good?) |
| F34b | the five-reviewer panel | design MAJORs (I1's phase bars, I2's layout); 17 MINORs fixed, Q7 rejected | `85b508e` (review fixes), `1faa2e1` (the busy-key resend on limits and break), `9bb465c` (the 0.13.22 sync), `680ddf0` (e2e: `/me/limits` redirects in phase 1); not re-reviewed. Re-review: design on `features/{how,fairness}/**`, contract on `features/limits/**` |
| F33 | the five-reviewer panel | contract **BLOCKER C1** (`X-Server-Time` read as a date, not epoch ms: every countdown ran on the phone's clock); MAJORs S1, C2/Q5, C3, Q1, Q2, D1 | the commits after the panel on `task/F33-login` (to 6f4f609), each shown failing first; **a BLOCKER fix not re-reviewed** (the owner's rule). Re-review: contract and live-clock on the server-time offset, security on `lib/session*` and the gate's `next` |
| F34c | the six-reviewer panel | contract **BLOCKER** (a test fixture with fields the contract doesn't allow); MAJORs (Help decided before sign-in finished; a failed drop read quietly dropped the drop) | the commits after the panel on `task/F34c-help` (to fe28d2e), each proven red then green; also not reviewed: the 0.13.23 sync and its mock change, the dev phone placeholder fix, the smoke step, the visitor's return path. Re-review: contract on `mocks/areas/support/**`, quality on `features/help/**` |
| F35 | the six-reviewer panel | 5 MAJORs (the clock flashing 0:31 / Hot after a tap; rounds with no bot bid; the Watch step's tones; the money test's exact amounts; one more) | the commits after the panel on `task/F35-practice` (to 430abbe), each proven red then green; not re-reviewed. Re-review: live-clock on `packages/practice/**` and the room's practice props, design on `features/practice/**` |
| F25b | the six-reviewer panel | MAJOR (Help showed the default drop's figures when the drop's read failed; three reviewers) | `50d8509`, `c7355df`, each proven red then green; not re-reviewed. Re-review: quality on `features/help/**`, live-clock on `lib/live-demo/sim.ts` and `packages/live` samples |
| F30d | the six-reviewer panel | MAJORs L1 (an old deadline called a running drop "ended"), M1 (a PAUSED row resumed on the socket kept Bid back at 0:00), Q1 (overdue tests ran with a zero clock offset), D1 (the am cancelled chip wrapped) | `06dd9f1` and after, each proven red then green; not re-reviewed. Re-review: live-clock and money on `features/my-drops/use-overdue.ts` |
| F36 | spec, quality, design-match (+ part 1's panel) | part 1: 4 MAJORs; part 2: MINORs only | the commits after each panel on `task/F36-acceptance` (to b7fc2ca), each proven red then green; not re-reviewed. Re-review: quality on the V1 removal (`packages/ui`, the unused-key check), design on the renamed live-room landmark and the 22 px state paragraphs |
| fix auth-retry 0.13.25 | none (a contract follow-up) | the auth mocks' replay per 0.13.25 (a same-key retry after a success mints anew; a 503'd verify counts as a check) | `fix/auth-retry-0.13.25` (merged dda8f10, with F36's fresh sign-up account kept); never reviewed. Re-review: contract on `packages/api/src/mocks/areas/auth/**` |
| F40 | spec, quality, security | security MINORs (a refused push counted as a page to go back to; the sheet removal's URL) and the panel's others | the commits after the panel on `task/F40-back` (to fa851b4), each proven red then green; not re-reviewed. Re-review: quality and security on `apps/miniapp/src/lib/back*` and the BackBar |
| F12a | the re-review itself | new MAJORs L1 (the room's resync after a second lobby answer spun forever), Q1 (the config gate's reload loop when the WebView drops the write) | `task/F12-rereview` (merged 6118a19), each proven red then green; not re-reviewed. Re-review: live-clock on `features/live/room-screen.tsx`, quality on `src/config/**` |
| F12c | the free-entry pass (design, money) | money MAJOR (the result screen still showed "ETB 0") | the free-entry lines across detail, join, wait, result (merged 2099150), each proven red then green; not re-reviewed. Re-review: money on the free-entry branches |
| F12d | spec, quality, live-clock, contract | MINORs only | `task/F12d-minors` (merged 7e66987), each proven red then green; not re-reviewed. Re-review: live-clock on the silent-socket "ended" latch, quality on the per-part room boundaries |
| F30e | security, contract, spec, quality | quality MAJOR (the rename sheet judged "allowed now" by the phone's clock) | the commits after the panel on `task/F30e-me-live` (to d0e5c32), each proven red then green; not re-reviewed. Re-review: quality on `features/me/components/handle-sheet*`, contract on the mock "me" area |
| F41 | live-clock, quality, security, money, contract | MAJORs L1/Q1 (every exit took the code from the drop's read only: a pending or failed read left the room with no exit, You're in sent a failed read Home) | `a199017` and after on `task/F41-code-links` (to c227c11, merged f30f06b), each proven red then green; not re-reviewed. Re-review: live-clock on the exits by the page's own code (`useDropId()`, room, waiting room, You're in, bid log, claim), security on the old-link redirect (`e2e/old-links.spec.ts`), money on `resendKeyedWrite` callers |
| F39 | design-match, quality, security, spec | MAJORs D1 (G4 off the board), D2 (G5 unscreened: not routed), Q1 (the two-line limit never proven) | `418a058` on `task/F39-release-gaps` (merged 4fbbfe6), each proven red then green; not re-reviewed. Re-review: design on G4/G6 and the kit's Skeleton, security on `deploy/nginx/render.mjs` (wildcards, `form-action`, mock-build refusal), quality on `checkScreen()`'s `centred()` and cut-off rules |
| F42 | spec, quality, security, design-match, money, contract | MINORs only (money M1: G5's "nothing was charged" unvouched; security: a styled page through `render.mjs`) | `6ec97db` on `task/F42-release-polish` (merged 0d0a993), each proven red then green; not re-reviewed. Re-review: money on G5's vouched body and My drops' plurals, security on `render.mjs`'s style refusal and the CSP's `style-src-attr 'none'`, quality on `checkScreen()`'s containing-block rule |
| F12e | spec, quality, money, live-clock, security, contract | MAJORs Q1 (the page budgets never checked the screen they measured), Q2 (the token refresh came after the long waits), Q3 ("Lighthouse mobile" used raw figures, not DevTools throttling) | `4bfcfa8`, `41bda98` on `task/F12e-laptop-release` (merged 4f3bb7b), each proven red then green; not re-reviewed. Re-review: quality on `e2e/live-backend.smoke.ts` and the budgets harness, security on `scripts/api-mode.mjs --release` and `scripts/nginx-syntax.mjs` (F12f) |
| F12f | the re-review itself | MAJORs S1 (F40's row never re-reviewed), F12e N1 (the nginx syntax tests skipped before their render: `pnpm check` red without Docker) | `863154e` (L1: the resync ladder restarts per lobby spell), `bd867f4` (F40 SEC1 whole: a dropped push doesn't advance the place), `90adf077` (F12e SEC3: one local-backend guard), `9c4105cb` (nginx syntax without Docker), merged 6d3b5ee; each proven red then green; not re-reviewed. Re-review: live-clock on `features/live/room-screen.tsx`'s ladder, security on `lib/back*` |
| F43 | spec, quality, live-clock, money, design-match | MAJORs L1 (a reconnect moving the deadline after 0:00 while cut off: one render of "ended" — a real bug), S1 (the clock rule), S2 (scenario 1's rows), Q1 (8c's A3 wait) | `d6127803`, `addb05b8` on `task/F43-connection-scenarios` (merged d028611), each proven red then green (Q1's guard not made red); not re-reviewed. Re-review: live-clock on `EndWatch`'s deadline and the room's Retry hooks, quality on `e2e/connection-room.spec.ts` |
| F43b | live-clock, quality, spec, design-match | MAJOR S1 (Home's offline banner over loaded cards untested) | `6ecf038` and the review fixes on `task/F43b-connection-screens` (merged 8337991), each proven red then green; not re-reviewed. Re-review: live-clock on the cards' and Detail's frozen clocks, quality on `e2e/connection-screens.spec.ts` |
| F46 | spec, quality, live-clock, design-match, contract | MINORs only (C1/C2 tests on drops the contract allows, D1 the lone clause's capital, Q2 the guard's positive control, Q3 null kinds where an index would name them, Q5 the marks pinned) | `5acb1247`, `168b19a8` on `task/F46-sync-0-13-28` (merged 323ad5f), each proven red then green; not re-reviewed. Re-review: live-clock on `phaseKindOf` and `cardPhase`'s null and missing branches |
| F45 | spec, quality, money, contract, live-clock | MINORs only (the bell from Home's own read, ticket answers only, F32b skips on RATE_LIMITED only, honest wss comments, H2's entry) | `d0c893f` on `task/F45-inbox-rows` (merged 4421514), each proven red then green; not re-reviewed. Re-review: quality on `e2e/live-backend.smoke.ts`'s inbox and F29b steps |
| F43c | spec, quality, live-clock, design-match, security | MINORs only (Q1 a retry still offline, Q2 the bridge hold, Q5 scenario 11 in one loop) | `6389e9f4` on `task/F43c-connection-last` (merged 720aa06), each proven red then green; not re-reviewed. Re-review: security on `lib/session.ts`'s offline classification, quality on `lib/use-retry-when-online.ts` |
| F44 | security, live-clock, money, quality, spec, contract | MAJOR Q1/SEC1 (the dev CA's trust leaked into the budgets config through its import) | `a5358b19`, `7ce32ccc` on `task/F44-room-over-wss` (merged 172c7d2), each proven red then green; not re-reviewed. Re-review: security on `e2e/smoke-dev-ca.setup.ts` and `e2e/dev-ca-scope.test.ts` (the CA's scope, loopback-only names), money on the smoke's room bids |
| F47 | spec, quality, contract, design-match, security | MINORs only (SEC1 the consent rule pinned for the checklist, C1/C2, Q1/Q2/Q4/Q5, S1/S2) | `15e33b42`, `8a3985c8`, `f8a5d457` on `task/F47-sync-0-13-29` (merged c79bf75), each proven red then green; not re-reviewed. Re-review: security on "Don't show"'s consent path, contract on the mock's stats and onboarding |
| F48 | security, quality, spec, contract, design-match | MINORs only (Q1 MAJOR rejected with its contract source: the 503 voids the last code) | `9966a1e2` on `task/F48-sms-long-wait` (merged 5e42d03), each proven red then green; not re-reviewed. Re-review: security on A2/A3's 503 waits (no tap loop on the SMS budget) |
| F47b | spec, quality, contract, security | quality MAJORs Q1 (step B's absence check before the page's `/me` answered), Q2 (no monthWins case across the Addis/UTC month) | `5329712e`, `60819528` on `task/F47b-smoke-0-13-29` (merged 8695f7c), each proven red then green; not re-reviewed. Re-review: quality on the smoke's 0.13.29 steps, contract on the mock's monthWins and onboarding |
| F50 | contract, security, quality, spec, design-match | MINORs only | `83336a34` on `task/F50-sync-0-13-30` (merged 678bd45), each proven red then green; not re-reviewed. Re-review: security on H6's switch (consent on, never on off) |
| F48b | design-match, quality, spec | MINORs only | `d95926d2` on `task/F48b-waits-in-minutes` (merged fa35942), each proven red then green; not re-reviewed. Re-review: quality on `signInWait` and the minutes' rounding |
| F49 | live-clock, security, quality, spec | MINORs only (L2 the 4409 read from the gateway, Q1 a wrong premise in the report corrected) | `88656b8c` on `task/F49-connection-real-backend` (merged 60375d3), each proven red then green; not re-reviewed. Re-review: quality on the smoke's four connection steps |
| F51 | contract, money, live-clock, quality, spec | MINORs only (the mock's receipts: unique ids, the window, a cancelled drop; the tests' stubs) | `23c6d335`, `4894083b` on `task/F51-sync-0-13-31` (merged ff4c644), each proven red then green; not re-reviewed. Re-review: money on the receipts' spend, contract on the mock's receipts |
| F52 | money, live-clock, quality, spec | quality MAJOR Q1 (phase 1's absence checks could pass before `/config` answered) | `403c1474` on `task/F52-real-backend-coverage` (merged 242fda3), proven red then green; not re-reviewed. Re-review: quality on the smoke's F52 steps, live-clock on the pause/resume and lobby checks |
| F12g | the re-review itself | none new above MINOR; F44 SEC4 incomplete → SEC2, F47b's step order regressed → QB1 | `101be689` (SEC2: a multi-certificate dev CA refused), `e71f24ed` (C1: mock receipts spaced), `2cf9c8d9` (QA3–QA5), `7b771501` (QB1: Don't show last, pinned by `e2e/smoke-order.test.ts`) (merged cdfe836), each proven red then green; not re-reviewed |
| F55 | live-clock, money, quality, spec | MINORs only (12 fixed, 1 rejected unreachable, 2 follow-ups) | the review fixes on `task/F55-live-help-cleanup` (merged e197de8), each proven red then green; not re-reviewed. Re-review: live-clock on the room's "over" off the shared ticker, money on Help's fresh receipts |
| F56 | security, quality, spec | MINORs only (SEC4 a follow-up, Q2 a gap) | the review fixes on `task/F56-vercel-deploy` (merged e9f33a0), each proven red then green; not re-reviewed. Re-review: security on `deploy/vercel/**` (the Build Output routes, the origin and mock refusals). **Unproven until the owner's first Vercel deploy** (the routes as Vercel applies them: the README's post-deploy check) |
| F54 | contract, money, live-clock, quality, spec, design-match | a smoke BLOCKER (C1/L1/Q1) and MAJORs (L2, D1/Q2), fixed in `a6151725` (corrected by F12h: the row said MINORs only); the smoke's postpone needs a drop 30+ min out | `a6151725` on `task/F54-sync-0-13-32` (merged 22bd61c), each proven red then green; not re-reviewed. Re-review: live-clock on the `postponed` readers; money on "your entry carries over" |
| F58 | quality, spec, money, design-match, security | quality MAJOR (a double close; also design-match and security), money: a late may-have-charged answer | `5c9b682f` on `task/F58-back-closes-sheets` (merged 617aa64), each proven red then green; not re-reviewed. Re-review: money on a join answered after the sheet closed; security on `next` and history |
| F57 | quality, spec, money, live-clock, contract-keeper | **money BLOCKER M1** (a 201 must mark the user's state stale at once), live-clock L1 | `fb9de994` on `task/F57-calls-when-needed` (merged 0efc5213), each proven red then green; **a BLOCKER fix not re-reviewed**. Re-review: money on the bid's 201 standing in for re-reads (`use-bid.ts`, `lib/live.tsx`); live-clock on the snapshot and `you` ordering |
| F59 | contract-keeper, live-clock, money, spec, quality, design-match | live-clock MAJOR L1 (an older server's gate postpone ignored in the room) | `862da23b` on `task/F59-sync-0-13-34` (merged 4325b31), each proven red then green; not re-reviewed. Re-review: live-clock on the gap and resubscribe path |
| F57b | quality, spec, money, live-clock, contract-keeper | MAJORs L1 (a retry paused while hidden), C1 (`onboarding.checklistHidden`), M1 (refunds and credits shown via the bell's count); S1 moved to F57d | `3b50966e` on `task/F57b-brave-pass` (merged cad5c704), each proven red then green; not re-reviewed. Re-review: money on the PATCH and join answers standing in for re-reads; live-clock on the return rule |
| F63 | security (lead), quality, spec, contract-keeper | MAJORs Q1/C1 (a full or null localStorage counted as kept), Q2 (the smoke's kept shape) | `ee907b5f` on `task/F63-stay-signed-in` (merged c6997621), each proven red then green; not re-reviewed. Re-review: security on `lib/session.ts` (the kept token, the Web Lock, the revoke of a superseded token, telebirr never kept) |
| F64 | contract-keeper, security, live-clock, quality, spec | MAJORs C1 (My drops' empty row), S1 (the bid log's token), L1 (Detail's re-read past the shared age) | `84832db3` on `task/F64-sync-0-13-35` (merged ccb7b322), each proven red then green; not re-reviewed. Re-review: security on which reads go token-less; live-clock on no clock from a shared answer |
| F57c | money, live-clock, contract-keeper, quality, spec | **money BLOCKER M1** (a replayed join answer could write an old balance), live-clock L1 | `3aa64e46` (money M1) and `509dddb4` (live-clock L1/C2; corrected by F12h) on `task/F57c-join-in-two-calls` (merged d9cf2555), each proven red then green (the replay test with the balance higher and lower); **a BLOCKER fix not re-reviewed**. Re-review: money on the join's answer standing in for re-reads |
| F66a | money, live-clock, security, quality, spec, design-match | **money BLOCKER M1** (the held join sheet redrew the balance), the tap latch (400 ms from the Pay tap) | `the review fixes` and the later fixes on `task/F66a-qa-fixes` (merged c804f87e), each proven red then green; **a BLOCKER fix not re-reviewed**. Re-review: money on the held sheet's balance; security on the gate's encoded segments and the own-number masks |
| F68 | security (lead), contract-keeper, quality, spec | quality MAJOR Q1 (no tests for the online wait or a logout mid-retry), spec MAJOR S1 (the 429 test couldn't tell Retry-After from the fallback) | `865ace58` on `task/F68-refresh-retry` (merged 28f01052), each proven red then green; not re-reviewed. Re-review: security on the refresh retry (`lib/session.ts`) |
| F61 | spec, quality, design-match, security | quality MAJOR Q1 (a failed sign-in covered the legal pages); SEC1/SEC2 the exact `/legal` exemption | `2eb3c885` on `task/F61-legal-pages` (merged 120dcbad), each proven red then green; not re-reviewed. Re-review: security on the gate's `/legal` exemption |
| F70 | security (lead), quality, spec, design-match | quality MAJOR Q1 (a test didn't pin which token was revoked); security minors SEC1 (a dot-segment path past the same-origin check), SEC2 (a launch queued behind a sign-in could spend its token), SEC3 (a tab mid-launch could re-keep a logged-out login), SEC4 (a spent replaced token not revoked) | `0d2ee80b`, `3d71e9d6`, `ce23c54b` on `task/F70-small-follow-ups` (merged 0d272f85), each proven red then green; not re-reviewed. Re-review: security on `lib/session.ts` (signIn under the lock, the cross-tab logout channel) and `safeLinkHref` |
| F66b | live-clock, quality, spec, contract-keeper | quality MAJOR Q1 (a clock jump moved pending timers along, so "nothing went by itself" wasn't proven); spec MAJOR S1 (evidence: the claim screens 10/10 alone and on four workers, run and recorded) | `b529c2c2` (Q1), `6f2163d6` (C1, L1 `tightenTimers`, L6, Q7), `bad31f72` (C2, C3, Q2–Q6, S3) on `task/F66b-timers-flakes-lifetime` (merged 27f3d5e0), each proven red then green; not re-reviewed. Re-review: live-clock on the client's timers (`tightenTimers`, the hidden cadence) and the drop's lifecycle marks; contract on `dropStaleTime` and CLOSED; quality on the sign-in tests' long-timer watch |
| F72 | **none: no review panel ran** (the owner, 4 Dec 2026: stop after the final verify and smoke for the weekly limit) | — | **every F72 change** on `task/F72-minors` (merged a4f432a8): the session's SEC-N1, SEC-N2, C2; m2; MN1, MN2; the legal links' targets; F56 SEC4; Q2's real fix (a JOIN_CLOSED during ✕'s Back sent a second Back); Q1, Q3–Q5, C1. Each proven red then green; **never reviewed**. Review: security (lead) on `lib/session.ts`, money on MN2 and the join sheet's Back, quality, design-match on the legal line |
| F71 | contract-keeper (lead), live-clock, quality, spec | no BLOCKER or MAJOR; MINORs L1/Q1, L2, L4/Q2, C2, Q3, Q5/S1, Q6, C4 fixed, C1/S2/L3 and C3/S3 documented | `b0f51f5a` on `task/F71-sync-0-13-38` (merged 16bc617c): the MINOR fixes, each red first; **not re-reviewed**. The 4 Dec live-demo.spec red wasn't reproduced (no code change) | live-clock and contract on `lib/live.tsx`'s kept facts and `packages/live/src/client.ts`'s onDropChanged |
| F73 | spec, quality | quality MAJOR Q1 (the room test never showed a `join` line, so the trimmed copy wasn't proven); MINORs Q2–Q4 | `0ab5900b` on `task/F73-live-trim` (merged 8f6b4ac4): Q1–Q4, each red first; **not re-reviewed** | quality on the room's trimmed messages and the lazy sheet's preload |
| F62 | live-clock, security, spec, quality | spec and quality MAJOR S1/Q2 (the app's `?livelog=1` switch line untested); MINORs Q1 (one log per page), L2 (try/catch around the log), L3 (TIMEOUT/ABORTED tickets), SEC1 (quoted text), Q5, S2 and test hygiene | `fe23ca9a` on `task/F62-live-diagnostics` (merged 8e50b591): each red first; **not re-reviewed** | live-clock on the close causes (no timer moved), security on the log's content |
| F12i | security, money, live-clock, contract, design-match, quality | design-match D1 (a regression from F72: "Terms · Privacy" wrapped onto two lines in English on Welcome and log in); quality Q3, Q4 | `e439ae83` on `task/F12i-rereview` (merged 9b385b38): each box reaches 6 px toward the "·", 1 px around it; e2e asserts one line and both 48 × 48 boxes (red on F72's: 8 en states); the log-out test reads the app's session key; **not re-reviewed** | design-match and quality on `features/auth/components/legal-line.tsx` |
| F90 | `b59b75a5` (the `verifying` commit; assumed to be the one the panel read) | spec-verifier FAIL (MAJOR S1: the owner's placeholder support link missing from the mock `/config`, so no help card in mock mode), quality-reviewer FAIL (MAJOR Q1: a failed lazy chunk left Share opening nothing), design-match FAIL (MAJORs D1: six raw hex colours in components, D2: no screen of the signed-out bar); money, live-clock, security, contract-keeper PASS (MINORs) | `0df03a16` (D1's six `packages/ui` tokens, C1 the help card for `t.me`/`telegram.me` only, S2, Q10), `79c6c2a3` (Q1 Share and See prices only once the sheets' chunk is in, one retry; D4; L4), `f3794ebb` (S1 the mock `chatUrl`; D2, D3 screens; Q3, Q6, M4, M5, SEC1, L1, C2–C4), `ae942cac` (D1's tokens in the contrast test), `d2ea6825` (M3 money-copy rows, `kitTotal`), `43e0a60d` (Prettier), `8d01c54e` (two e2e specs: the when card's lobby clock, Back via Help) on `task/F90-drop-kit-mix` (merged 2e6befbc, 7 Dec 2026), each proven red then green; **not re-reviewed**. Re-review: quality on `features/drop/detail-sheets-lazy.tsx` (Q1); security on the help card's `chatHref` and the mock `chatUrl` (S1, C1); design-match on the six tokens and the guest screens (D1, D2); money on `covers.ts` and the cost card |
| F90b | `b4a5cdf6` (the `verifying` commit; the smoke's kit step `f5d954eb` was still uncommitted then, assumed read with it) | all six PASS: spec-verifier, quality-reviewer, design-match, contract-keeper, security-reviewer, money-reviewer (narrow: the kit rows' santim); MINORs only | `78f3dfb3` on `task/F90b-rich-prize-content` (merging into local main 7 Dec 2026): 9 MINOR fixes (Q1 the `display` wiring's two tests, S3 a kit row's own picture on screen, C1 the e2e "Coming up next" kits, Q3 one https helper, Q4/M1 the fixture's sum labelled, M2 an Amharic row value, Q5 the smoke's status checks; S1 fixed before `f5d954eb`, S2 in the report), each proven red then green; **not re-reviewed**. Re-review: security on `features/drop/content.ts` (text as text, https-only pictures); money on the kit rows' `valueSantim` (as sent, never × qty) |
| F91 | `979b943f` (the `verifying` commit) | spec-verifier PASS, quality-reviewer PASS; 4 MINORs (S1 the verify's evidence, S2/S3 docs, Q1 a comment), no BLOCKER or MAJOR | `fb668703` on `task/F91-two-red-tests` (merging into local main 7 Dec 2026): S2 README's In flight line, S3 the old assertion's line (`e2e/live-room.ts:283` on main) in plan and report, Q1 the kit fixtures' comment reworded in `e2e/home.spec.ts` and `e2e/home-hero.spec.ts`; S1 filled from the final verify (`30117061`). Docs and a comment only: nothing to prove red, **not re-reviewed**. Re-review: none needed in code; quality may glance at the toast test's `urls.slice(inRoom)` check (`e2e/live-room.ts`, reviewed once on `979b943f`) |
| F92 | `707a6b61` (the report-draft commit, code as at `4938ee59`; assumed the one the panel read) | spec-verifier PASS, quality-reviewer FAIL (MAJOR Q1: nothing checked "Starting…" or the Today heading, and the e2e setup depended on the hour), money-reviewer FAIL (MAJOR M1: Just ended's green amount had no test); live-clock, design-match, contract-keeper PASS (MINORs) | `18f5af84` on `task/F92-drops-version-b` (merging into local main 8 Dec 2026): M1, Q1, C1 (a local `ENDED` word), Q2–Q5, Q7, L1, L2, M2, D8, S1, S3–S6. The behaviour fixes each proven red then green (report "Tests proven"); Q2's e2e clamp, Q3, L1, Q7 and the docs fixes have no red step listed; **not re-reviewed**. Re-review: money on Just ended's amount (`features/drops/just-ended.tsx`) and the trust rule (`week.ts`); live-clock on the heard map and `movesOn` (`heard-status.ts`, `week.ts`) and `lifecycleOnly` with `isRegistered` (`drops/live-clock.tsx`); quality on the e2e's hour clamps (`startingWeek`, `tonightAt` in `e2e/drops.spec.ts`) |
| F93 | `fc2cf63f` (the report-draft commit; assumed the one the panel read: it saw neither main's merge `88f2023c` nor `0079b48a`) | spec-verifier MAJOR S1 (no test proved AC6's button hovers; quality Q5 too); quality, design-match, money, live-clock, perf-budget MINORs only; no BLOCKER | `0eb727a7` on `task/F93-home-desktop` (merged `335942df`, 8 Dec 2026): S1 (the three buttons' hover e2e), S2/L1 (the desktop's off-screen and hidden-page pauses), L2 (a resize across 1024 px), Q1 (checkScreen's scale ratio, `e2e/check-screen.ts`, shared by every screen test), Q3, Q4, D1, D2, D4, S5; `0079b48a`: M1 (the desktop cards' exact Join prices) and the desktop stage's photo capped at its natural size (after the panel). Each behaviour fix proven red then green; **not re-reviewed** | quality on `e2e/check-screen.ts`'s scaled boxes and the hover e2e (`e2e/desktop-home.spec.ts`); live-clock on the desktop hero's pauses and `useDesktop` (`features/home/desktop/**`, `use-desktop.ts`); design on the heads' and footer's negative margins (`desktop.module.css`) |
| F94 | `74ea7544` (the last code commit before the fixes; assumed the one the panel read: the report doesn't name it) | money-reviewer FAIL (MAJOR M1: Just ended's spent amount had no exact-string test), quality-reviewer FAIL (MAJOR Q1: the guest Home ignored the desktop failure flag, so a failed chunk left the 1440 px page in the 480 px column with no header); spec-verifier, design-match, live-clock-reviewer PASS (MINORs); no BLOCKER | `e24ca1c5` on `task/F94-desktop-drops` (merged `d515876b`, 8 Dec 2026): M1 (the two cards' exact names, and spaces between the link's flex items), Q1 (`useDesktopLayout()` for Home and Drops), L1 (the room's `you` only while live), D2, D4, D5, Q2–Q6, M2, S2, S4, S3 (e2e AC6 on `notjoined`); then the S3 locator fix in `F94: verified` (the signed-in Join is a link, not a button: `e2e/desktop-drops.spec.ts`, caught by the final verify). Each behaviour fix proven red then green; **not re-reviewed**. Re-review: money on Just ended's amount and the wallet pill (`features/drops/desktop/desktop-ended.tsx`, `shell/desktop/top-bar.tsx`); quality on the failure flag (`shell/use-desktop.ts`'s `useDesktopLayout`, `components/lazy-boundary.tsx`, `features/home/home-screen.tsx`); live-clock on Your drops' lines (`features/drops/desktop/your-drops.tsx`, `your-drop-line.ts`) |
| F95 | `692ce98e` (the report-draft commit; assumed the one the panel read: the report doesn't name it) | live-clock-reviewer **BLOCKER L1** (last taps' ages by hand, not core-ts) and MAJOR L2 (the photo's live chip not dimmed on a silent socket); spec-verifier MAJORs S1 (AC6's tests couldn't fail), S2 (See all in every state); design-match MAJORs D1 (the share screenshot taken after Esc), D2 (a raw hex on the stage); quality-reviewer and money-reviewer MINORs only (money PASS); security-reviewer PASS, no findings | `4c063c8c` on `task/F95-desktop-drop-page` (merged `c1e165d7`, 8 Dec 2026; its final verify's one red, `e2e/back.spec.ts`'s time-of-day flake, fixed by [F96](F96/spec.md)): L1 (`agoParts` with the server offset), L2/L4, S1, S2, D1, D2, L3 (`use-held-clock.ts`: one hook for the phone's LobbyClock and the desktop), L5, D5, D7, D8, D10, Q4, Q5, Q7, Q8, S7, M1, M2, the am ago lines. L1, L2/L4, S2, D5, D8/Q7 proven red then green (report "Tests proven"); D1, D2, D7, D10, Q4, L3's move and the test-only fixes (S1, L5, Q5, Q8, S7, M1, M2) have no red step listed; **a BLOCKER fix not re-reviewed**. Re-review: live-clock on `features/drop/desktop/last-taps.ts` (L1) and `features/drop/use-held-clock.ts` (the phone's lobby clock now runs on it); money on the cost tiles, the cover line and the button's price (`features/drop/desktop/panel.tsx`, `panel-action.ts`; M3 untested) and the join pop-up's one key (`packages/ui/src/kit/sheet/Sheet.tsx` `modal`); design-match on the stage token and the 1024 px panel |
| F97 | `d80a0478` (the verifying commit; assumed the one the panel read: the report says the fixes came "after `d80a0478`") | design-match MAJOR D1 (Next up's clock red while outbid in HOT, against design-spec §2.5); spec-verifier, quality-reviewer, money-reviewer, live-clock-reviewer MINORs only; no BLOCKER | `43e2564c` on `task/F97-desktop-signed-in-home` (merging into local main 8 Dec 2026, not pushed): D1 (the digits red in FINAL/LAST only, `data-final`; the outbid title stays red), D3 (`.nuSide` gap 0), D2 tried (`.nuSide` 240 px under 75rem; Amharic Bid back still wraps at 1024: a §4 row), M1 (`DesktopPrize` keeps the space), Q5, Q6, Q7, Q8, S3 (the voted vote card's unit test), L4's comment. D1 (both ways), Q6, Q7, M1, S3 proven red then green (report "Tests proven"); D3's CSS and the Q5/Q8 removals have no red step; **not re-reviewed**. Re-review: design-match on Next up's clock colour and the side column at 1024 (`features/home/desktop/next-up-wide.tsx`, `desktop.module.css`); money on `DesktopPrize` (`features/home/kit-card.tsx`) and Bid back's price (`feeSantim`); quality on the in-place and room-numbers tests (`desktop-signed-in.test.tsx`) |
| F98 | `c781c296` (the verifying commit; assumed the one the panel read: the report names only the fix commit) | design-match FAIL (MAJORs D1: the signed-in greeting dropped its second line while the lists were out, so Next up and the cards jumped 32 px; D2: the drop page's screenshots came from a mutation build left in `out/`, also spec-verifier S1); quality-reviewer FAIL (MAJOR Q1: All drops' no-jump test never measured `DropsSkeleton`, also spec-verifier S2); MINORs otherwise; no BLOCKER (the spec's flags: UI only, no money, live or security reviewer) | `8e9f7119` on `task/F98-desktop-loading` (merging into local main 8 Dec 2026, not pushed): D1 (`useGreeting`'s `subPending`, the greeting holds its line with `GreetingSubSkeleton`), Q1 (the no-jump test measures the skeleton, then the chunk's loading, then the content), Q2 (the unsettled `DesktopTopBar` tested), Q3 (the dead service-worker toggle removed), Q5's two leftovers, D3 (Home skeleton cards 304/308 px), S3–S5; D2 had no code change (the mock rebuilt from the committed source, every screenshot re-taken). D1, Q1, Q2 proven red then green (report "Tests proven"); D3's CSS, Q3, Q5's removals and S3–S5 have no red step. design-match re-checked the re-taken screens and closed D1–D3; **the panel did not re-review the code**. Re-review: design-match and quality on the greeting's hold (`useGreeting`, `GreetingSubSkeleton`, `features/home/desktop/`); quality on `useDesktopLoading` (`shell/use-desktop.ts`: the hydration render equals the export, a phone keeps one loading view) and the no-jump measures in `e2e/desktop-loading.spec.ts` |
| F104 | `4380eef4` (the commit before the review fixes; assumed the one the panel read) | live-clock-reviewer **BLOCKER L1** (with no live card, an upcoming row's countdown ran on the phone's clock), fixed; spec, quality, money, security, design-match PASS (MINORs) | `5f5cd361` (L1, L2, S1, M1, Q1, Q4–Q8, D2, D7, D10, D11) and the merge `d2659f89` (F105's lines kept in `desktop-pages.ts`, its test and `app-shell.tsx`) |
| F105 | `09c370e5` (the verifying commit) | spec, quality, money, security, design-match PASS, no BLOCKER or MAJOR | `deb25216` (the search follows a new `?q=`, fixed desktop paths, one chip list, the error state at 480 px) |
## 2. Waiting on someone outside this repo
- [ ] **The owner, copy (F98 review D6, 8 Dec 2026): the slow note on the desktop drop page.** While one drop's page
  loads slowly, F98's skeleton shows the shared `states.loadingSlow`, "Slow network? Drops will appear in a moment." (a
  list's words on a single drop's page; no new copy was allowed in F98). Pick: a drop-page line of your own (en and am),
  or no slow note on the drop page. Either answer is a ~15 min fix with F98's D5 row (§4, "From F98").
- [ ] **The owner, copy (F97, 8 Dec 2026): where the signed-in desktop board and the phone Home's words differ.** F97
  kept the phone's keys (its spec: reuse the phone Home's copy; plan D12): the outbid title reads "Outbid by {handle}",
  not the board's English "You were outbid by…", and the Amharic kits line and winners head are the phone's, not the
  board's (`docs/tasks/F97/design/DkHome.dc.html`). The vote line's "drops next" is already the owner's 6 Dec word.
  Keep the phone's, or take the board's (en and am; a tiny copy change, no task flow). Also seen: the poll's option
  labels are English on the Amharic page (API data, with the gap hunt's "product specs in Amharic" row).
- [ ] **The owner, copy (F93 review D5, 8 Dec 2026): the sign-up card's "One tap · telebirr or Telegram" tile**
  (`home` `f1`/`f1s`, built by F89) promises a sign-in phase 1 doesn't have: telebirr login is flagged off and Telegram
  waits for F82 (B35 and the bot). The owner asked for it on 7 Dec ("lets add it with one tap with telegram or telebirr",
  F89's spec); design-match calls it untrue today, on the phone's final card and the desktop's. Keep it, hide the tile
  until a one-tap sign-in exists, or reword it (en and am). Any answer is a tiny UI change (no task flow).
- [ ] **The owner, the drop page's copy and one product rule (F90 and F90b, 7 Dec 2026).** F90b passed its plan gate
  without them; each folds into the next task on `features/drop/**`:
  - ~~the words for the USED and REFURBISHED condition cards~~ moot since main `365e359b` (the owner, 7 Dec 2026: "lets
    remove this"): the drop page draws no Condition, Warranty or Delivery cards; the fields stay in the contract;
  - How to win's "a little more each time: {fees}…" on a flat ladder (untrue) or a short one (the "…"); money copy (review M2);
  - whether a balance line is wanted when the balance covers the entry but no bid (F90 plan D1; today no line);
  - (F90b, product rule) should the drop page's "N players" line also hide under launch mode below `minPlayersToShow`?
    Today only F90b's "N joined in the last hour" hides (the contract's rule); the players line shows any count.
- [ ] **The owner: redeploy drop-backend staging to 0.13.45 (migration 0028, B36).** Until then staging answers 0.13.44 and
  F90b's prize blocks stay hidden there (read as absent members, tested). Needs drop-backend's local main pushed first.
- [ ] **Request 026 → drop-backend B32** (spec bad44d1, 5 Dec 2026; not started, after B30a, **waits for the owner's go on drop-backend**). `closed` gains the result's public fields and `lastBids` (no mask). For `won` the plan picks (c1) `closed.winningBid.seq` against the player's own last accepted bid's seq (+ optional `you.lastBidSeq`) or (c2) a tiny final `you` with `mine.won`; never a handle match (our F08a AC 2), with a test for a winner who renamed. The cancel's final `you` as 026 writes it. Their task session confirms the pick with us before its plan gate. Until then: F75's 0–10 s spread.
- [ ] **Scale to 10,000 players (drop-backend's PM, 4 Dec 2026; the owner's question).** No edge cache in front of the API (each API process keeps anonymous shared reads for their `s-maxage`, single-flight, but every request still reaches it); a production nginx `proxy_cache` is on drop-backend's board for ops and **the owner's call**. The socket: designed for 20,000 viewers a drop; measured 5,000 sockets at 50 bids/s (fan-out p95 352 ms); 10–20k in one drop and the 10k ticket burst are **not measured**: they need Linux load hosts and paid instances or the in-country host, plus **the owner's go**. Bids: one write path per drop, ~185 bids/s on the laptop (target 200); past it, 503 + Retry-After, nothing charged. The close: request 026 (a final private `you` with the player's part) via F75.

- [ ] **The owner: Terms and Privacy pages are dead on staging (the PM, 3 Dec 2026).** `/config`'s `consent.termsUrl` and
  `privacyUrl` point to `https://drop-frontend-gamma.vercel.app/legal/{terms,privacy}?lang=…`; the mini-app has no
  `/legal` route, so both open the 404 page (they're linked from Welcome, log in, sign up and Me). Decide: the
  mini-app hosts the two pages (a small task; the owner supplies the text, en and am) or drop-backend points
  `TERMS_URL`/`PRIVACY_URL` elsewhere. Either way they must open without signing in (F60). **The owner, 3 Dec: "Yes,
  host them here" → [F61](F61/spec.md), blocked on the owner's text (en and am).**
- [ ] **drop-backend, the staging gateway stalls (the PM, 2 Dec 2026).** Around 23:20 EAT `drop-staging-gateway` accepted
  sockets and sent nothing (no countdown anywhere, the room "offline") while `/healthz` and `/readyz` answered 200, so
  Render didn't restart it; the owner's manual restart fixed it. During the live drop after it, about 6 sockets in 13
  minutes were replaced (a 17-second frozen clock seen at 23:32:59). For drop-backend: the gateway's logs before the
  restart, a readiness check that notices a stuck socket path, and why sockets drop on Render.
- [ ] **The owner, low priority: a phase with no name (F46, 30 Nov 2026).** drop-backend 0.13.28 sends `kind: null` only for a
  6–8-phase drop (admin create allows 8 until B26c caps it at five); the contract suggests "a neutral phase, its number"
  (a new "Phase {n}" line); F46 shows the reset clause alone (no new copy). Decide only if such drops will exist.
- [x] **drop-backend B27c, a dev gateway over wss (F12e, 30 Nov 2026)** (merged on drop-backend d121b8d, no contract bump;
  the room on the real server proven by [F44](F44/spec.md), merged 172c7d2; its hand proof sent to drop-backend): the dev gateway hands out `ws://localhost:8001`
  tickets and the live client refuses any ticket that isn't `wss:` (F12d SEC2, kept), so a laptop can't prove the live
  room on the real backend; F12e drives the room's bids through the API and measures its budgets on the fake live
  server. B27c (proposed, beside B22f): an opt-in `DEV_TLS=1 make dev`, the gateway over TLS with a small dev CA and a
  localhost leaf (our answer to its D2), tickets as `wss://`; no contract change. Once merged: the room's journey and
  budgets on the real backend.
- [ ] **The owner, drop-backend's `.env`:** add `ADMIN_JWT_PUBLIC_KEY_PATH=./tools/keys/admin_dev_es256.pub` (it's in
  `.env.example`); without it a restarted `make dev` answers 401 to every dev admin token and F12e's cancelled-drop
  journey can't cancel (drop-backend's PM set it in the running stack only, 30 Nov 2026).
- [ ] **drop-backend, the smoke's seed winner:** F32b's claim test gets 429 RATE_LIMITED ("too many codes for this
  number") on the seed winner's SMS code request, since every lane's smoke uses that one number (F34a's smoke, 29 Nov
  2026). Needs a dev-only exemption or a per-run seed number from drop-backend; until then that one smoke test can fail.
  F31b's report: it is a per-number **daily** code cap on +251900000005; it clears within 24 h of the last request.
- [x] **The owner, design: three contrast calls before [F24](F24/spec.md) builds the kit** (`F21a` follow-ups). Decided 26 Nov 2026, built by F24: avatar-2 and avatar-4 darkened to reach 4.5:1 with white initials as drawn; a darker token for icons and placeholders that carry meaning (decorative icons keep `muted`); focus as an outer offset outline visible on any surface, field borders at 3:1.
  avatar initials (white on `avatar-2` 4.18:1, `avatar-4` 4.23:1: AA only as large text, the boards draw 12–14 px): a
  larger initial or darker colours; `muted` under 3:1 as an icon colour (`stage` 2.91, `line-soft` 2.89) and 3.29:1 as
  placeholder text on white; `--ring-focus` invisible on indigo surfaces (also presets' "selected" mark) and `--ring-1`
  as a field boundary 1.26:1 (`F21a A3`): an outer offset outline, for example.

- [x] **The owner (or a11y): axe's best-practice rules in `checkScreen()`** Decided 26 Nov 2026: on V2 routes and the shell only, from F24; V1 screens exempt until F36. (`aria-dialog-name`, `empty-heading`,
  `heading-order`, `landmark-unique`): today it runs WCAG tags only; these may fail V1 screens (`F20c A9`). Take before
  F24's kit, or leave.
- [ ] **F11's scope (admin, V14): products come from DROP's catalogue, not the console.** The owner decided at
  drop-backend's B19a plan gate (27 Nov 2026): `POST /admin/drops` takes `productId` only; products (`category`,
  `imageSmall`, `imageMedium`, `referencePriceSantim`) come from the catalogue seed or SQL; no admin product route.
  Admin create's 201 carries the drop's `code` and the product's category and sizes. F11's V1 line "Products CRUD
  with reference-price evidence upload" is out unless the owner reopens it at F11's scope (then a contract request).
- [x] **F28a (the V2 live room)** merged 28 Nov (`cc8892b`) after porting `e2e/live-demo.spec.ts` to the V2 room.
- [x] **Real-backend smoke on main, 28 Nov 2026 (drop-backend 87f2b41, 0.13.13): 7 passed, 1 skipped.** `/config`, Home's
  list priced from the server, sign-up and login with the sink's code, the app's join through You're in, the join replay
  charging nothing more. The bid step stays skipped until main syncs 0.13.13 (F37). The owner OK'd wiping drop-backend's
  dev database for a fresh seed; a fresh database needs `make migrate` before `make dev` (drop-backend's B27b fixes it).
- [ ] **Tooling: the mini-app typecheck reads stale `.next/types`.** A long-running `pnpm dev` in the main checkout left
  `.next/types/validator.ts` naming the removed `app/settings/page.js`, so `tsc` failed after F30a until `next typegen`.
  Make `typecheck` run `next typegen && tsc --noEmit` (or exclude `.next/types` from tsconfig and run typegen in build).
- [x] **Not a regression (29 Nov):** `e2e/live-socket.spec.ts`'s 3 failures on main came from the owner's long-running `pnpm dev`
  fake live server on 4175 (started 28 Nov, before the 0.13.13–0.13.18 syncs), which Playwright reuses. With the owner's OK
  the PM restarted `pnpm dev` (miniapp, admin and a new `fake-live` launch config) and the 3 pass. F31b adds a guard: the
  fake server's `/health` answers only to the code it was started from. `live-room.spec.ts › live-joined-toast-*` still flakes
  under load.
- [ ] **Contract 0.13.21 (drop-backend's B22c, `7aca598`): the reminders.** The T−15 SMS follows `smsReminders`; the inbox
  gets a DROP_STARTING row (F32a's `notifications.starting`); the 1-minute push stopped; nothing to a player on a break or
  excluded; late joiners get no SMS or DROP_STARTING. The next sync takes it (F31b if its sync isn't in yet).
- [ ] **Contract 0.13.20 (drop-backend's B21c part 1, `e1ad723`): the bid decision ceiling.** A bid's DB work gets a
  `statement_timeout` from the time left; undecided in time → 503 `INTERNAL` + `Retry-After`, nothing stored; a same-key
  repeat during the first attempt is handled; `Config.bid.decisionCeilingMs` no longer pending. F31b takes it with
  0.13.19 if its sync isn't in yet; check the live room's "Still checking" (F28a's `use-bid`) against the 503. Request
  020's rest (other keyed routes) is drop-backend's B21e; next on their side B22c (the T−15 reminder, DROP_STARTING).
- [ ] **Contract 0.13.19 (drop-backend's B22a, `6cd6c49`): the notifications inbox is served; F31b syncs it.** `GET /me/notifications`,
  `POST /me/notifications/read`; `Me.unreadNotifications` required; the worker writes OUTBID (one row per drop, updated
  every 5 s), PRIZE_WAITING and WINNER_ANNOUNCED (players only), DROP_CANCELLED with that player's `amountSantim` (request
  023 in-contract); rows kept 90 days. The task that syncs it (F31b or the next new one) restores the inbox's full
  approved cancelled line "{product} drop was cancelled · ETB {refund} is back in your balance" and runs F32a's inbox
  in live mode. Dev ran migration 0019. Still to come in B22b: the other Me fields, `GET /me/drops`, request 021.
- [x] (synced by F31a, 114b549) **Contract 0.13.18 (drop-backend's B20b, `a0a77ab`): the entry-fee tick is recorded once per account.** `Me.entryFeeAcknowledged`;
  an un-ticked join answers 409 `ENTRY_FEE_ACK_REQUIRED` before the drop lock; the join body is optional. With it the
  owner's "tick on every live join until B20" ends: the join sheet shows the tick only while `entryFeeAcknowledged` is
  false. The next sync takes it (F31 with 0.13.17); read CHANGELOG 0.13.18's deploy order. Dev ran migration 0018.
- [x] (synced by F31a, 114b549) **F31 syncs contract 0.13.17 (drop-backend's B21b, `d9f4161`) first:** the bid log is for players only while LIVE or
  PAUSED (401 without a session, 403 `NOT_REGISTERED` for a non-player); `log.csv` answers 409 until the drop ends; WS
  `paused` carries `pausedAt` and `remainingMs` (request 005 → in-contract) with 005's ping rule. F30c already synced
  0.13.16 (79da85d).
- [x] (synced by F30c) **Contract 0.13.16 (drop-backend's B23d, `4a08492`): the claim's recipient name (O16).** `Claim` gains
  `recipientName`, `nameEditable`, `detailsEditable`, `confirmedAt`; the name is redacted in every log. The next sync takes
  it with 0.13.15; F32 (notifications and claim) builds the screen. The dev stack ran migration 0017 (28 Nov).
- [x] (synced by F30c) **The next contract sync (0.13.15, drop-backend's B21a, `4bf5bab`): the live socket is players-only.** Tickets only
  for a signed-in session (401 without one, a per-user 429, a 503); on `sub` a registered player gets the room, anyone
  else a `lobby` snapshot plus `lobby.tick` (at most 1/s, on change) while LIVE or PAUSED; a SCHEDULED drop sends
  lifecycle only. Our live client already asks for no ticket without a session (F23) and shows the lobby (F23a), so
  the sync is marks, schema and mocks; the next task to start takes it (the owner: whatever drop-backend's main has).
  Coming: B21b (bid log and `log.csv` refused to non-players while LIVE; `paused` with `pausedAt` + `remainingMs`,
  request 005), B21c (the 3 s bid decision ceiling).
- [ ] **The owner, when convenient: a share line for a free drop.** F31b gives a free drop (entry 0) no Share, since the
  approved lines say "entry {entry}"; a free wording (en; Amharic for review) would let free drops be shared.
- [ ] **F34 (Transactions search, H2):** `GET /wallet/ledger?q=` matches a reference prefix ignoring case, or a typed
  drop code read as by-code reads it (`DR-7K2Q9`, `7K2Q9`, `DR7K2Q9`) for that drop's entry fee, bids and refunds; nothing
  else (the PM's answer to drop-backend's B24, 28 Nov 2026). Send the trimmed text as typed; the mock follows the contract.
  B24 (contract 0.13.12, or 0.13.13 if B20a lands first): `q` matches `^[A-Za-z0-9-]{1,32}$`, so a space inside, `#`, `%`,
  `_` or Ethiopic answers 422 VALIDATION: show "no results" on it (or send only those characters). The sync that takes it
  must fix the wallet mock: `reference` has a pattern (a `TB-`/`DEMO-`/`ADJ-` tail is 6 upper-case hex), so
  `DEMO-7K2Q9A` in `mocks/areas/wallet/fixtures.ts:96` fails ajv; `dropCode` follows `DropSummary.code`; five fields required.
- [x] (synced by F37, aa17b22) **drop-backend's main has B26a since 28 Nov (cc3d314, under 0.13.12):** the next sync is F37's, in the same task as
  the core-ts change, and it takes 0.13.10 (Winners), 0.13.11 (the golden patch) and 0.13.12 (B24's ledger) together.
- [x] (synced by F37, aa17b22) **F37 takes contract 0.13.11 (drop-backend's B26a, the golden patch, pre-approved):** `clock_cases.csv` 11 → 15
  rows, `phase_cases.csv` 9 → 11 (the 10000000 row expects phase 4, 10 s), `resume_cases.csv` 8 → 10; headers lose
  `max_duration_s=`; five default phases; `new = max(cur, now+reset)`, resume `now + max(left, reset)`, uncapped. Drop
  `hardStop()` and the `min(…)` in core-ts, update the tests that pin four phases or the row counts, and the mocks
  fixture that appends LAST. Any other sync after drop-backend merges B26a breaks core-ts' golden tests until F37: take
  drop-backend at `b35ab73` via `CONTRACTS_SRC` or ship with F37. `hash_chain_cases.csv`, `daily_root_cases.csv`
  unchanged (four phases).
- [x] (synced by F37, aa17b22) **Contract 0.13.14 (drop-backend's B23e, `2a0e1bf`): the share page is served** (`/d/{code}`: Open Graph HTML, then a
  302 to `/drop?code=`, cached 60 s); `/drops/{dropId}/share`'s url points at it; `Config.links.shareHost`. F31 (share
  sheet, Winners) syncs it, after F37's 0.13.13; request 013 is in-contract. Next on drop-backend: B21a (players-only
  room, 0.13.15) and B27b (`make dev` migrates first, `make seed-drop`).
- [x] (synced by F37, aa17b22) **Contract 0.13.10 (drop-backend's B23a, `b35ab73`): `GET /winners` is served** (cursor paging, `q` search that
  never matches a phone, the `Winner` shape, the masked phone only if the winner opted in). F31 (Winners) syncs it
  first, on top of F23b's 0.13.9. Still unbuilt: `deliveryPhotoUrl` (B23c), `MyDropState.bids` receipts (B23b), the
  claim's typed `recipientName` (B23d), the share page `/d/{code}` (B23e); our request 022 (a delivery status on
  `Winner`) is held as a product call. B26a (no hard stop, three golden CSVs) takes 0.13.11, for F37.
- [x] (synced by F37, aa17b22) **Contract 0.13.8 (drop-backend's B16e, `8ba1971`): `PATCH /me/handle` is served.** Whoever syncs next takes it
  with 0.13.7 (the owner: whatever drop-backend's main has): the marks table loses the operation, its two error codes
  and `Problem.nextChangeAt`; the mocks answer `503: ["INTERNAL"]` on it. The rule (O13): once per 30 days on the DB
  clock, a case-only rename counts, none while a joined drop is LIVE or PAUSED or in the minute before a joined
  SCHEDULED drop starts (409 `HANDLE_LOCKED_LIVE`). The rename screen is F30's (Me).
- [ ] **The next contract sync (0.13.7, drop-backend's B19a: drop codes and catalogue fields):** normalise a typed
  drop code before calling by-code (paths are logged; `dropByCodeQuery` and `useDropId` from F25); pair the server
  deploy with our 0.13.7 sync (an older mini-app can't open the new `?code=` share links); request 012's images are
  left out when absent (show `image`).
- [ ] **drop-backend, request 023** (the refunded amount on a DROP_CANCELLED notification; raised 28 Nov 2026 by F32a): **accepted**
  the same day, lands with drop-backend's B22 (`Notification.params.amountSantim` on DROP_CANCELLED). Until it's synced, the
  inbox's cancelled row shows "{product} drop was cancelled" only. Request 021 (a row's photo fallback) is accepted too, option (a) `MyDropRow.product.image`, with B22b; 023 lands with B22a (0.13.19).
- [ ] **drop-backend, request 014** (top-up final status): blocks [F04g](F04g/spec.md) (F04e's part B and A3), which
  blocks real top-ups. More urgent since 24 Nov 2026: every bid is paid from the balance (ADR-F09).
- [ ] **drop-backend, request [020](../contract-requests/020-repeat-while-in-progress.md)** (what a repeat of an
  Idempotency-Key gets while its first request still runs: the top-up and the global rule; 0.12.2 answers the join),
  written 25 Nov 2026 (`F04e A10`). Accepted into 0.13.0 (B21, every keyed route); lands with [F23](F23/spec.md).
- [ ] **The owner: confirm or overturn F04e's A1 choice.** A kept join key whose storage read throws now waits ("couldn't
  confirm", Try again reads again) rather than minting a key in memory. Worst case: a tab whose every read throws never
  joins. The other way: mint in memory and rely on 200 `ALREADY_JOINED` (F04e report, brief and Gaps).
- [ ] **drop-backend, request [018](../contract-requests/018-paid-bids-only.md)** (paid bids only: stop granting free
  tokens, deprecate the token fields), written 24 Nov 2026. In contract 0.13.2: B18a merged into drop-backend's local
  main `afb6d7c` (main `8012444`, 26 Nov 2026), request `in-contract`; lands with [F23](F23/spec.md)'s sync.
- [ ] **F23 (the owner decided, 26 Nov 2026: F23 drafts it for the owner's OK at its gate): a new frontend ADR superseding [ADR-F10](../decisions/ADR-F10-join-while-live.md)'s two stale
  points** (owner decision O6; drop-backend B17a `8012444` added its ADR-018–021, amended ADR-013 and ADR-016).
  ADR-F10 says joins close when a drop is postponed (lines 9, 19): now they stay open until the new start
  (drop-backend ADR-019). It says the funding gate is still checked at the start (line 24): B25 removes it (ADR-020).
  Accepted ADRs aren't edited. Touches [F25](F25/spec.md) (fake server and sim: a postponed drop's joins, no
  start-time funding check), [F27](F27/spec.md) (join on a postponed drop), [F29](F29/spec.md) (waiting room:
  postponed, a start-time cancel); [F23](F23/spec.md) checks its `postponed` handling against it (the PM's reading).
- [ ] **drop-backend, request [019](../contract-requests/019-join-while-live.md)** (join while LIVE, `joinOpen`),
  written 24 Nov 2026. Accepted into 0.13.0 (B20); lands with [F23](F23/spec.md), built in [F27](F27/spec.md) (F14
  superseded). F27's gate checks 0.13.0's answer to the request's open points (a cut-off, joining while PAUSED).
- [ ] **drop-backend, the F7 reality-check field:** request
  [015](../contract-requests/015-reality-check-flag.md), written 23 Nov 2026. F7 moved from F06c to **F06i** (blocked on
  it) at F06c's plan gate, 25 Nov 2026.
- [ ] **The user: the `FLAG_OFF` contract request** (which flag is off) (`F06b C3`). Its free-token half is moot since
  24 Nov 2026 (ADR-F09); paid bidding or top-ups being off still need their own copy.
- [ ] **The user / drop-backend: F02's golden rows** for `validate_ladder`'s check order, whole-ETB fees,
  `format_etb_cases.csv` and `phone_mask_cases.csv` (`F02` follow-up 1). Never decided.
- [ ] **drop-backend, request 017** (the caller's bid receipts in `GET /drops/{id}/me`, `DropResult.endedAt`): F34's
  "Report a problem" (was F10d) sends no receipts and F4 can't show a cancelled drop's day hash until it lands
  (`F10b` D2, D6).
- [ ] **drop-backend: where the public gets the verifier scripts** (B11 follow-up 9). F4 names them without a link
  (`F10b` D7).
- [ ] **Ethio Telecom:** telebirr's real JS bridge names (`docs/telebirr.md` Q1/Q2). Until then a live build has no
  session (`F02b`). Also: does telebirr reload or relaunch the WebView (`F01b M3`), and does a cancel mean no PIN was
  taken (`F04b G3`)?
- [ ] **Native Amharic copywriter:** every `TODO(am)` and the drafts listed in `packages/i18n/README.md` (F02b–F06d,
  at least 16 live-room strings). Also the am phase banner's ICU `select` (`F06a A4`) and plural forms for `{count}`
  strings (`F02b A6`).
- [ ] **Design:** export the Claude Design frames into `docs/design/frames/` (empty today). Then re-check F03's chosen
  values and F03c's stories with design-match (`F03`, `F03c`), and settle the final ring's pink and disabled greys
  (`F03b`).
- [ ] **Product copy and rules:**
  - G4's "You weren't charged" (`F04e B3`, → F04g) and the "can't be returned to telebirr" line (PRD S6).
  - A screen for a suspended account (`FORBIDDEN`, `F05b D4`), and whether a long `Retry-After` is capped
    (`F05b L3`).
  - An `AGE_RESTRICTED` screen at sign-in (design-spec §6 has none) (`F02c`).
  - G6 copy for an operations exclusion and the 6-month self-exclusion (`F03c`, also in F10's spec). *F10a: the
    exclusion's English ("Your account is paused") approved at its plan gate; the 6-month self-exclusion keeps the break
    copy (`/me` can't tell it from a break); Amharic drafted for the copywriter.*
  - D3's refund ledger label (`F01c M8`).
  - Amharic time-of-day and date wording (`F04a A6`, `F04b`).

## 3. Contracts

- [ ] **→ [F90b](F90b/spec.md): sync 0.13.45** (drop-backend B36, merged into its local main 90177a2, 7 Dec 2026; [request
  027](../contract-requests/027-rich-prize-content.md) in-contract): the rich prize content F90 hides. The owner's OK to
  sync: "Yes, sync it" (7 Dec). Staging answers 0.13.44 until the owner's redeploy (migration 0028): read each new member
  as possibly absent (F90b's spec, "From drop-backend's changelog").
- [ ] **→ [F68](F68/spec.md): 0.13.37 (drop-backend B16g, merged 7f66344, 3 Dec 2026): the 30 s refresh retry** (the owner's "Yes,
  allow it"). Descriptions only. The client rule:
  - single-flight;
  - on a lost answer (a timeout, a dropped connection, a gateway error without a problem body, a 500 INTERNAL), retry
    once at once (back online) with the same old token, under the Web Lock, and keep the retry's answer;
  - a 10–15 s timeout on the refresh request;
  - abort the abandoned request and ignore a late answer;
  - a 429 or 503 with `Retry-After` on the retry → wait and retry, not a second loss;
  - one retry per rotation; a second loss in a row or a 401 → log in again;
  - logout inside the window is a plain logout (204);
  - the mock must allow the one retry.
  When /pm confirms the merge: one task syncing 0.13.36 + 0.13.37 and adding the retry (an F63 follow-up; security
  review).
- [ ] **→ [F71](F71/spec.md): 0.13.38 (drop-backend B31a, merged 5810133, 4 Dec 2026): request [025](../contract-requests/025-shared-copy-dropped-on-admin-change.md) in-contract.** A publish, postpone, cancel, pause, resume, start or close ends the server's shared copies of `/drops/{id}`, by-code and every `/drops` page within about a second, just before the drop's socket event; up to 5 s while the server can't hear changes. Descriptions only. Client: nothing to build; keep applying a socket event's own fields (`postponed` carries `startAt` and `postponedFromStartAt`). F64's smoke keeps its 6 s wait until staging's API and worker run B31a (the owner's redeploy).
- [ ] **0.13.39 (drop-backend B28a, merged 4817d9b on its local main, 4 Dec 2026; not pushed): descriptions only, answers no request.** Staging's admin endpoints get their own public https service (`drop-staging-admin`, the owner's decision; the admin token is the only check there; production unchanged). Mini-app: nothing. Sync it together with 0.13.40. Admin (V14, after the owner's design): a hosted console's origin needs drop-backend's `ADMIN_CORS_ORIGINS` first (their backlog row); the free admin service sleeps after 15 min and may be suspended, so ask drop-backend's PM before testing against it.
- [ ] **0.13.40 (drop-backend B25e, merged 01d1d37 on its local main, 4 Dec 2026; not pushed): descriptions only.** (1) Socket order after `sub`, in words (our F71 L6 / F12i N3): on one socket nothing newer than a sub's answer comes before it; messages held during the read follow it without the bids and `you` it covers; a lifecycle message or `registered` count it already reflects may still follow (apply again); per socket only. (2) The start lead is the server's setting: 15 min in production, down to 1 min in a test environment (staging's admin service, once deployed): a staging drop can go live minutes after publishing, so countdowns just read `startAt`; a drop published < 10 min ahead sends no 15-minute reminder or DROP_STARTING. (3) The ingress paragraph is production's only. Mini-app: nothing to build. **→ one lane syncs 0.13.39 + 0.13.40 together after F75/F75b** (B21j's bump is now 0.13.41: take it too if it's out by then).
- [ ] **→ F68: sync 0.13.36** (drop-backend 26c1eed, B26c with B25c folded in, 3 Dec 2026). Admin create only (breaking there): every
  phase sends a `kind`, no `maxDurationS` or `minRegistrations`, `resetS` ≤ 3600, `fromS` ≤ 10800,
  `AdminDropRow.minRegistrations` gone. **The mini-app has nothing to do** (`Phase.kind` stays required and nullable;
  `DropDetail.maxDurationS` always null). Sync it with the next contract task, or with the admin app's first create task
  (F11, after the owner's design). Not into F64, which is in its smoke.
- [x] → [F64](F64/spec.md) (B31 landed as 0.13.35, drop-backend 589980a; request 024 in-contract). **Backend load and cost asks (the owner, 3 Dec 2026: "don't overload our backend… be very brave"; sent to
  drop-backend's PM).** (1) Replace the bell's 60 s `GET /me` poll: a per-user socket push of the unread count, or "on
  return, no interval", or a tiny `GET /me/badge` with an ETag. (2) ETag + 304 on `/me`, `/wallet`, `/me/drops`,
  `/me/notifications`, `/drops/{id}/me`, if it's cheaper for them than the body. (3) Public reads shareable at the
  edge (`/winners`; the drop lists if `isRegistered` moves to `/me/drops` only), with us not sending the token there.
  (4) `closed` carrying the result summary (low). (5) B30, the gateway's dropped sockets. **drop-backend's answer (3 Dec): B31 takes (1)
  as "on return, no interval" and (3) as proposed; (2) and (4) not now (§4 rows there); (5) is B30, in flight. Our
  request: [024](../contract-requests/024-bell-on-return-and-shared-public-reads.md).** **The owner, 3 Dec: "B31 only"**: B31
  started on drop-backend; no gateway plan upgrade for now (B30 stays the fix for the dropped sockets).
- [ ] **→ [F59](F59/spec.md): sync 0.13.33 and 0.13.34 as one task** (0.13.34 merged on drop-backend 444bb93, 3 Dec) (drop-backend's PM, 3 Dec 2026). 0.13.33 (cbdc5a9, B29) is
  admin only and additive: `POST`/`GET /v1/admin/products`, `AdminProductCreate`, `ProductImageUrl`, `AdminProduct`; the
  mini-app is unchanged (no public route, WS event, ErrorCode or flag). New server setting `PRODUCT_IMAGE_HOSTS` (unset
  on staging, required in production): keep it equal to our `DROP_IMAGE_ORIGINS`. 0.13.34 (B25a, in flight) removes the
  funding gate: POSTPONED no longer produced, and it touches drop status and the WS `postponed` event, so it needs a
  real sync.
- [x] **→ [F54](F54/spec.md): sync 0.13.32** (done, merged 22bd61c) (drop-backend main c9de52b, B25 part 1, migration 0023): the two-admin postpone;
  `postponedFromStartAt` on DropSummary/DropDetail/MyDropRow; WS `postponed` with `startAt` (a move) vs without (the gate's
  stop, until B25a); DROP_POSTPONED. The owner's answers at B25's gate: "No cap"; "No, any 2nd admin"; "Postponed drops
  skip it"; "Approve the draft". Next on drop-backend: B25a (the funding gate removed), B28 (the Render deploy kit).
- [x] **→ [F51](F51/spec.md): sync 0.13.31** (done, merged ff4c644) (drop-backend main daffd9f, B23b, no migration): `MyDropState.bids` required (the
  caller's own receipts, oldest first, at most 10; `[]` when not registered); request 017 answered in full. After F50's
  0.13.30. Next on drop-backend: B25 (admin postpone, no funding gate, migration 0023; the owner has a policy question).
- [x] **→ [F50](F50/spec.md): sync 0.13.30** (done, merged 678bd45) (drop-backend main fce2cd9, B23c part 1, migration 0022): `PUT /awards/{dropId}/photo-consent
  {show}` built (show: true needs consent, false never); `Claim.showDeliveryPhoto` and `Winner.deliveryStatus`
  (`DELIVERED | null`) required; request 022 answered "B: DELIVERED only"; `deliveryPhotoUrl` null until B23f (the
  owner's answer on where DROP's media lives). Next on drop-backend: B23b (bid receipts), then B25.
- [x] **→ [F47](F47/spec.md): sync 0.13.29** (done, merged c79bf75; the smoke step → [F47b](F47b/spec.md)) (drop-backend main ee72fc5, B22e): `Me.stats {dropsJoined, wins, monthWins}` and
  `Me.onboarding {dropJoined, checklistHidden}` required; `Preferences.homeChecklistHidden` (patch needs consent: 403
  `CONSENT_REQUIRED`); `smsReminders` on by default for accounts not made by phone sign-up. Not breaking. Next on
  drop-backend: B22g (AckTrue, gross spend; probably no bump), then B23b, B23c, B25; B16b (the real SMS adapter) alongside.
- [x] **→ [F46](F46/spec.md): sync 0.13.27 + 0.13.28** (done, merged 323ad5f) (drop-backend main b85a3b8; B22f: the inbox's CLAIM_UPDATE `{status}`
  and DEMO_CREDIT `{amountSantim}` rows, proven on the real server by [F45](F45/spec.md); B26b part 1: `kind` required and
  nullable on `Phase`, the WS snapshot's phases and the lobby's phase, null only for a 6–8-phase drop or missing during a
  deploy). Not breaking. B26c (admin create with kinds) is held with the admin console.
- [x] **→ F30e: sync 0.13.26** (done, merged 6774cc2) (drop-backend main 1cfb168, B22d part 1): `Me` gains `phoneMaskedOwn`, `verification`,
  `pendingClaim`, `handleChangeableAt` (required); `PATCH /me/preferences` opt-outs without consent, order 422 → 403 →
  429. B22e (stats, onboarding, homeChecklistHidden) and B22f (CLAIM_UPDATE, DEMO_CREDIT) still to come.
- [ ] **Ops / telebirr, for F39's CSP (29 Nov 2026):** the production and staging values of `DROP_IMAGE_ORIGINS` (the
  product images' host), `DROP_WS_ORIGIN` (assumed `wss://api.drop.et`, the API's host) and `DROP_FRAME_ANCESTORS`
  (does telebirr's WebView load the page top level, `'none'`, or frame it, and from which origin: drop-backend's
  `docs/telebirr.md` Q7, unanswered). F39 templates them; the deploy must set each.
- [ ] **drop-backend B23 (F36's acceptance §5, §9):** the share card's link-preview image and the `/d/<code>` web page
  (og: meta on the share page) are drop-backend's, not the app's.
- [x] **→ lane A after F30d: sync 0.13.25 + the sign-in retry check** (done: `fix/auth-retry-0.13.25` merged dda8f10; A3/A4 already followed it, six pin tests; the auth mocks changed) (drop-backend main cda591f, B21h part A; wording
  only). `POST /auth/otp/verify` and `POST /auth/signup` answer a same-key repeat while the first runs with 503
  `INTERNAL` + `Retry-After`; a same-key retry after a first that **succeeded** mints a fresh session or sign-up token
  and voids the held one, so never retry once the first answer arrived; a double send with both 200/201 and 503 keeps
  the 200/201. A sign-up that failed 409/422 leaves the token usable; a token another key used answers 400. A 503'd
  verify counts as a check (429), never a wrong try. Check F33's A3/A4 retry logic and the auth mocks' 503 against it.
  Request 020 stays `accepted` until B21j (the leave, the top-up).
- [x] **→ F30d: sync 0.13.24** (done, merged cb62143) (drop-backend main 6f05447, B22b part 1): `GET /me/drops` served (session, not consent);
  `MyDropRow.product.image` required (request 021 answered); 422 on another tab's, malformed or >200-char cursor;
  B22b's other rows now read B22d; a new B25 pending row `MyDropRow.postponedFromStartAt`. A 0.13.23 API answers 404,
  so the synced mini-app ships with this API or after it.
- [x] **→ F34c: sync 0.13.23** (done, merged b3bb51a) (drop-backend main 36af30a, B20c part 1, safer play off; descriptions only, no field,
  `ErrorCode` or golden change). While `flags.saferPlay` is false: `PUT /me/limits` and `POST /me/break` answer 409
  `FLAG_OFF` (the mocks must too); joins and bids never answer `ON_BREAK` or `LIMIT_REACHED_*` (`EXCLUDED` still does);
  spend is still counted, so `Me.limits`/`Wallet`/`you` spend may exceed a limit: never show it while off (or clamp);
  an old `breakUntil` no longer blocks a join or bid, but a top-up still answers `ON_BREAK`. The six B20c marks go.
- [x] **→ F34b: sync 0.13.22** (done, merged 770139d) (drop-backend main d6a4d4b, B21e part 1, request 020 item 1; the owner's standing
  approval for whatever drop-backend's main has). Additive (no field or `ErrorCode` change; a shared `KeyBusy` 503). A
  same-key repeat while the first still runs now answers **503 `INTERNAL` + `Retry-After: 1` at once** on consent,
  preferences, handle, notifications read, limits, break, support, claim and callback (and six admin routes): keep
  the key and resend after `Retry-After`; match 503 + `INTERNAL`, never the `detail` text. Who handles each: F34b the
  sync and limits/break; F34c support; F33 consent; **claim, callback and notifications read (F32a/F32b, done) → a
  follow-up** (unowned now; F36 at the latest); admin's → F11. Preferences and handle already honour `Retry-After`
  (check they keep the key). The rest of 020 is B21h (OTP verify, sign-up, the top-up create, the leave).
- [ ] **→ F23:** `contracts: sync 0.12.2` is no longer its own PR: drop-backend's main is at 0.13.2 (`8012444`, B18a
  merged 26 Nov 2026; F23 syncs whatever main has when it starts, the owner's note), so
  F23's 0.13.x sync carries 0.12.2 (the owner pre-approved the 0.13.0 sync, 25 Nov 2026). For it: drop-backend's changelog says to trust a first 201 when a double-tapped join's retry answers `JOIN_CLOSED`
  at the start; our `VERSION` 0.12.1 names older text than drop-backend's 0.12.1; a repeat of a join key while the
  first runs answers 503 with `Retry-After` (F04f's Retry-After row) (`F04e` contract notes).
- [ ] Update the statuses of contract requests 001–013: all but 004 still say `proposed`, though syncs answered some
  (009 partly in 0.2.0, 001 mostly in 0.1.3, 005's pause time in 0.6.0+).
- [ ] Requests 012 (product image sizes) and 013 (share URL scheme): raise them in drop-backend (`F04b`).

- [ ] **Product decision (0.12.0):** `mine.won` is also true on a FORFEITED drop, and drop-backend's changelog says to
  check `status` before showing "You won". F08a's D1 shows "You won" with a link to the prize's status for FORFEITED
  (`resultView` `next: "status"`). Decide the forfeited copy (request 016's 0.12.0 note).

## 4. Open follow-ups by the task that should take them

**V2 plan (25 Nov 2026, [docs/v2/plan.md](../v2/plan.md) §1):** rows filed under a task that V2 replaces go to its
V2 task, whose plan gate takes or leaves them:

| Rows filed under | Now go to |
|---|---|
| F14 | F27 + F28 |
| F10 / F10c / F10d | F34 |
| F08 / F08b | F35 |
| F04f | its spec note: A11 → F20d (done, merged `fe412b1`), A5 → F22b (done for `packages/api`, merged `cf4d5ca`; `readRoom`'s remainder → F04g, "From F22b"), A13 → F24, A4 → F27, SEC1/SEC2 → F33 |
| F04f's M4 | F04g |
| F06i | parked with safer play (P5) |
| F11 | after F36 |
| F12 | F36's non-device part, then F12 |
| "Live room polish" | F28 |
| From F07a | F29 |
| From F08a | F29 |
| From F10a / F10b | F30 / F34 |
| From F06c / F07b | phase 2 (top-ups), except copy |

- [ ] F36: after F31 the V1 `shareQuery` (`packages/api/src/queries`) has no caller. Remove it, and keep the
  deprecated `GET /drops/{id}/share` mock while the contract lists it.
- [ ] F28 or F29: if F23 kept `get("id")` in the V1 waiting room or live room (F21 hadn't merged), move them onto
  `useDropId()`.

### From the PM's gap hunt (3 Dec 2026: release readiness, QA, the acceptance list)
Verdict: **NO-GO for real users** (staging fine for internal testing). Acceptance list: 66 of 82 met, 2 partly, 0
missing, 14 obsolete; analytics (§10) not built (the owner's no-telemetry stance). Tasks: F12h (the re-review, the
blocker), F66 (QA fixes), F67 (flaky tests), F61 (Terms and Privacy; drafts in `docs/legal/`).
- [ ] The owner: native Amharic review of the 38 money lines marked `TODO(am-review)` in `docs/v2/money-copy.md`
  (a blocker before real users).
- [ ] The owner and ops: error monitoring (none today; one that scrubs personal data) and who is paged.
- [ ] The owner with drop-backend: real SMS for production (AfroMessage token, budgets, the sender name). Phase 1 can't
  sign anyone in without it.
- [ ] Ops and Ethio Telecom: telebirr framing (Q7). `frame-ancestors 'none'` blocks a framed page; set
  `DROP_FRAME_ANCESTORS` and the four production origins.
- [ ] Ops: a rollback runbook (Vercel's instant rollback, and which mini-app version works with which API version).
- [ ] The owner: the refund rule. The old PRD (§6) promises refunds after a system fault; the approved copy and the
  backend refund only a cancelled drop (B25d). Pick one before the Terms are final.
- [ ] The owner (copy): the join sheet says "From your balance" and "Paid from your DROP balance" without "demo", while
  Wallet and Me say it.
- [ ] The owner and drop-backend: product specs in Amharic (Detail shows English spec labels in Amharic; they come from
  the API's product data).
- [ ] The owner: should Winners search find nicknames? (Today it finds a prize or a code only, as its placeholder says.)
- [ ] drop-backend and ops: the production share host (`/d/<code>` → `/v1/share/` isn't routed by the production API).
- [ ] Ops: drop the placeholder `https://cdn.drop.example` from `DROP_IMAGE_ORIGINS`.
- [ ] "Call me with the code" is built, but drop-backend offers no voice codes in phase 1 (`otp.voice=false`).

### From F66a (QA fixes, merged c804f87e, 3 Dec 2026)
- [ ] L1: dim the waiting room on a quiet socket, as Detail does (to F66b if small).
- [ ] D3: the plain "Cancelled" chip is still green: should it be neutral? (the owner, copy and design).
- [ ] The flaky `connection-screens.spec.ts:494` (reads the socket count once with no poll) → F66b item 8.

### From F98 (desktop loading states, 8 Dec 2026, `docs/tasks/F98/report.md`)
MINORs left only (the MAJORs D1 and Q1 fixed in `8e9f7119`, D2 by a clean rebuild; D8 rejected: the neutral bar is
neutral by design, plan D5). Sizes are the lead's estimates, each row alone.
- [ ] Q4 (quality) **S (~30 min)**: no test that a failed `/me` draws no greeting skeleton (F97 Q2, fixed by F98) and
  none for `NextUp`'s `placeholder` (`WideCardSkeleton` while its reads are out); `desktop-signed-in.test.tsx` needs a
  `/me` 500 case and a held `/me/drops` case. → the next task on Home's Next up, with F97's Q1/L3, L1, L2, L4, M2, D2.
- [ ] D4 (design-match) **S (~30 min)**: the signed-in Home's data moment holds no place for the kits section ("Start a
  business"), so ~600 px lands above "They tapped last" when the lists answer (at the fold at 900 px high): a kits
  skeleton at the kit cards' height. → the next task on Home's kit cards and vote, with F97's D4, D5, M3.
- [ ] D5 (design-match) **S (~30 min)**: the drop page's panel skeleton is shorter than the panel (no covers line,
  bid-price link, Remind/Share row or refund note), so the panel's bottom edge grows when the drop arrives
  (`features/drop/desktop/detail-skeleton.tsx` and its CSS module). → the next task on `features/drop/**`, with F95's
  D4, D6, Q2, Q3, M3.
- [ ] D6's fix **S (~15 min)**, after the owner's answer (§2): the drop page's slow note says "Drops will appear in a
  moment" (`SlowNote` in `shell/desktop/skeleton-parts.tsx`). → with D5.
- [ ] D7 (design-match) **S (~20 min)**: All drops at 1024 px in Amharic: the filter and trust skeleton cards are a few
  px shorter than the Amharic content (`:lang(am)` heights in `features/drops/desktop/`'s skeleton CSS module). → the
  next task on the Drops cards, with F94's D1 and D3.
- [ ] Q5 (quality) **S (~30 min)**: the shell imports `features/home/use-slow`; move `useSlow` to `src/lib/` (8
  importers, 4 outside F98's diff) and measure every route after (the route-gate lessons: a moved import can regroup
  chunks). → the next task on the shell's desktop chrome, with F97 Q3, F94 L4, F95 D9.
- [ ] Speed (F98's "Not done") **S (~45 min)**: the drop page's desktop chunk starts only after the by-code read answers;
  start it alongside the read. A timing change. → with F93 P3 and F95 Q3 when the owner opens speed work (his 30 Nov
  note: functionality and integration first).
- [ ] Error and offline states at desktop width (F98's "Not done"; no board): F98 drew the loading moments only, and
  nobody has checked the G-states at 1024 px and wider. → the owner's next desktop board, or the PM's design call
  (each state in its page's desktop shell, as F98's skeletons mirror the boards).
- Notes, no row: the signed-in Home has no settling screen of its own (the guest shape until the session settles, plan
  D6); the no-JS e2e takes screenshots without axe (axe hangs with JS off; the same markup passes `checkScreen()` with
  JS on); each moment remounts the skeleton, so the pulse and the slow-note timer restart (accepted); in the exported
  HTML two `<main>`s sit in the DOM until the width is known, one `display:none`.
- Gaps: the final verify went green on its third run. Runs 1 and 2 failed only in unit tests outside F98 under a load
  average of ~27 (lane B's F99 and a drop-backend task alongside), each file green alone; `wait-room.spec` ›
  wait-went-offline-am flaked once (green on retry). No real-backend smoke (no new call); the full smoke on main
  before the push covers it.
- F98's review fixes (`8e9f7119`, with the MAJORs D1 and Q1) weren't re-reviewed by the panel (one pass; design-match
  re-checked the screens): §1's F98 row.

### From F97 (the signed-in Home on desktop, 8 Dec 2026, `docs/tasks/F97/report.md`)
MINORs left only (the one MAJOR, D1, fixed in `43e2564c`). Sizes are the lead's estimates, each row alone.
- [x] Q2 (quality): the greeting's 120 px hold stayed forever after a failed `/me`. **F98** (plan D11: the greeting
  skeleton goes when `/me` failed; its missing unit test is F98's Q4 row below).
- [x] Q4 (quality): the signed-in fallback repeated the phone signed-in `<main>` inline. **F98** (plan D11:
  `phoneSignedIn` extracted in `features/home/home-screen.tsx`).
- [ ] Q3 (quality) **S (~10 min)**: `"guests"` in `shell/desktop-pages.ts` is now unused (Home is `"everyone"`); drop the
  branch. F98 left it (plan D11). → the next task on the shell's desktop chrome, with F94 L4, F95 D9 and F98 Q5; mind
  lane B's F99, which appends to `DESKTOP_PAGES`.
- [ ] → the next task on Home's Next up (`features/home/next-up/next-up-card.tsx`, `features/home/desktop/next-up-wide.tsx`):
  - Q1 / L3 (quality, live-clock) **S (~45 min)**: `JoinLiveCard`'s end/skip and pause rules, the claim and waiting
    hrefs and the keyed switch are copied from the phone card; export `useJoinLiveStep`, `claimHref`, `waitingHref`.
  - L1 (live-clock, pre-existing) **S (~20 min)**: Next up's start countdowns use `useServerOffset`, the cards
    `useHomeOffset`; one offset for Home.
  - L2 (live-clock) **S (~30 min)**: exact-value, stale and unmount tests for the wide card's clock leaves (the colour
    is tested; the e2e reads live digits only).
  - L4 (live-clock, phone card too) **S (~20 min)**: dim the phase line when the clock is stale.
  - M2 (money, pre-existing, phone too) **S (~20 min)**: one render shows the old fee when `you` says no bid left while
    the pick is still outbid (a link; nothing charged).
  - D2 (design-match) **S (~20 min)**: Amharic "Bid back · ETB N" takes two lines at 1024 (the 240 px side column, tried
    in `43e2564c`); 260 px, or a smaller label at 1024. The price stays on the button either way.
- [ ] → the next task on Home's kit cards and vote (`features/home/kit-card.tsx`, the vote section), guest page too:
  - D4 (design-match) **S (~20 min)**: at 1024 the kit cards' heights differ once their cells wrap.
  - D5 (design-match) **S (~15 min)**: with no kits the vote card has no section head.
  - M3 (money, pre-existing, phone too) **S (~20 min)**: kit cards don't wait for `joinedPending` (the server refuses a
    second join).
  - S3's screenshot **S (~10 min)**: the voted vote card's desktop screen (a unit test covers it today).
- [ ] Get started on a first desktop visit (plan D10): the board has no Get started and no Your drops (the top bar's My
  drops and Next up carry them). → the owner's next desktop board, or the PM's design call if the owner wants it sooner.
- F94 D1 (above) shows on Home's Starting soon too: the live card's bar wraps at 1024 in Amharic.
- Gaps: the wide card's live digits are checked for format and colour, not exact values after silence (L2). No
  real-backend smoke (no new API call); the full smoke on main before the push covers Home.
- F97's review fixes (`43e2564c`, with the MAJOR D1) weren't re-reviewed (one pass): §1's F97 row.

### From F95 (the drop page on desktop and the join pop-up, 8 Dec 2026, `docs/tasks/F95/report.md`)
MINORs left only (the BLOCKER L1 and the MAJORs L2, S1, S2, D1, D2 fixed in `4c063c8c`). Sizes are the lead's
estimates, each row alone.
- [ ] D4 (design-match) **S (~30 min)**: a live drop's date line reads "Live now · started {time}" on the board (both
  languages are there): a new `dropMore` key and a time-only format on the server's clock (`features/drop/desktop/`).
  → the next task on `features/drop/**`.
- [ ] D6 (design-match) **S (~30 min)**: last taps' initials are all one colour; the board colours them by handle (the
  kit Avatar picking from the tokens' avatar palette by the handle). The kit is on every route: measure the size.
  → the next task on `features/drop/**` or the kit Avatar.
- [ ] D9 (design-match) **S (~30 min)**: ~137 px between a desktop page's last block and the footer (board ~72), on
  F93–F95's pages: one bottom spacing (`shell/desktop/**` or the pages' desktop bodies). Check F94's D6 rule (above)
  on Drops' loading and G-states there. F98 left it (plan "Out of scope"). → the next task on the shell's desktop
  chrome, with F94's L4, F97's Q3 and F98's Q5.
- [ ] Q2 (quality) **S (~45 min)**: How to win's fees, Coming up next's list and the player count are derived in both
  bodies (the phone's `detail-more.tsx`, the desktop's `desktop/content.tsx` and `desktop-detail.tsx`): shared pure
  helpers with their tests. → the next task on `features/drop/**`, with Q3.
- [ ] Q3 (quality) **S (~20 min)**: the desktop chunk imports the icons, `FAIR` and the Telegram glyph from the phone's
  `detail-more.tsx`; move them to `detail-icons.tsx` / `content.ts` (the route-gate lessons: measure `/drop`). → with Q2.
- [ ] M3 (money) **S (~20 min)**: no test of the joined-live cover line before the room's `you` arrives (it reads
  `live.you`, null: no line) or after a later `you` (`features/drop/desktop/panel.tsx`). → the next task on
  `features/drop/**`, or §1's money re-review.
- [ ] The owner, native Amharic review (with the gap hunt's 38 lines and F90's): three screen-reader labels not on the
  board, `dropMore.prevPhoto` "ቀዳሚ ፎቶ", `nextPhoto` "ቀጣይ ፎቶ", `viewPhoto` "ፎቶ {n} በሙሉ ገጽ ይመልከቱ" (F95 S6).
  `agoS`/`agoM` reuse the live room's lines.
- Notes, no row: a guest's start boxes sit at 00 until the page reads the drop again (no socket), as on the phone page
  (F90's L3 row, the PM's call); the code chip fails silently without a clipboard, as the phone's (F90's Q4 row: a
  "couldn't copy" line is copy for the owner); mock photos are placeholders (real ones only on the hosted build).
- Left by F95's plan, unchanged: F90 Q4, D5/L2, D6, Q2, Q7; F90b D1, Q2; F93 Q5; F94 D1, D3, D7, L4.
- Gap: the report records no real-backend smoke (no new API call); the full smoke on main before the push covers the
  desktop join.
- F95's review fixes (`4c063c8c`, with the BLOCKER L1) weren't re-reviewed (one pass): §1's F95 row.

### From F94 (All drops on desktop, 8 Dec 2026, `docs/tasks/F94/report.md`)
MINORs only (both MAJORs, M1 and Q1, fixed). Sizes are the lead's estimates, each row alone.
- [ ] D1 (design-match) **S (~30 min)**: at 1024 px in Amharic the live card's clock bar wraps to two lines over the
  picture (the card is 296 px wide); nothing is cut off. A container query on the card's stage (`features/drops/big-card.tsx`,
  F92's card). → the next task on the Drops cards, with F92's D6 and D7 below.
- [ ] D3 (design-match) **S (~20 min)**: the end card's sizes on desktop: the board's 44 px circle and 15/14 px lines
  (today the phone's 40 px and 14/13; `features/drops/end-card.tsx`'s `desktop`). → with D1.
- [x] D7 (design-match): the desktop loading skeletons were shorter than the cards, and the sidebar had no skeleton.
  **F98** (plan D11: All drops' sidebar and cards at their board sizes; the Amharic heights left are F98's D7).
- [ ] L3 (live-clock) **S (~45 min)**: Your drops' lines aren't driven by events (outbid after a newer bid, started,
  closed); they follow the list reads and the room's `you` (`features/drops/desktop/your-drops.tsx`,
  `your-drop-line.ts`). Mind "From F75 and F75b": no read per live event. → the next task on `features/drops/**`.
- [ ] L4 (live-clock) **S (~30 min)**: the desktop bar's Drops dot misses a `started` heard by a Tonight card (F88's
  BottomNav rule; `shell/desktop/top-bar.tsx`). F98 left it (plan "Out of scope"). → the next task on the shell's
  desktop chrome, with F95's D9, F97's Q3 and F98's Q5.
- Notes, no row: quality flags `bidding · you're in` and Just ended's `· N players` as joined in code, not one ICU message
  (F92's meta joins the same way; Amharic word order holds on the screens); money asks whether "Every drop: …" beside a
  filtered list reads as intended (F92's rule, the owner's 7 Dec answer stands); a running row reads no overdue ("result
  coming", plan D11).
- Rejected: M3 (`useAccountChrome` has no test of its own: `app-shell.test.tsx` covers it through the phone header,
  `cheapest-fee.test` the rule).
- Gap: the real-backend smoke wasn't run (no new call); the full smoke on main before the push covers it.
- F94's review fixes (`e24ca1c5`) and the S3 e2e locator fix (`F94: verified`) weren't re-reviewed (one pass), each
  behaviour fix proven red then green: §1's F94 row.

### From F93 (Home on desktop, guest, 8 Dec 2026, `docs/tasks/F93/report.md`)
MINORs only (the one MAJOR, S1, fixed). Sizes are each row alone. → the next task on Home's desktop or Home's cards
(F95 doesn't own `features/home/**`) unless a row names another.
- [ ] Q5 (quality) **S (~20 min)**: a `data-fill` hook on the kit Button (`packages/ui`) for `desktop.module.css`'s hover
  rules, instead of selecting Tailwind fill classes (`.page a.bg-mint-soft`); F93's AC6 e2e fails today if a fill rule
  stops matching. The kit Button is on every route (the route-gate lessons): check the size. (Q2 done by F94.)
- [ ] D6 (design-match, the phone sheet's own content) **S (~15 min)**: in am the sign-in footer leaves its "·" dangling
  at a wrap; keep the separator with the second link (the family of F92's D2 and F12i's D1). → the next task on the
  sign-in sheet (`features/auth/**`).
- [ ] P3 (perf-budget) **S (~45 min)**: the desktop hero's layout branch (the desktop `Parts` and its constants) sits in
  `home/hero/slides.tsx` and ships to phones; move it into the lazy desktop chunk (mind the route-gate lessons).
- The owner's copy, D5 (the "One tap · telebirr or Telegram" tile): §2.
- Rejected: L3 (the phone's `StartCounter`, tested there with the offset), P4 (the stage takes the catalogue's `image`
  capped at its natural size, the owner's photo sizes, 8 Dec). Accepted: P1 (`/` +3.1 kB, the owner's 7 Dec size call).
- Gap: the telebirr WebView never reaches 1024 px, so the desktop page has no device proof (browsers only).
- F93's review fixes (`0eb727a7`) and the photo cap (`0079b48a`) weren't re-reviewed (one pass), each proven red then
  green: §1's F93 row.

### From F92 (the Drops tab, Version B, 8 Dec 2026, `docs/tasks/F92/report.md`)
- [ ] D6 (design-match): the photo placeholder's label shows under a card's bar or chip (only a drop with no image): hide
  or move it when something overlays the photo. → the next task on the Drops cards (`big-card.tsx`, `week-tile.tsx`).
- [ ] D7 (design-match): a `drops-tonight` screenshot state in `e2e/drops.spec.ts` that shows a Tonight card's lower half.
  → with D6.
- [ ] L6 (live-clock, pre-existing on main before F92; **the PM's call**): a joined drop's `closed` reads `GET /me/drops`
  at once on the Drops tab (`apps/miniapp/src/lib/live.tsx` `markClosed` → `refetch(dropId, "closed")`), so every joined
  player of that drop reads at the same moment (see "From F75 and F75b", API calls at 10,000 players). Either mark it
  stale and read on the next visit, or keep the read where the result needs it. → the next task on `lib/live.tsx`.
- Rejected: L5 (sections up to 60 s late at Addis midnight; the reviewer calls it acceptable).
- F92's review fixes (`18f5af84`) weren't re-reviewed (one pass), the behaviour fixes each proven red then green: §1's
  F92 row.

### From F91 (the two red e2e tests, 7 Dec 2026, `docs/tasks/F91/report.md`)
- [ ] Q1 (quality): one shared `addKits` (a new `e2e/home-kits.ts`) for `e2e/home.spec.ts` and `e2e/home-hero.spec.ts`,
  so the next kit rule is one edit (`e2e/detail-mix.spec.ts`'s page-level kits could share its base). → the next task
  that touches Home's kits (with F85's `kit-parts.tsx` dead-code row), else a tooling chore. Half done: F93 added
  `e2e/home-kits.ts` (only `e2e/desktop-home.spec.ts` uses it); `home.spec.ts` and `home-hero.spec.ts` keep their own `addKits`.
- Watch: if `live-joined-toast` flakes again in a final verify, the flake-triager. F91 proved the old flake was the test
  (every `?sheet=join` came before the tap, under 8× CPU throttling) and checks only from the room on; its 30× run was at
  load ~6.6, not ~16. A bounce after the toast's last assertion stays the unit test's (`room.test.tsx:480`).
- F91's review fixes (`fb668703`: docs and a comment) weren't re-reviewed: §1's F91 row.

### From F90b (the rich prize content on 0.13.45, 7 Dec 2026, `docs/tasks/F90b/report.md`)
- [ ] Q2 (quality): one launch-mode `Display` and its until-config value in `apps/miniapp/src/config/`, used by Home and
  Detail (`features/drop/content.ts` copies `features/home/launch-mode.ts`). Touches Home's first load (chunk
  regrouping, the route-gate lessons) → the next task on Home's launch mode.
- [ ] D1 (design-match, kept): Start your business draws `ring-soft` (1.5 px `#a7ead8`) where the board has 1 px
  `#BDEFE0`; the key-fact tiles use `rounded-lg` (20 px) for the board's 18 px. A new `packages/ui` token reaches every
  route → the next task that adds a `packages/ui` token.
- F90b's 9 MINOR review fixes (`78f3dfb3`) weren't re-reviewed (one pass), each proven red then green: §1's F90b row.
- F90b's plan left F90's rows below (Q4, D5/L2, Q5/Q7, Q8, Q2, L3, D6, D7) and the owner's copy asks (§2) unchanged.

### From F90 (the MIX drop and kit pages, 7 Dec 2026, `docs/tasks/F90/report.md`)
- [ ] **Before real users:** swap the placeholder support link `https://t.me/drop_support_placeholder` (the owner's "use dummy support telegram link for now") for DROP's real Telegram support link. Change it in the mock `/config` (`packages/api/src/mocks/areas/config/fixtures.ts`) and in drop-backend's `SUPPORT_CHAT_URL` on Render.
- [ ] → the next task on `features/drop/**` (F90b's plan left them, 7 Dec 2026, and F95's, 8 Dec; that task's plan gate
  takes or leaves them, with F95's Q2, Q3, M3, D4 and D6 above):
  - Q4: one copy helper for the page: the code chip's copy fails silently (no clipboard API, or a refusal) where the
    share row's says so.
  - D5, L2: Coming up next's date line as the board writes it (relative day and time, on one line), on the server's
    clock like the when card's. If the app has no relative-day words for it yet, that's a copy ask first.
  - Q7: `preloadDetailChunks()` in `src/test` (the chunk preload is copied into four test files). Q5: a lower block
    asserted before each older absence check in the lazy part (the new tests already do).
- [ ] The owner, native Amharic review (with the gap hunt's 38 lines): `dropDetail.codeCopied` am "ኮዱ ተቀድቷል" (derived
  from `detail.copied`, not on the board); the players word, the board's "ተጫዋቾች" or today's "ተሳታፊ" (D7).
- [ ] D6 → the MIX live board's task (the owner's later board; no spec yet): today's live, paused and ended when card
  gains the "Live clock" label, and a flat ClockPanel instead of a card in the card.
- [ ] L3, the PM's call (technical, on main before F90): before the first pong and for guests, the countdowns use the
  phone's clock (CountdownBoxes' doc records it) or a placeholder. Then the task that next touches CountdownBoxes.
- [ ] Q2 (performance; waits behind the owner's integration-first word of 30 Nov): the stage and the when card on
  `useNowSelect`, so only the clocks re-render on the 250 ms tick (StartBoxes' memo never skips).
- [ ] Flaky in F90's final verifies (load average 16): `packages/live`'s client-lifetime 1013 backoff test, a 5 s
  timeout (3/3 alone). The flake-triager if it repeats (with F81's watch on the same test).
- F90's smoke steps (detail, join) still haven't run: F90b ran only its own two steps (`--grep F90b`, green on DR-2BB19
  and DR-CJQVX). The full smoke runs on main before any push (F91 fixed its Home step).
- F90's review fixes (four MAJORs: S1, Q1, D1, D2, and the MINORs) weren't re-reviewed: §1's F90 row.

### From F89 (the One tap tile, merged ceb28384, 7 Dec 2026)
- [ ] D1 (optional): an en-only 17 px line for the card's tile titles, as the board (F87's measure).
- F89's fixes Q1 and Q2 (MINOR test cleanups) weren't re-reviewed (one pass), each proven red then green.
- The owner (7 Dec): "F89 should not take this much time and effort. we should not run any testing for it". From now on
  a change this small skips the task flow (memory: tiny UI tasks stay light). F89's verify had already passed.

### From F88 (the flat bottom nav, merged 437d876c, 7 Dec 2026)
- [ ] Q5 (lane B's Home): the hero's `LiveDot` onto `motion-safe:animate-live-blink`, dropping loop.ts's `blink` loop
  (its reason, "keyframes would load on every route", no longer holds), unless the dots need `useLoop`'s pauses. Likely
  saves bytes on `/`.
- [ ] The stale-dot edge (quality's note for live-clock): a card can hide as ended from its own drop read while its list
  row still says LIVE, so the Drops dot stays until the list's next read. Count a row only when the drop's cached read
  doesn't say it ended, if the bytes allow.
- [ ] Winners has no `<main>` landmark (found while measuring its end; outside F88).
- The current tab's label is 700, not the board's 800: spec-verifier S1 (design-spec §2 item 3), the owner's "Keep 700"
  (7 Dec). Not a gap.
- F88's review fixes (Q1–Q4 in f580e17b, S1) weren't re-reviewed (one pass), each proven red then green.

### From F87 (the sign-up card, merged 14945d5e, 6 Dec 2026)
- [x] **The owner:** V3 headlines at weight 800 (the V3 boards, F85's hero, this card) vs design-spec §2 item 3's "800 only
  for clock digits and prize amounts" (F87 plan D11). **Decided (the owner, 7 Dec 2026): "Keep 800".** V3 headlines stay
  at 800 as the boards draw them; design-spec §2 item 3 now says so. Nothing to change in code.
- [ ] The live pill's blink as the board's `v3s-blink` (F87 plan D9), if the owner wants it.
- [ ] One shared DROP mark in the kit: the drop path is drawn inline in five places (AppHeader, auth DropLogo,
  share-card, share-preview, the final card).
- [ ] Optional: a token for the board's final-card style (radius 28, `0 6px 20px rgba(27,26,58,.08)`) if more cards use it.
- [ ] Flaky in F87's final verify, outside F87: `e2e/api-calls-live.spec.ts:216` "(4) a result visited twice" over budget
  once (green on retry). A call-budget test: the flake-triager if it repeats.
- F87's four review fixes weren't re-reviewed (one pass), each proven red then green.

### From F86 (the hero's dots, merged b3045a61, 6 Dec 2026)
- [ ] Q4: an e2e that checks the hero's placeholder height against the hero at 360 px (en), so "moves at most once"
  doesn't rest on two hand-synced files.
- [ ] In the telebirr WebView, look for a tap-highlight flash on a tap on the hero; add
  `-webkit-tap-highlight-color: transparent` on the region if it shows.
- F86's review fixes Q1–Q3 (`f5a0d8d5`) weren't re-reviewed (one pass), each proven red then green.

### From F81 (the vote, merged 73356942, 6 Dec 2026)
- [x] **Done 6 Dec (the owner: "Drop 'update live'", "'drops next'"):** `voted` is now "You voted for {label}" and
  `voteSub` "Most votes drops next. One vote each." (am from the file's own text, ቀጥሎ for በሚቀጥለው ወር). Was: `voted` "You voted for {label} · results update live" had no socket behind it
  (the results move with Home's 30 s read); `voteSub` "Most votes drops next month." while a poll may run 90 days.
  Both shipped as the handoff wrote them.
- [ ] `day-word.test.tsx` and `end-day.test.tsx` set `process.env.TZ` inside the file, which doesn't reach Intl on a Mac
  set to Addis time: set `TZ` when vitest starts (a runner setting) so the zone cases prove something.
- [ ] C2: the mock's `pollId` UUID check before the consent. D5: screens of the busy row and the inline error. Q7: a
  test of the hand-over guard (an answer after a hand-over writes nothing, opens no sheet).
- [ ] Watch `@drop/live` `client-lifetime` "1013 (and 1012)" (5 s timeout) and `client-log` "a ticket we stopped
  waiting for" under load (load ~16–21 in F81's gate; green alone 3×). The flake-triager if they repeat.
- F81's review fixes (`4ec0a21c`), the smoke fix (`c6f73583`) and the live-build stub (`f97df07a`) weren't re-reviewed
  (one pass), each proven red then green.

### From F85 (the poster hero, merged e7c2be19, 6 Dec 2026)
- [ ] Watch `me-refetch.test.tsx` (F57's bell return read): it failed once in F85's full verify (2 `/me` reads for 1),
  3/3 alone. If it fails again, the flake-triager.
- F85's review fixes (`87b164b4`) and the owner's "on this drop" line (`11413565`) weren't re-reviewed (one pass), each
  proven red then green. Re-review: money on the winner slide's max line (only on `/config`'s terms).

### From F75 and F75b (API calls at 10,000 players, 5 Dec 2026)
- [ ] F75's own follow-ups (its `report.md`): L3, Q3, M3 (phase 2), the phase-2 wallet read in the room, the live log
  noting page changes.
- [ ] Slow unit tests under load: `topup-sheet.test.tsx` "one key per tap…" hit vitest's 5 s timeout at load ~7.5 (5,115 ms; 3/3 alone), like `handle-sheet.test.tsx` and the 4 Dec timeouts. Speed them (fake timers) or give them their own timeout; one small task.
- [ ] Watch: `connection-room.spec` lost all its reconnect scenarios once in F75's full run (the fake live server stopped
  taking reconnects under load); 38/38 alone. If it repeats, triage the fake server under load.
- [ ] Not re-reviewed: F75b's and F75's review fixes, F75's list-row patch and its move into the lazy chunk (for the next
  combined re-review).
- [ ] **The next staging live-log run** (drop-backend B30a, merged 9fa69b2): a quiet machine (no test runs on it) and,
  if possible, a tester on a second network. A phone can't read the console, so phones need a way to hand the log over
  first (an idea, not planned). Keep the 3 s stale window (TDD §9) as it is: no evidence yet that it's too tight (the
  PM, 5 Dec 2026); F76's stale-state log will measure it.
- [ ] The three "read here" copies become `use-read-here.ts`'s one (`wait-screen.tsx:146` is F75's/lane A's, `joined-screen.tsx:127` lane B's): one small task after both merge (review §2e).
- [ ] `writeJoinAnswer` (join) switches to F75's `writeUserNumbers` (`lib/user-numbers.ts`) once F75 has merged (lane B, small).
- [x] My drops stays two keys with one read (F75b plan D6): accepted by the PM, 5 Dec 2026; the budget proves one read.

### From F12i (the fifth combined re-review, merged 9b385b38, 4 Dec 2026)
The 18 MINORs from F12i's findings tables (file:line in `docs/tasks/F12i/report.md`), grouped for one follow-up task:
- [ ] Session: SEC-M1, SEC-M2/Q6, SEC-M3, Q5.
- [ ] Release check: SEC-M4.
- [ ] Money tests and the wallet comment: N1, N2, N3 (`wallet.ts`: "errs low (only credits)" and "by SMS" are wrong), N4/Q2.
- [ ] The live client: L1, L2, L3/Q1, contract N1 and N2, Q8, Q9.
- [ ] Tests: Q7; Q4's two remaining literal storage keys.
- [x] Contract N3 (= F71's L6), answered by drop-backend's PM (4 Dec 2026): **no request needed.** On one socket a re-sub's snapshot can't be overtaken by a broadcast it predates: the gateway buffers the drop's messages from `sub` until the snapshot is sent (`app/modules/live/hub.py` `_sync`, TDD §3.3; tests `test_buffered_messages_the_snapshot_covers_are_dropped`, `test_snapshot_cache_is_never_older_than_the_socket`). Seq can't protect it (a pause carries the last bid's seq), the ordering does. Limits: per socket only (ignore anything still arriving on a replaced socket), and around an engine handover delivery is at-least-once (the rule: on a disagreement, `sub` again; the snapshot wins). drop-backend states it in words in 0.13.40 (B21j): sync with it.
- [ ] With the live-client follow-ups above: confirm (a test, if missing) that nothing from a replaced socket is applied after the replacement.

### From F12h (the fourth combined re-review, merged 8fabd04a, 4 Dec 2026)
The 15 MINORs from F12h's findings table (file:line there). All → [F72](F72/spec.md) except m1 (→ the late-timer guard, after F62's staging log; F62 didn't take it) and C3/C4.
- [ ] SEC-N1: a sign-in replacing a kept login revokes its family but doesn't post on the channel: that login's other tabs
  show the previous user until their next refresh or 401. Post `{type:"logout", login}` for the replaced login.
- [ ] SEC-N2: a tab still waiting for the lock in `launchRefresh` ignores a logout (fails closed at the next refresh): remember
  logged-out logins for the page's life.
- [ ] C2: after a lost refresh answer, a 503 on the retry is waited out and resent up to twice, possibly past the server's 30 s
  window (harmless: sign in again); bound the waits or reword SEC4's test title.
- [ ] m1 (F62 merged without it: it goes with the late-timer guard below, once F62's staging log shows whether it's needed): `tightenTimers` can push a due stale timer out by ~3 s on a return (ties in with F62's frozen-WebView guard).
- [ ] m2: the tap latch's `doubleTapLeft()` uses the wall clock uncapped: cap it (`Math.min(DOUBLE_TAP_MS, …)`) or use
  `performance.now()`.
- [ ] MN1: `queries/wallet.ts`'s comment still says a credit shows "within the bell's 60 s"; since F64 no interval (a return,
  the user's action, or a mount past 5 min). Reword; a shorter bound is the owner's call.
- [ ] MN2: one exact-string assertion that a held join sheet with enough balance still reads "ETB 85 → ETB 75" after the 201.
- [ ] C1: e2e (j) (F64) answers the registered mock user's `sub` with a lobby the server never sends: snapshot + you, as (e).
- [ ] Q1: the sign-in tests' `longTimers()` skips every query-core timer, not only the cache collection.
- [ ] Q2: `drop-detail.tsx`'s `if (closing) return;` isn't guarded alone.
- [ ] Q3: the smoke and `auth-stay.spec.ts` hard-code `"drop.session"` / `"drop.refresh"`: import the constants.
- [ ] Q4: `smoke-order.test.ts` matches `/^test\("/` only: allow backticks and indentation.
- [ ] Q5: F57's BLOCKER test waits a hard-coded 800 ms: derive it from `YOU_WAIT_MS`.
- [ ] (security, from F56) SEC4: the release check's loopback pattern misses 127/8, 0.0.0.0, other spellings and a base not
  ending in `/v1` (nginx's predeploy only; `build:vercel` already refuses `http:`).

### From F66b (timers, flakes, the drop's lifetime, merged 27f3d5e0, 4 Dec 2026)
- [ ] → F71: L3: a `GET /drops/{id}` in flight when a lifecycle message comes clears the stale mark with its older answer: re-mark
  once that read settles (the same race as F71's "the event's own fields win").
- [ ] → F71: L5: a resync's snapshot or lobby showing a new status calls no `onLifecycle`: compare before and after.
- [ ] Whether a frozen WebView replaces sockets on return: F62 merged 8e50b591 (the log is in); run it on staging once pushed (`?livelog=1`, then `window.__dropSocketLog.text()`). If it does, a late-timer guard (with F12h m1 above).
- [ ] The 4409 e2e reloads from the browser's error page when Playwright's offline switch reaches the mock's service worker
  (`sw-offline-gap`): a test workaround; an app task only if a WebView ever shows an error page after the `online` reload.
- [ ] The smoke's F44 (the live room on drop-backend) failed once with F70 merged, then passed: its 15 s poll takes a ticket each
  second against ~30 a minute per user. Watch it; a second failure → flake-triager (and a poll that reuses one socket).
- [ ] For the flake-triager: one heavy run at a time; the Docker stack costs ~2 cores idle; AC power for verifies.

### From F70 (small follow-ups, merged 0d272f85, 4 Dec 2026)
- [ ] A `signup-consent-am` screen state, to see the consent-changed line's fit at 360 × 800.
- [ ] (F70b D1) The legal line's two 48 px link targets overlap by ~5–10 px around the "·" (Welcome, log in, sign up):
  widen the gap or trim the padding toward the dot, in the next auth polish.
- [ ] `login-screen.test.tsx`'s four Retry-After countdown tests failed once in `pnpm check` under lane A's final verify
  (fake timers under load; 13/13 alone, three times). Watch it; a second failure → flake-triager.
- [ ] Try again's Retry-After wait shows no countdown: a server wait of a minute keeps it busy a minute (the spec's rule).
- [ ] core-ts's tests fail while collecting when run directly in `packages/core-ts` (two vitest copies); fine through turbo.

### From F61 (Terms and Privacy pages, 3 Dec 2026)
- [ ] The contact blocks (Terms §15, Privacy §13) render as one line: mark line breaks in the final text.
- [ ] The Amharic Terms and Privacy, after the owner approves the English.

### From F63 (stay signed in, merged c6997621, 3 Dec 2026)
- [ ] **D5 → the owner said "Yes, allow it" (3 Dec 2026) to drop-backend's 30 s refresh grace** (the previous token
  accepted within 30 s of its rotation while its successor is unused; a fresh pair). When drop-backend ships it: our
  client retries once with the same old token within 30 s on a lost answer, signs out on 401, keeps the last answer.
  Before that: a launch whose refresh answer is lost (a network drop) signs the user out and
  removes the kept token, because the server may already have rotated it and a reuse would be refused. On 3G that costs
  a new SMS code. Ask drop-backend whether a short grace for the previous refresh token (a common rotation pattern) is
  acceptable, so a lost answer can be retried.
- Plan notes for the owner: the refresh token in `localStorage` is the owner's trade-off ("Stay signed in"); a random
  login marker is the only other thing kept.

### From F59 (sync 0.13.34, merged 4325b31, 3 Dec 2026)
- [x] (done 3 Dec, 14:32 EAT: main 3358e10, 40 passed, none skipped, on battery with `caffeinate -i`) **One full `pnpm smoke` on main with `SMOKE_ADMIN_TOKENS`, on AC power, under `smoke.lock`.** F59's smoke wasn't
  re-run on its final build: run 5 timed out when the Mac slept on battery. Do it before the next push.
- [ ] Small fix (money copy): My drops' "Cancelled · refunded" chip shows even when ETB 0 came back (F59 M3). Say
  "refunded" only with a refund above 0.
- [ ] Old funding-gate POSTPONED drops (staging only: B25a means production never makes them) now read "Cancelled ·
  refunded" in My drops (was "Ended"), and Detail still says "postponed". No copy work unless the owner wants it:
  they're test data.
- [ ] The owner: PRD §9 still describes the funding gate (B25a removed it, O6). The PRD needs the owner's OK to edit.
- [ ] Comments: `packages/api/src/queries/join.ts:12` and `e2e/result.ts:156` still mention the gate.

### From the staging walk-through (the owner and the PM, 2 Dec 2026)
- [x] (fixed 816d15c, 3 Dec) Small fix (the owner: after the live test): Detail's players line says "1 players"; `dropDetail.players` (en) has no
  plural (`dropCard.players` has); Detail passes a formatted string (`detail-stage.tsx:128`), so ICU can't choose.
- [x] (fixed 816d15c, 3 Dec: `Photo` in packages/ui) Small fix (the owner: after the live test): no screen has a broken-image fallback; a photo the CSP blocks or a
  dead link shows the browser's broken icon (seen in My drops → Finished, a `samsungplaza.com.np` photo). Show the
  product placeholder on `onError`.
- [x] → [F58](F58/spec.md) (the owner, 3 Dec: "Yes, close the sheet"): with the join sheet open, phone Back leaves Detail (the sheet uses `router.replace`, F40) instead of
  closing the sheet.
- [x] → [F58](F58/spec.md) scope 6 (the owner, 3 Dec: "Yes, the drop page"): Back from the waiting room returns to "You're in!" (history back after joining).
- [ ] Ops: each product photo's host must be in `DROP_IMAGE_ORIGINS` (`cms.smcyberzone.com` added;
  `www.samsungplaza.com.np` approved by the owner on 3 Dec: "Allow that host"; live on Vercel since the owner's 3 Dec
  redeploy, DR-FK9NK's photo loads). Until B23f's media host, every new shop host needs a redeploy. **The two lists change together:**
  drop-backend's `PRODUCT_IMAGE_HOSTS` (render.yaml, 55d7749) and our `DROP_IMAGE_ORIGINS`; tell drop-backend's PM
  on every change.
  - `images.unsplash.com` approved by the owner for staging on 6 Dec ("Allow on staging"): the demo business kits'
    photos. At the owner's staging redeploy (migrations 0025–0027), set Vercel's `DROP_IMAGE_ORIGINS` to
    `https://cms.smcyberzone.com https://www.samsungplaza.com.np https://images.unsplash.com` (which also drops the
    `cdn.drop.example` placeholder) and redeploy Vercel; drop-backend adds the host to `PRODUCT_IMAGE_HOSTS`.
- [ ] The funding gate's POSTPONED (until drop-backend B25a): My drops says "Ended", the result "This drop was cancelled ·
  Refunded" (the refund is right). B25a removes the gate; nothing to do unless it stays.

### F06h, F14 — the 24 Nov 2026 product changes and walk-through
Specs hold their scope. Rows here are the ones they should check at their plan gate:
- [ ] **F06h:** whether the connected demo needs the mock to answer `LIMIT_REACHED_*` (today only a scenario does;
  `F13 M1`).
- [ ] **F06h:** F06g's gaps C5 (the mock's result at the close) and D9 (the mock's TOO_LATE), "a reload stops the
  bots", F06g L6 (tests for the bot-timer flush and the last-100 ms re-arm), the "Demo" pill over the leader row at
  360 px.
- [x] **F14 → F27** (moot in V2, closed by the PM 27 Nov 2026: joins stay open until the end, `join.liveWarn`; ADR-F10/F12): A3's "Joining closes at…" line and the join sheet's closing note need product
  copy (am and en).

### After F07b — the join and top-up flows
- [ ] Extract `useJoinFlow` from `DropDetail` (`F04b Q9`), with F04e's `useTopupButton()` in `features/topup/`
  (`F04e A12`), and move A4b onto B2's `features/topup/use-topup-flow.ts`: the two copies already differ (F07b review
  M2/M3). Its own task, not written yet. (`F01b M4` is in F04f's spec; F04e's A3 in F04g's.)

### From F07b — the top-up sheet (25 Nov 2026)
- [ ] Contract request: `notCreditedReason: BALANCE_CAP` can't tell "paid, waiting for room" from "refunded by
  telebirr, never credited"; then product copy for `topup.paidWaiting` (F07b review C4, M5). F04g's B5 and F34's wallet
  (was F10c) need it.
- [ ] Copy: a top-up refused ON_BREAK / EXCLUDED / 429 reads "couldn't start. Please try again." — G6 from a sheet, or
  words without "try again" (F07b review C3).
- [ ] Product: A4b (and, since F06c, C9a) with a room under the smallest chip but over the shortfall says "can't take
  a top-up" — offer the shortfall, or open B2 (F07b review M3, F06c review M2).
- [ ] Kit: at 1.3× the `Sheet`'s grabber and top radius scroll away with its content (F07b review D6).
- [ ] Perf: lazy-load `TopupSheet` on the first "Top up" tap, in B1 and (since F06c) the live room's C9a (+5.2 kB on
  `/drop/wait`, an estimated +5.8 kB on `/drop/live`; F07b review P1, F06c review P1).

### From F07a — the waiting room (23 Nov 2026)
- [ ] Copywriter: am `wait.title` / `join.toWaiting` ("መጠባበቂያ ክፍል" may read "reserve room") and `one` plural branches
  for a one-bid ladder in `wait.*` (`F07a A1`, `A2`).
- [ ] Product: should B1's readiness card say when the daily or monthly limit, not the balance, is what stops the user
  (`F07a M4`)?
- [ ] Design: the card's shortfall colour, a skeleton holding its space while checking, a start-aligned text button, and
  whether B1 shows a lost socket (`F07a D3`, `D4`, `D6`, `Q6`).
- [ ] Kit: `Switch` takes an error id for `aria-describedby` (`F07a A4`; F04b's join sheet has the same gap).
- [ ] One `isDropId` in `src/lib/` instead of five UUID regex copies (Detail, live room, top-up, waiting room, result;
  `F07a Q8`, `F08a Q2`), and one shared "not available" state (three local copies). *F10b: `src/lib/drop-id.ts`, used
  by the result screen and F4; Detail, live room, top-up and waiting room keep their copies.*
- [ ] A waiting-room test for the anonymous way out, with an outside-telebirr session in the harness (`F07a Q5`).
- [ ] Load only the active locale's messages: both ship on every route (~11 kB gz each; `F07a P4`). **→ F21d's gate**
  (the owner decides there; same item as `F10a P1` and F12's catalogue row).
- [ ] A `pnpm dev` fake-live script for the LG TV so B1's countdown reaches `started` in dev. **→ F06h** (the demo drop
  is scheduled from Upcoming and B1 moves to live at its start).

### From F06c — C9a's top-up (25 Nov 2026)
- [ ] Kit: an action mode for `AmountChips` (C9a's chips open a sheet, yet announce as toggles) (`F06c A2`).
- [ ] Kit: `BidButton` takes `aria-describedby`, so a locked "Top up to bid" says why (the hint) (`F06c A3`).
- [ ] `packages/live`: tests for a resync asked while a sub awaits, then the socket drops / NOT_FOUND (traced correct);
  skip the extra `sub` when the awaited snapshot already shows an end (`F06c L2`, `L4`).
- [ ] `useRoomUser` returns `topupRoomSantim`, so the bar doesn't read `/wallet` a second time (`F06c Q4`).
- [ ] A room-level test of a kept PENDING order in C9a ("Check again" from the bar) (`F06c S2`).
- [ ] Product: copy for C9a's `full` hint (today B2's sentence `topup.full`, with a full stop) (`F06c D1`).
- [ ] Design: should B2 opened from the live room show the time left (it covers the clock) (`F06c D2`)?

### F37 — B26's golden patch (drop-backend's PM, 26 Nov 2026)
- [ ] **F37 —** B26 regenerates `contracts/golden/resume_cases.csv` too, not only `clock_cases.csv` and
  `phase_cases.csv`: its header has `max_duration_s=10800` and `min(…, hard_stop(total))`, and row
  `capped_at_hard_stop` encodes the hard stop O4 removes. Sync all three in one `contracts: sync 0.13.x`; F37's spec
  (read-first line 25, Goal, ACs) names two: its plan gate adds the third. No golden test reads `resume_cases.csv`
  today (`git grep resume_cases` finds none): the gate says whether core-ts's pause/resume maths starts to.

### F06i — F7, the reality check
- [ ] F7's contract request (section 2, request 015) moved with F7 to **F06i**.

### F04f, F04g — F04e's splits (25 Nov 2026)
Already in their specs: F04f's A4, A5, A11, A13, A14 and M4 (`F01b M4`); F04g's B1–B5 and A3. A6 was done by F07b; A12
is under "After F07b" above. From F04e's report and older rows, for each gate:
- [x] **F04f — SEC1:** (closed by F33, merged 7db96c5) the 401 resend checks only the abort: with timers throttled (a hidden page) the deadline's timer
  can fire after the refresh, and a bid or create leaves late. Check the deadline itself at the resend, on A4's
  monotonic clock (`F04e SEC1`, `lib/session.ts`; no test covers the throttled case).
- [x] **F04f — SEC2:** (closed by F33, merged 7db96c5) resend with the original signal (`new Request(again, { signal: request.signal })`): `clone()` may
  not carry it, so an abort during the resend can't cancel it. Not provable red in Node (`F04e SEC2`).
- [x] **F04f — SEC3** (closed by F33, merged 7db96c5; older than F04e's diff): `forgetPreviousUser` sets the identity before its reset batch, so a
  throw leaves the previous user's cache; set it after (`lib/query-client.ts`, `F04e SEC3`). Else F12.
- [ ] **F04f —** `retry()` during a refresh (`F05e Q5`), in the same `lib/session.ts`.
- [ ] **F04f → F27, F33, F34 —** the rest of A11's fake timers. [F20d](F20d/spec.md) did `kept-order.test.tsx` and
  `use-join.test.tsx` (merged `fe412b1`). The `pastLatch` sleeps in `join.test.tsx`, `money-actions.test.tsx`,
  `topup-sheet.test.tsx`, `refresh-handover.test.tsx` (`F04b Q8`) take F20d's stepped `pass()` at **F27**'s gate, or go
  with their V1 files; `fairness.test.tsx`'s with **F34**; `welcome.test.tsx`'s helper (`F02c Q2`) with **F33**. A
  shared `pass()` in `apps/miniapp/src/test/` once a second file needs it (F20d follow-up).
- [ ] **F04f —** "Try again" waits for `Retry-After` after a long 429 or a 503 (`F04b C3`, `F04 C7`): likelier for the
  join under 0.12.2 (section 3), so once it is synced.
- [ ] **F04f — spec fix:** SEC1–SEC3 are security's findings: flip `touches_security: true` (security-reviewer).
- [ ] **F04g —** with B3: G4's Try again opens telebirr without the no-return note on screen (`F07b C5`); with B4: a
  kept key past `payableUntil` costs one "couldn't start" (`F07b C6`); with B5: the `notCreditedReason` row above.

### Live room polish
[F06f](F06f/spec.md) (done) took L2, SEC1, C1's label and the Amharic layout. These rows wait for a task that touches
their code.
- [ ] Amharic feed rows for "(እርስዎ)" wrap the time onto its own line (~72 px, not 46): give `#seq` and the time a
  `shrink-0 whitespace-nowrap` slot and let the handle truncate (`F13 D4`).
- [ ] Clear `hush()`'s timers on unmount (a no-op setState today; `F13 L3`).
- [ ] The clock read 1:01 right after a reset into a 1:00 phase in two screenshots: check rounding plus the server
  offset can't show more than the reset (`F13` design note).
- [ ] If the double tap after C1's "Got it" ever sends twice on a device (a stale `pending`), `hush()` in `onConfirm`
  or an in-flight ref in `bid()` (`F13 L1`; not reproducible in jsdom).
- [ ] G6 before a tap, from `you.breakUntil` / `/me.excludedUntil` (`F06b`).
- [ ] A fresh `you` after a 409 the state doesn't show, or rely on 0.10.0's unasked snapshots (`F06b`).
- [ ] An unknown drop id or a refused ticket shows G1 for good (`F06a Q8`). A client whose only drop is not-found
  keeps its socket (`F05g L3`). Revisiting an unknown drop asks again (`F05g C3`).
- [ ] Focus lost when a part's error boundary shows (`F06a A5`). Offline "Try again" after 4409 gives no feedback
  (`F05g A3`; done: the room by F43 d028611, the waiting room by F43c 720aa06).
- [ ] `/me` not refetched for the month line (`F06a M3`).
- [ ] The paused + stale look, the banner keyed on the raw `at` (`F06a L3`, `L4`). `useUntil` shows an old toast for
  one render when its deadline jumps into the past (`F06b L4`).
- [ ] Tests: `sending` over C10 while settling (`F06b L5`); the banner offset and
  the fake server's resubscribe (`F06a L5`, `L6`); exact-string room tests (`F06a M4`); R5's two scenarios in one
  `it` (`F05g Q7/S3`).
- [ ] Clean-ups: `BidSheet` props as a union on `step` (`F06d Q4`); one owner for the pause-time rule (`F05g Q2`);
  `connection` documented as meaningless once `stopped` (`F05g Q4`); `TOO_MANY_SUBSCRIPTIONS` replacing the socket
  at 5 s (`F05g Q6`).
- [ ] From F06f's review: one owner for the room's "over" in `Room`, without the effect hop (`F06f Q1/P1`); a stopped
  room's own hint while the bid's toast shows, new copy (`F06f L4`); a short Amharic feed age so the user's rows stay
  on two lines, copywriter (`F06f D2`); "Leading now" over an ended drop (`F06f D4`); an ended app-bar title, if
  wanted, copy (`F06f D3`).

### F08 — results and practice
F08 was split on 23 Nov 2026: F08a (the result screen, done) and F08b (the practice drop, superseded by F35 on 25 Nov
2026). F08 is closed; rows here go to F35.
- [ ] D3's refund ledger label (section 2): the wallet's history row for a cancelled drop's refund, not the result
  screen (F08a shows `refundedSantim`). Moved to F10's wallet (below), now F34's.

### From F08a — the result screen (24 Nov 2026)
- [ ] Focus to the content after Try again or a re-read swaps the body (Home's pattern; `F08a A1`).
- [ ] Start D2's upcoming read with the result's; back off the 3 s re-read after ~30 s, with jitter (`F08a P1`, `P2`).
- [ ] Copywriter: D1's "It's yours, free" beside "delivery" (free delivery only in Addis, PRD §4.5) and the Amharic
  drafts of `result.*` (`F08a M2`).
- [ ] G3's "Wi-Fi" breaks at the hyphen in English: a non-breaking hyphen in `states.offBody` (`F08a D5`).
- [ ] drop-backend: contract request 016 (the result's errors, `mine`, `refundedSantim`, `cancelReason`'s language);
  then sync and revisit the refund line and "You spent".

### F10 — wallet and settings
F10 is closed (25 Nov 2026): F10c and F10d were superseded by F34, so these rows go to F34's plan gate.
Already in its spec: G6's server offset, `EXCLUDED` → `excludedUntil`, no returns (0.8.0).
- [ ] D3's refund ledger label: the history row for a cancelled drop's refund (`F01c M8`, moved from F08).
- [ ] Terms and Privacy links once request 009 gives URLs (`F02c`).
- [ ] Drop as obsolete: the return's debit timing and returns in `shouldRetryMutation` (`F01b`, `F01c`). 0.8.0
  removed `POST /wallet/returns`.

### From F10a — Settings, My limits, G6 (24 Nov 2026)
- [ ] **The user's call (money M2):** with a break and an exclusion both running, G6 shows the exclusion's end even
  when the break ends later (plan D3); show the later of the two ends instead?
- [ ] With request 010: a G6 countdown and an end event outside the live room (`F10a L1`).
- [ ] Hide the exclusion's end line until the `/me` re-read lands (`F10a L2`).
- [ ] The limit sheet's error tied to its input, shown on confirm rather than per keystroke (`F10a A2`); a spoken busy
  text in `Switch` (`F10a A5`); one failure per switch, not one alert for three (`F10a Q5`).
- [ ] Error copy by code on F2/F5 writes (FORBIDDEN, a long 429, 5xx), with product copy for a suspended account
  (`F10a Q3`, `S3`); the range message only for a VALIDATION on the limit fields (`F10a C4`).
- [ ] The saved status line from the mutation or `/me`, not a copy (`F10a Q4`).
- [ ] Copywriter: "with your pending raise" should say the pending value is replaced (`F10a M3`); the Amharic notes in
  F10a's report (`breakStart`, `dailyUsed`, `{time}` without "በ", `excludedEndsAt`, question forms).
- [ ] Mocks: the limit maximums checked against openapi.yaml (`F10a M4`); the 6 months in Addis calendar months
  (`F10a C3`).
- [ ] Design: a caution cue on the self-exclusion sheet (`F10a D5`). Amharic dates need a day/time separator
  ("ዲሴም 1 8:00", `F10a D3`; with the Amharic date row in §2).
- [ ] F10b: `SettingsRow`'s external links (`https:` only, never `//host`) for Terms/Privacy (`F10a SEC1`).
- [ ] Idea: load the inactive locale on demand; both are bundled on every route today (`F10a P1`, ~6–7 kB gz).
  **→ F21d's gate** (same item as `F07a P4`).
  *F10b added +3.29 kB gz to every route this way (`F10b P4`).*

### From F10b — How it works, Fairness (24 Nov 2026)
- [ ] Start F4's bid-log read with the result's (one 3G round trip, `F10b P2`); memoised bid rows and
  `content-visibility` on long logs (`F10b P3`).
- [ ] The limits screen's header through `BackHeader` (`F10b Q8`).
- [ ] Copy: `how.bidding.2` "You have up to 10 bids in a drop" names a number the API decides; word it without the
  number or pass `{count}` (product copy, am and en; `F13 M2`).
- [ ] Mocks: a cancelled-after-start drop in its cancel day's root (a cancel time kept in the store only) and a genesis
  row in `log.csv` for a live drop with no bids (`F10b C1`, `C3`).
- [ ] F4 in telebirr's WebView: what a tap on the CSV/JSON links does, and Back (plan D11).
- [ ] F4: a CLOSED drop's result is 409, so it reads "hasn't ended" until AWARDED; a running drop's log grows only on a
  re-read; bid rows show the time without a date if a drop crosses midnight (review notes).
- [ ] Copywriter (F3/F4 Amharic drafts): "ቤቱ አይጫረትም" (also `settings.fairSub`) → "DROP ራሱ አይጫረትም"?; "ያውም ተደብቆ" →
  "ከፊሉ ተደብቆ"; "እራስዎ" → "ራስዎ"; "የ{date} ሃሽ" → "የ{date} ቀን ሃሽ"; singular noun after numerals ("412 ቢድ"); 12-hour
  times vs the Ethiopian clock for `time`/`startsAt` (`F10b` a11y notes).

### F11 — admin
- [ ] Security headers and CSP before login (`F01 SEC2`).
- [ ] Admin copy and titles through i18n (`F01 A3`).
- [ ] Cancel with `BALANCE_CAP` (0.10.0 audit).

### F12 — hardening
Already in its spec: focus after a hand-over, `LocaleSync` after a hand-over, HTTP/2, the device checks from F05c–F05e.
- [ ] Section 1's combined review pass.
- [ ] Before that pass: triage security's F04d probes, which fail on main too, almost all "… while null holds the
  session" (a top-up create, order, sheet or join key made while the probes' world has no one signed in): is the
  world model or the app wrong (`F04e` Replays, Gaps)?
- [ ] `node scripts/api-mode.mjs check apps/miniapp --expect live` right before any deploy (`F01d`).
- [ ] Require an `https:` `NEXT_PUBLIC_API_BASE_URL` for a production live build (`F01d Q8/SEC4`). F4's public links follow that base
  (`F10b SEC2`); build them where a bad base fails at start, not in F4's render (`F10b Q5`).
- [ ] Amharic rendering on real Android and iPhone (`F01`, ADR-F07).
- [ ] Bundle: lazy-load the live client on routes that never follow a drop (`F05b P3`); load only the current
  language's catalogue (`F01 P3`, `F02b P2`, `F02c P2`, `F03c P6`); prefetch `/welcome` during a first sign-in
  (`F02c P1`).
- [ ] Per-screen localised `<title>`s and the cached-locale flash (`F01 A2`, `A5`).
- [ ] Consolidate the live client's timers and handle clock jumps (`F05b D7/P3`, `Q5`, `L6`; `F05 L10`).
- [ ] Cap the fake server's scopes and frame logs (`F05b SEC3`). The `e2e/` typecheck (`F05b`) is in F20f's spec.

### From F20a — lanes and ports (25 Nov 2026)
- [ ] **F20f (in its spec) —** block `LOCAL_LIVE_*` / `mocks/live-url` imports in `e2e/**` and `scripts/**` (4175 in Node,
  so a break shows only in a lane): `e2e/imports.test.ts`, with F20f's e2e typecheck (`F20a Q7`).
- [ ] **F23 —** a stale fake live server: `pnpm dev` keeps the one it started with and Playwright reuses it, so after a
  change to `e2e/fake-live-server.ts` or `packages/live/src/testing` it runs older code than the tests. A source hash
  on `/health` that the run checks, or a line in the fake server's README (`F20a` Gaps). F23 changes that server most.
- [ ] Detect two worktrees on the same port block (1 in 1000 per pair): each server reports its checkout root and a
  Playwright `globalSetup` fails on another's; `DROP_PORT_BASE` moves a lane until then (`F20a Q1`). Needs a
  `playwright.config.ts` edit, which plan §3 gives to F20a only: the PM's call.
- [ ] One pass in `checkApiMode` (`texts()` repeats `findLiveDevCode`'s filter; the mock check reads each file four
  times) (`F20a Q6`).
- [ ] Next 16.4 writes `apps/admin/AGENTS.md` (and the mini-app's) on a first `next dev` in a new worktree: an untracked
  file per lane. `.gitignore` it, or `agentRules: false` (the static-export guard must then allow that key) (`F20a`
  Gaps).

### From F20b — V1 token aliases (25 Nov 2026)
F21a (merged `d93f708`) did the two F21 rows: the V1/V2 guard (`tokens.test.ts` over `src/v1-files.txt`) and the
`v1-*` lines in `packages/ui/README.md` and frontend-patterns.
- [ ] **F23 (and any V1 edit) —** V1 code uses `text-v1-secondary`, `text-v1-body` and `shadow-v1-sheet`, never
  `text-text-2`/`text-text-3`/`shadow-sheet`, which carry V2's values since F21a; its guard now fails a V1 file that
  mixes them (`F20b` follow-up). Name it at F23's plan gate.
- [ ] **F20e (in its spec) —** `home-demo-collapsed` captures before the product images and the balance chip load (a
  load race, one run in three): its area spec waits for them before `checkScreen()` (`F20b D1`).
- [ ] **F38 —** the stories F20b renamed were never rendered after the rename (`pnpm screens` dropped stories in
  F20a); F38's component tests are their first render since (`F20b` Gaps).

### From F22a — mocks per area (26 Nov 2026)
F22a's money MINOR (join's spend and wallet's ledger never compared, `F22a M1`) was fixed in `67fd7b6` (§1). The
"sync from a worktree" row was done by F22c (merged `9c60f58`) and is removed.
- [ ] **F12 —** `drop.mocks.sim` among `scripts/api-mode.mjs`'s live-build markers: `live-demo/flag.ts` alone has no
  marker. First prove `flag.ts` stays out of the live build (`F06h SEC1`, no row until F22a's follow-up).
- [ ] **F26, F31 (the PM) —** both own `packages/api/src/queries/winners.ts` and `mocks/areas/winners/**` (F26 lane A,
  F31 lane B): never run them at once, or split the area's files at F26's scope (F22a contract-keeper note).

### From F22b — queries per area (26 Nov 2026)
F04f's A5 is done for `packages/api` (merged `cf4d5ca`); fixes `8357fad` are in §1. The guard row ("add
`implemented.gen.ts` to `protect-files.mjs`") is gone: the file was already denied, and since `3bc3a6d` in worktrees too.
- [ ] **F04g (money-reviewer) —** `use-topup-flow.ts` `readRoom` (~line 186): cancel its wallet read at the deadline,
  as `owner.ts` and `detail-screen.tsx` do, and never take a joined read's reverted, pre-read answer as the room: null
  unless the wallet query's `dataUpdateCount` grew, or read `/wallet` with `answerBy`'s signal. Test: BALANCE_CAP, then
  the last wallet observer leaves mid-read, no cap note from the cache. Latent today; top-ups are phase 2 (`F22b Q3, M1`).
- [ ] **F27, F28 —** a route change between screens reading the same key (detail → wait `wallet`; wait → live `wallet`,
  `drop`, `dropMe`) aborts and resends a read in flight: keep one observer above the drop's screens if F12's device run
  shows the extra round trip (`F22b Q2`, Gaps).
- [ ] **F25 —** split `queries.test.ts`'s `isUserScopedKey` table per area before lanes add keys (it is one table every
  new key edits; F25 adds `queries/config.ts`). Its plan gate adds the file to `owns` (`F22b` D5).
- [ ] **F23 —** `packages/api/src/client.ts:28` says `asSpectator` is used in "(queries.ts)": make it
  `queries/<area>.ts` (F23 owns `client.ts`; `F22b Q8`).
- [ ] **F36 (perf-budget) —** F22b's split costs +0.90 to +0.99 kB gz per route (15 query modules Turbopack no longer
  concatenates; below perf-budget's +3 kB trigger, so not reviewed). If F36's size pass needs it back, fold the empty
  areas until they have a read (`F22b` Deviations).

### From F20d — fake timers (26 Nov 2026)
The fairness timeout row ("From F20a") was done by F20d (`32ca44e`) and is removed. Fixes `42e6b56` are in §1.
- [ ] **The PM — measured once (F21a's final `pnpm verify`, 26 Nov 2026, beside F22c's lane):** attempt 1 took 39 min
  and failed 10 miniapp test files (first a 17 s timeout in the live room's "TOO_LATE before the phone's clock reaches
  0:00" (`F06b D4`), then 4–21 ms cascades in claim and the live room); the same suite alone passed in 84 s, attempt 2
  whole. F22c's runs beside it timed out nothing. Lane rule proposed for plan §2: **one final `pnpm verify` at a time**
  (the PM holds the other lane's until the first ends; `pnpm check-changed` and single tests may overlap). A turbo or
  Vitest worker cap would need F20a's root scripts: only if the rule isn't enough (`F20d` Gaps, `F21a` Gaps).
- [ ] **F27 —** most of kept-order's ~10 s left is `waitFor`'s own real-time polling (≈50 ms per unmet check): a
  Testing Library fake-timer setting or loops in place of `waitFor`/`findBy`, if F27 keeps the file (`F20d` Gaps).

### From F22c — the `x-implemented` marks (26 Nov 2026)
Fixes `ca92bb1` are in §1. On 0.12.1 every table in `implemented.gen.ts` is empty; nothing imports it until F23.
- [ ] **F23 (contract-keeper C1) —** a mark reached through a `$ref` is listed at its component only: link it to the
  operations that use it (0.13.1: `PATCH /me/preferences` → `PreferencesPatch.homeChecklistHidden`, B22, which F26
  sends; a `$ref` enum; a component parameter), as an operation → body-schema table or `<op> body.<field>` entries.
  F23's plan gate adds `scripts/sync-contracts.mjs`, its test and `scripts/fixtures/contract-marks/**` to its `owns`.
- [ ] **F23 —** `isImplemented` takes the table (kind) as well as the key (the fixture's `ws:round.tick` is a message
  and a property); re-run F22c's AC2 cross-check against drop-backend's `contract_marks` at the sync (a hand run with
  scratch scripts: nothing re-runs it); YAML 1.2 here, 1.1 there (`yes/no/on/off`, `<<:`; none in 0.13.1) (`F22c` Gaps).
- [ ] **The owner (a guarded file) —** `contracts/SYNC.md:9` says the sync regenerates two files; it is three since
  F22c (`implemented.gen.ts`). `contracts/` is denied to every session (`F22c C6`).

### From F21a — V2 tokens (26 Nov 2026)
Fixes `d8e4ede`, `b106f3a` are in §1; the owner's three contrast calls for F24 are in §2. The V1 headings row was done by
F20c (`e2e/v1-exempt.ts`, merged `c3b004f`) and is removed.
- [ ] **F24 —** a paragraph style `text-v2-para` (15/22, Amharic 15/23) in `styles.css` and the `[lang]` blocks, not
  `leading-[22px]` (Amharic would sit at 1.47) (`F21a D2`); the handoff's `.tabular`, `.clock-live`, `.btn-primary`,
  `.btn-secondary` become kit components; buttons take a min-height (an Amharic Body L two-line label is 48 px of text);
  interactive chips `min-h-tap-min` (`--chip-h` 36 and `--pill-h` 28 are visual heights) (`F21a` notes).
- [ ] **Every V2 screen task (the PM) —** a V1 file rewritten in place deletes its line in `packages/ui/src/v1-files.txt`;
  both lanes edit that one list (a one-line merge conflict the second merge resolves).
- [ ] **F36 (the owner, can wait) —** rename `rounded-v2-card`, `rounded-v2-btn`, `text-v2-body`, `text-v2-title` back to
  the plain names once V1 is gone, or keep them; delete `src/v1-files.txt` and its guard.

### From F21b — namespace folders (26 Nov 2026)
Fixes `175405a` are in §1; the owner accepted AC3's +2 kB (26 Nov 2026). F21d's spec already carries perf-budget's notes (P2).
- [ ] **F21d (spec fixes for its gate) —** `owns` misses files the common-only root breaks: `apps/miniapp/app/not-found.tsx`
  (reads `notFound.title`) and the provider mounts in `packages/ui` (`src/test/render.tsx`, `States.test.tsx`,
  `ClockCapsule.test.tsx`, `StartCountdown.test.tsx`, `stories.test.tsx`, `.storybook/preview.tsx`); `packages/ui`
  reads 12 namespaces, not only `common` and `states` (the PM's scope, 26 Nov 2026).
- [ ] **F21d —** the first app import of `@drop/i18n/messages/<ns>`: its `pnpm build` proves Turbopack resolves the
  exports pattern (Node, Vitest, tsc and ESLint do today) (`F21b` Gaps).
- [ ] **F20f —** `e2e/routes.ts`'s `Messages` cast is checked by no gate until the e2e typecheck (`F21b Q5`).
- [ ] **Every V2 screen task (the PM) —** V1 folders sit beside handoff folders for one screen (`detail`/`dropDetail`,
  `how`/`howItWorks`, `wait`/`waitingRoom`, `live`/`liveRoom`, `claim`/`claimConfirm`/`claimStatus`, `settings`/`me`):
  each plan says which it fills and when the V1 one goes (`F21b` a11y-i18n note).
- [ ] **F04g — delete the unrouted V1 Detail** (and `useV1DropId` with it, F12d) (`features/drop/{detail-screen,detail-content}.tsx`, `features/join/join-sheets.tsx`,
  `use-share.ts`, `drop-badge.tsx`, `use-sms-reminders.ts`) once its 158 money tests (join 47, kept-order 53,
  money-actions 29, detail 22, refresh-handover 7: the top-up-then-join with the original key, rule 5) move to V2's
  top-up path; with it go the 8 V1 ui components only it keeps (ActionBar, FeeTable, PhaseBadge, ProductPhoto,
  Toast/ToastSlot, Switch, buttonClass). The PM, 29 Nov 2026 (F36 part 2, option a; F27b D4's two readings).
- [x] **F36's acceptance §8 → `checkScreen()`'s next edit** (done by F39, merged 4fbbfe6): no cut-off text and labels ≤ 2 lines; `checkScreen()`
  checks width only today.
- [x] **06-acceptance §3's 1-minute reminder:** out (the owner, 29 Nov 2026); the contract has one in-app DROP_STARTING
  at 15–10 min and one SMS at T−15.
- [ ] **F30e's follow-ups (30 Nov 2026, `docs/tasks/F30e/report.md`):** the mock's reused-key check comes before the body
  and the consent (`respond.ts` `serve()`), where the server checks the key last (C1); `e2e/acceptance.spec.ts` still sets
  `me.displayName = null` (now the default, harmless).
- [ ] **F41's follow-ups (30 Nov 2026, `docs/tasks/F41/report.md`; Q5 and Q9 done by F42):** `dropHref` still takes `id` and `dropFromParams`
  returns `id` for `?id=` until V1's `useV1DropId` goes with the unrouted V1 Detail (Q4, F04g); the older `codeOf` copies
  in `e2e/share.ts` and `e2e/bid-log.ts` onto `e2e/codes.ts` (Q5); Home's "Don't show", the language change and SMS
  reminders (`PATCH /me/preferences`) resend a 429 only, not a busy 503, through `resendKeyedWrite` (Q9); a note for
  drop-backend: the join declares `Busy`, not `KeyBusy` (C1, same 503); F32b's claim step in the smoke has no seeded award.
- [x] **F39's follow-ups (30 Nov 2026, `docs/tasks/F39/report.md`)** (done by F42, merged 0d0a993, except F12b's `nginx -t`: F12e): `states.closedBody` still holds the removed "you can
  watch…" line (only V1's unrouted G5 reads it; the board's replacement is approved); SEC3: the four grid `style` props
  to classes (`how-screen.tsx`, `otp-input.tsx`, `story-screen.tsx`), then `style-src-attr 'none'`; D5: G7 centred in
  H6's body; D6: an indigo text-button tone for G4's and G7's secondary actions; Q4: `escapes()` for absolute and
  transformed descendants, nested clips; Q11: GenericError on a shared state frame; F12b: `nginx -t` on `render.mjs`'s
  output; `wallet.spec` "transactions-open": pin its fixture's bid times to one day; My drops' en "1 bids" (no
  singular); sizes +0.2 kB per route (largest 284.41 kB, under 290: accepted by the PM).
- [ ] **F42's follow-ups (30 Nov 2026, `docs/tasks/F42/report.md`):** the stuck room's error centred like G7 (design D2);
  the waiting room's am title on one line at 360 px (D3); the mock answers a same-key repeat in flight 503 at once on the
  routes that don't wait (contract C1), a non-JSON preferences body keeps its own detail (C2); `use-mark-read` and
  `use-photo-consent` resend a busy 503 too, if wanted; V1's G5 still offers "Watch live" (rule 11: goes with F04g);
  `/practice/live` +2.24 kB since F39's figures, not attributed; the build machine's disk at 99% (ENOSPC flakes).
- [ ] **F12e's follow-ups (30 Nov 2026, `docs/tasks/F12e/report.md`):** the room on drop-backend over `wss:` once B27c
  lands (the smoke's bids into the room, the room's budgets on the live build); **the Slow 3G budget** (TTI < 4 s: Home
  11.3 s, Detail 15.9 s, the room 19.8 s on the mock build; Lighthouse mobile: Home 3.13 s, Detail 4.52 s, the room
  8.87 s): ~345 KB over the wire and chained chunk waves, so a bundle change (BACKLOG §4 F12's bundle rows, the 48 KB
  font off the critical path, the boot's reads earlier); Detail's second read (seed the drop's query from
  `GET /drops/by-code`'s answer: one round trip before first paint); the room's first tap after a cold load (152/209 ms,
  later taps 57–58 ms); SEC1: a request helper that redacts Playwright's call log (bearer and admin tokens); Q13: a
  shared `e2e/backend-session.ts`; C2: optionally one line in `LedgerEntry.type` from drop-backend.
- [ ] **F55's follow-ups (1 Dec 2026, `docs/tasks/F55/report.md`):** hold the room's "over" per deadline, so a lower-RTT pong
  just after 0:00 can't reopen Bid before the server's word (L4, on main before F55), with a test; `packages/ui/README.md`'s
  hooks table and frontend-patterns' "Live room" name `useNowSelect` (Q6; the skill asks first).
- [ ] **F12g's follow-ups (1 Dec 2026, `docs/tasks/F12g/report.md`; L1, QA1 done by F55):** live-clock L1 (the room's "over" off the shared
  ticker: no render without "ended" after a reconnect to a passed deadline), L2 (a test for Detail's and a card's held
  phase); security SEC1 (the smoke checks the served build's API base before an in-app sign-up); quality QA1, QA2 and the
  smoke's QB2–QB8; money M1, M2; contract C2 (one consistent first-visit seed), C3 (the mock's wins from the results).
- [ ] **F52's follow-ups (1 Dec 2026, `docs/tasks/F52/report.md`):** **the smoke's pause step resumes in a cleanup (`finally` / `afterAll`)**: a failed run
  left DR-HK8QQ PAUSED on drop-backend from 07:27 to 12:3x UTC and blocked its B25 migration (lane B resumed it by hand); the pause reason (the owner's call; the smoke's step
  flips with it); `wallet-screen.tsx`'s header comment describes top-up controls it doesn't draw (M1, a one-line fix);
  the Drops tab's results list and the low-balance lines not reachable on the dev stack (named).
- [ ] **F51's follow-ups (30 Nov 2026, `docs/tasks/F51/report.md`):** Help waits for a `/me` fetched after mount before
  quoting receipts (L3: it can miss the newest while a cached `/me` refetches).
- [ ] **F49's follow-ups (30 Nov 2026, `docs/tasks/F49/report.md`):** the 4409 count is right (drop-backend's PM read
  `hub.py`: `release` drops a socket as soon as the server sees it end; the 8, not 5, means 3 had ended; a reconnect
  evicts the half-open oldest, never the new one). Its one rule for clients: ignore a 4409 on a socket already treated as
  dead. Our client does (`client.ts` `onclose`: `if (gen !== generation) return`), but no test pins it: add one (a 4409
  on the replaced socket after a replace leaves the client connected, not `replaced`); tickets are limited to 30 a minute per user (the smoke waits out a 429); L5:
  a resumed card's clock against the server's deadline.
- [ ] **F48b's follow-ups (30 Nov 2026, `docs/tasks/F48b/report.md`):** a `countdownMinutes(ms)` in core-ts beside
  `countdownParts` (Q2, the PM's word for core-ts); one ICU plural helper for tests and e2e (Q6); the three Amharic
  minutes lines' native review (TODO(am-review) in money-copy §9).
- [ ] **F50's follow-ups (30 Nov 2026, `docs/tasks/F50/report.md`):** SEC1, the owner's call: the withdrawal controls (H6
  off, the masked-phone opt-out) reachable while the rules wait, before B23f; the mock's claim routes replay the
  personal fields and `showDeliveryPhoto` as they are now (C1); the mock answers a same-key request in flight with 503
  at once; retire the two 0.13.30 fallbacks once every API runs 0.13.30 (Q4); the pill unproven on drop-backend while
  its dev `PRIZE_FULFILLMENT_ENABLED` is off (drop-backend's call); **the smoke's F34c fails on any drop-backend at
  0.13.31** (Help's report replay without the receipts' ids: F51 fixes it; run the smoke with `--grep-invert F34c` until).
- [ ] **F47b's follow-ups (30 Nov 2026, `docs/tasks/F47b/report.md`):** one API sign-up helper for step C and F31b's rival
  (Q6); `e2e/pages.lowend.ts`'s SMS sink reader, the same full-sink fix; the mock's own drop closes counting a win in
  `stats` (C1); `StoredMe` without `onboarding.dropJoined` (Q7); one Addis-offset helper in the mocks (Q9).
- [ ] **F48's follow-ups (30 Nov 2026, `docs/tasks/F48/report.md`):** copy for the owner: a minutes form for long waits
  (Amharic "በ1:00:00" reads as a time of day: Ethiopian 1:00 is 7 am), and a line for a code that may still arrive
  (needs drop-backend to tell the 503's meanings apart); A3 after its code request's 503 clears the boxes and the verify
  key (C1); one `codeRequestWaitOf` for A2 and A3 (Q3); `packages/api`'s Retry-After comments (C2). Flaky once in its
  verify: `connection-screens.spec.ts` "conn-wait-replaced-retrying-en" (F43c's; for flake-triager if it repeats).
- [ ] **F47's follow-ups (30 Nov 2026, `docs/tasks/F47/report.md`):** the smoke step and the mock's Q3/C3 → F47b; the native
  review of the two Amharic SMS lines (they wrap to four lines on A4 at 360 px: design D1, fits).
- [ ] **F44's follow-ups (30 Nov 2026, `docs/tasks/F44/report.md`):** the smoke's room and API bid paths behind one
  `placeBid` (Q9); one `dropBackendDir` shared by `scripts/sync-contracts.mjs` and the smoke's setup (Q5); F43's other
  connection scenarios on the real server (4409, offline before the first snapshot, the Drops page's live cards); the
  `ws:` skip branch read, not run (switching drop-backend back to `ws:` means restarting its stack).
- [ ] **F43c's follow-ups (30 Nov 2026, `docs/tasks/F43c/report.md`):** SessionGate's sign-in error drawn as G3 (StateFrame,
  the icon, the shared Button's busy label: D1, with F43 D2's centring); classify the mock gate's failure in
  `lib/api.ts`'s `ready()` (Q3); a mock build's Try again after a failed bridge chunk could reload (mock only; the PM's
  call).
- [ ] **F45's follow-ups (30 Nov 2026, `docs/tasks/F45/report.md`):** the mock's handlers write DEMO_CREDIT at sign-up and
  CLAIM_UPDATE on a claim's change, as the server does; an instant bell after the user's own claim (today the 60 s poll or
  coming back; B22f promises only "refetching shows it").
- [ ] **F46's follow-ups (30 Nov 2026, `docs/tasks/F46/report.md`):** the V1 index-name guard as an ESLint
  `no-restricted-imports` rule (Q2); `liveStory` takes `phases` (L1); a dev build against a backend mid-deploy drops a
  message without `kind` (the validator; production has none: L2).
- [ ] **F43b's follow-ups (30 Nov 2026, `docs/tasks/F43b/report.md`; S6 done by F43c):** the Drops page's live cards driven end to end, cut
  off and offline (S6, done); one stale look across the app (the panel's opacity, the mini clock's colour and weight, Me's
  "–:––", the phase chip dimming with the digits: ClockPanel in `packages/ui`, shared with F43's room: design D2/D3);
  stale screenshots for My drops' mini clocks and Me's outbid button (D4).
- [ ] **F43's follow-ups (30 Nov 2026, `docs/tasks/F43/report.md`; Q8 and the sign-in offline state done by F43c):** move `useRetryWhenOnline` to `apps/miniapp/src/lib/`
  and give the waiting room's 4409 Try again the same feedback (`wait-screen.tsx`, the same do-nothing tap: Q8);
  `StateFrame` centred like the G3 frame (D2); the sign-in screen offline before the session settles shows "We couldn't
  sign you in", not the offline state; whether telebirr's WebView fires `online` and reports `navigator.onLine` (F12b);
  the same scenarios on drop-backend over wss (with F44).
- [ ] **F12f's follow-ups (30 Nov 2026, `docs/tasks/F12f/report.md`):** live-clock L2 (a test for the stuck room's busy
  Try again); quality: You're in's refused-lookup test, the busy tests on fake timers, the rename's busy tests at a 3 s
  Retry-After, the wallet chip's boundary keyed by the balance, one sign-in set for `back.tsx` and `session-gate.tsx`;
  security: bid-log's `inApp()` via `isInAppPath`, image wildcards over two-label public suffixes (`*.com.et`),
  predeploy `--release` on any loopback base and `--require` on https/wss only; design: G4's cross in `red-text`, the
  14 px corners, the waiting room's am title on one line; contract: the phone-account sample at `kycLevel: 0`; money:
  a test title ("Join drop · Free"), the free won result's other rows, the smoke's C5 check, H1's balance by its row;
  F12e: the admin tokens' expiry across the cancel wait, the ticket wait before the Pay tap, Home's budget check signed in.
- [ ] **F12d's follow-ups (29 Nov 2026, `docs/tasks/F12d/report.md`):** `useV1DropId` goes with the unrouted V1 Detail
  (F04g); a screenshot state for the room's Try again; the no-break space in the shared date formatter; Detail's clock
  from the drop read before the first pong; re-run the new sign-up contract check after the 0.13.26 sync (F30e).
- [ ] **F36's follow-ups (29 Nov 2026, `docs/tasks/F36/report.md` "For the PM"; the `?id=` removal done by F41, the
  CSP and the G-states by F39):** the `?id=` fallback's removal (`code`
  required since 0.13.23; rooms' links, ~40 e2e and already-shared links still use `?id=`, over an hour); the nginx CSP
  (SEC1); one sign-in-and-back link helper (Q7); the mock join setting `onboarding.dropJoined` (C5); the join sheet's
  cost card padding (D2); `my-drops-tabs.tsx`'s comment on the deleted V1 `Tabs`; the G-states against
  `States.dc.html`; the session gate's telebirr sign-in copy in phase 1 (an owner copy question); `generic-error`,
  safer play and the top-up sheet onto the kit, then one `@drop/ui` entry; `lib/public-links.ts` and
  `fairness-view.ts`' helpers (use or remove); `unusedKeys` through transitive imports and a CLI fixture run (Q2, Q4).
- [ ] **F25b's follow-ups (29 Nov 2026, `docs/tasks/F25b/report.md`):** the bids mock answers TOO_LATE after the
  deadline, as the server does (L1, pre-existing); optionally, Me's and the wallet's cheapest fee say nothing when a
  drop list was cut at 10 pages.
- [ ] **F35's follow-ups (29 Nov 2026, `docs/tasks/F35/report.md`):** → **F36/F38:** `packages/ui`'s V1 practice
  variants (`Banner variant="practice"`, `StatusLine status="practice"`, `BidButton state="practice"`) and
  `live.practiceBanner`/`practiceStatus` go with V1's removal. The waiting room's "Practise once more · 1 min"
  (`waitingRoom.practice`, never built). The prices and claim stories once their copy is approved. MINORs: the room's
  4 Hz re-render (Q3); drop `PRACTICE_READY` (Q7); one `defaultDrop` hook with a no-fetch option (Q8); the story's
  close by `?from=` (Q9); a practice "too late" notice once there's a line (L4); Done's mini-phone art (D5); the am
  title's wrap on A1 and the consent view (D10). Three drafted am lines to the native review.
- [ ] **F32b's smoke step:** rerun the claim step for +251900000005 once drop-backend's daily code cap resets
  (24 h after the last request on 29 Nov; drop-backend's PM asked). Don't request codes for it before then.
- [ ] **F34c's follow-ups (29 Nov 2026, `docs/tasks/F34c/report.md`):** one shared busy-503 resend helper (five copies
  now); fake timers in Help's slow tests (Q4). The owner's two (the drop's own max; the chip's exact name) go to F25b.
- [ ] **F33's follow-ups (29 Nov 2026, `docs/tasks/F33/report.md`):** the kit's PhoneField/TextField focus ring outside
  the error ring (D6, `packages/ui`); A4 keeps `nickHelp` under a free nickname (D11, NicknameField shared with F30c);
  Suggest as its own query (Q7); the mock's verify/sign-up replays per the contract (C9); `/me/consent` sends
  `CONSENT_VERSION`, not `Me.currentConsentVersion` (C14, request 009); the A2–A4 Amharic drafts to the native review.
- [ ] **F34b's follow-ups (29 Nov 2026, `docs/tasks/F34b/report.md`):** an amount formatter without the currency for
  I1's chips; one shared "cheapest open fee" hook for Me and H1; a free default drop's step-1 line (needs the owner's
  copy); the filter chips' end padding in Amharic at 360 px.
- [ ] **F31b's follow-ups (29 Nov 2026, `docs/tasks/F31b/report.md`):** `useAddressedSheet` in `lib/` (Q4); a kit
  `DropMarkIcon` (Q9); the en footer's wrap (D5); a reminder-flip test (L3); the message field's length cap; the waiting
  room's reminder line (C4, `features/wait`); the inbox's 60 s refetch (C8); the mock cursor's tab (C9); the shell's
  `?? 0` unread count (C6); the mock's `refundedSantim` for a non-player on a cancelled drop (C2). F36 removes
  `shareQuery`. drop-backend (optional): write the join's 422-before-404 order into the operation's own text. The
  Amharic share lines and `notifications.refund` go to the native review.
- [ ] **F34b — the owner's F34a answers (29 Nov 2026):** every `TEST_CREDIT` row reads `money.demo` "Demo money";
  phase 1's empty history reads `transactions.emptyBodyDemo`; H1 shows `money.demoLow` on Me's `meSmartButton.demoLow`
  condition (`docs/v2/money-copy.md`, `docs/tasks/F34/copy.md`). Wallet and transactions files join F34b's `owns`.
- [ ] **F34 —** `fairness.pledge` is an object in V1 and a string in the handoff: its call sites change with the copy.
- [ ] **Each task's own gate (from F20c's split, 26 Nov 2026) —** specs still name F20c for work now in F20e or F20f:
  `F21/spec.md` lines 22, 90, 102–105 (→ F20e); `F26` 83 and 116, `F27` 93, `F28` 73, `F30` 107 (→ F20f); `F38` 54
  (→ "F20a, F20e, F20f"). `F21c/spec.md:27` kept both sides of a docs merge; glance at it at F21c's gate. Done on main
  by the PM: plan.md §1 rows and §5, F24's `depends_on` (+ F20f).
- [ ] **The PM, on main —** `docs/tasks/F36/spec.md:12` owns `packages/i18n/src/messages/{en,am}.json`, gone since
  F21b: point it at the V1 folders (`F21b` quality note).

### From F20c — `checkScreen()` (26 Nov 2026)
Merged `c3b004f`; fixes `2f724a5` are in §1, axe's rule set (A9) is the owner's in §2. F20e's two sweep states
(`claim-we-call`'s `ownPhone`, `result-celebration` in am) and F20f's typecheck are in their specs.
- [ ] **F23 (else F28, which replaces the room) —** the V1 live room's not-found link
  (`features/live/live-room-screen.tsx:972`) gets `min-h-12` like its twin at :760, and its `e2e/v1-exempt.ts` row and
  pin go; the plan gate adds those two e2e files to `owns` (`F20c` follow-up).
- [ ] **F24 —** Tailwind's `--default-transition-duration` follows `--m-fast`, so `transition*` utilities without a
  duration stop under reduced motion (`F20c A7`); the 40 px bell's 48 px hit area as the element's own box, or the target
  rule taught `::before`/`::after` (`F20c A5`, design-spec O40).
- [ ] **`checkScreen()`'s next edit (F20f's gate takes or leaves; else F36) —** deterministic motion: a non-colour
  duration above 0 under reduce, or await finite animations (`F20c Q8, A7`); rAF, SMIL, video (`A6`); Amharic in
  `placeholder`, input values, options and pseudo-elements (`A4`); cap the fake-live refusals and check their reason
  (`Q7`); pin the `[data-essential-motion]` uses once one exists (`A8`); a test for `animations: "allow"` (`Q12`).
- [ ] **F24 (the PM) —** `depends_on` misses F20f: F24 edits `e2e/home.spec.ts`, which F20e creates and F20f adds to
  (F20c's "Left for the PM"); never run F24 beside F20e or F20f.

### Tooling and tests (small chores, no task)
- [ ] (→ F69 cleans up after tests) **A smoke lock** (F57's report, 3 Dec 2026): two `pnpm smoke` runs against the shared local drop-backend collide (lane
  A's drops filled Home's "Starting soon" slots during lane B's F54 step). Until a script takes it, lanes take
  `$(git rev-parse --git-common-dir)/smoke.lock` by hand (`mkdir`, wait while it exists, remove it when done, even on
  failure), like `final-verify.lock`. Make `pnpm smoke` take it itself.
- [ ] The session: a test for a settled ticket's timer (`F05e LC8/Q8`); drop `attemptGen` for `ticketAbort`
  (`F05c Q6`). `retry()` during a refresh (`F05e Q5`) is under F04f.
- [ ] The demo panel's mock (**F06h** folds in what touches its files): fold pushes into the fake server's reply (`F06e L1`); refund on `cancelled`
  (`F06e C2`); clock and limit rules in the mock's bid handler (`F06e C4`); an observable instead of the fixed
  `healthyAfterMs` wait (`F06e Q6`); share the panel's off key with e2e (`F06e Q10`).
- [ ] The frontend-patterns skill: a live-room section (`F06`) and F04e A14's one line; its two
  `packages/api/src/queries.ts` lines (~78, ~94) → `queries/<area>.ts` (`F22b`); line ~220's one `en.json` →
  `messages/<ns>/` folders, which folder a screen task fills, the two lines a new namespace needs (`F21b Q7`). Editing `.claude/` asks first; F21a's
  token line in the same file has merged (`d93f708`), so it can go now.
- [ ] Lint: no `*Part` import from `@drop/api` in apps, and no value import of `./keys` inside
  `packages/api/src/queries/` (a cycle, which throws at load in every test) (`F22b Q4`, `Q6`).
- [ ] `.claude/` names the main checkout's ports (asks first): the SessionStart hook's dev-server check (:3000/:3001),
  the task skill's `curl localhost:3000`, `launch.json`, frontend-patterns' 127.0.0.1:4175 → "this checkout's ports"
  (`node scripts/ports.mjs`); frontend-patterns' `pnpm screens` now runs the whole static project (`F20a` follow-up).
  In the same hook, `.claude/hooks/session-start.mjs:103` resolves `../drop-backend/contracts` from a worktree, the bug
  F22c fixed in the sync (`defaultSource`, plan D6): reuse it, so a lane's drift report reads the right checkout.
- [ ] The PM, on main: [docs/v2/plan.md](../v2/plan.md) still gives Storybook's removal to F20b (§3's dependencies
  row, §5's heading; F38's since `5696c43`); §1's F20a title still lists fake timers, and §1, §2 have no F20d (`F20a
  S7`, again in F20d's follow-ups); §1's F04f row still folds A11 into F20a (done by F20d), and so does F04f's spec
  note (line 13: "A11 → F20"); §1's "until F20a teaches the board `superseded`" line is
  done (25 Nov 2026), and its "F08 closes with it" now reads as closed with F08b (F35's AC 7 and F34's AC 9 still
  say "close with this task"). F20b's review found the Storybook lines again (`F20b S3`).

### Not checked: older items aimed at tasks that are now done
These come from the F01–F04b reports and name a task that has since finished. Nobody confirmed they were done. Check
each at the next plan gate that touches its code, then tick it or move it above.
- [ ] `parseId()` for `?id=` with the contract's format (`F01 SEC3`, `F01b`). No `parseId` in the code today.
- [ ] An ESLint rule banning a raw `"Idempotency-Key"` header outside `packages/api` (`F01b M5`).
- [ ] A lint ban on `@drop/api/mocks*` and `msw*` in the mini-app outside the mock-mode import (`F01c P2`).
- [ ] A busy label for the sign-in retry, "Signing you in…" (`F02b A2`).
- [ ] A "return to" deep link after consent (`F02c`).
- [ ] `phase.soon` / `paused` / `closed` arriving during a resync reconciled with its snapshot (`F05 L5`).
- [ ] Home: one chip height and a steady header across languages (`F04 D6`); `BalanceChip` and G2's practice button
  as links (`F04 A5`); a polite announcement when a tab's first load fails (`F04 A8`).
