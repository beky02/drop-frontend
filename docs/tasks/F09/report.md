# F09 — report: the claim flow (E1–E3, G7)

Branch `task/F09-claim`.

## Review brief

- **What:** `/claim?id=` (E1–E3, G7, forfeited) on `GET /awards/{id}`, re-read every 30 s until delivered or forfeited;
  writes `POST /awards/{id}/claim {contactPhone}` and `/callback`. Feature in `apps/miniapp/src/features/claim/`
  (`claim-view.ts` status table, `use-claim-writes.ts` keys and re-reads, `claim-screen.tsx` screens).
- **Packages:** `core-ts` `normalizeMsisdn()` (backend's forms); `packages/api` `awardQuery` + `queryKeys.award`;
  `packages/ui` G7 `phoneMasked: string | null` + `focusTitle`; `packages/i18n` `claim.*` drafts (en + am).
- **Risk:** privacy (full number on E1/E2 only; G7 masks the *called* number); idempotency on non-money writes (key
  kept after an unknown outcome, new key for a new number); the 200 → re-read handover (busy until it lands).
- **User's decisions (plan gate):** plan as written; the drafted copy; no contract request for `contactPhoneMasked`.
- **Not done:** delivery/pickup choice and photo (not in the contract); changing the number or "call me again" from E3;
  the admin call desk (F11). No contract or mock changes.

## Automated gate

| Check | Result | Command |
| --- | --- | --- |
| typecheck, lint, unit tests, golden, i18n keys, contract types, format, static export (source) | PASS | `pnpm check` (inside `pnpm verify`) |
| static export build (mock), one HTML per route | PASS | `pnpm verify` |
| size-limit | PASS | `pnpm verify` |
| Playwright e2e + axe (static, dev, stories) | PASS, no retries | `pnpm verify` |

First `pnpm verify`: **FAIL**, 1 test — `live-socket.spec.ts` › "the mock build's live client connects with a mock ticket,
subscribes and goes live" (also on its retry): `state.connections` held an earlier run's closed `mock-ticket-1` in the
same scope on the user's long-running fake live server (F08a's flake). No live code changed here; fixed with the
backlog chore, a run id in `scopeFor()` (`e72f3a3`): the spec then passed 9/9 (`--repeat-each=3`).

Gate before review (`e72f3a3`): exit 0. **Final `pnpm verify` after the review fixes (`02edba2`): exit 0** — Vitest:
core-ts 164, ui 474, miniapp 912, root 118 (+ the other packages); Playwright 330 + 14 + 2 + 244 passed, 0 flaky, 0
retries.

Size-limit (first load, gzipped, budget 300 kB), final: `/claim` **260.3 kB** (259.86 before the fixes; the placeholder was ~247 kB) · `/drop/live` 269.66 (the largest) · before the fixes: `/` 260.32 ·
`/drop` 268.55 · `/drop/live` 269.65 · `/drop/result` 260.53 · `/drop/wait` 260.69 · `/welcome` 251.11 · placeholders
247.13–247.16.

## Acceptance criteria

| AC | Status | Evidence |
| --- | --- | --- |
| 1 Name field cannot be edited (design-spec §8.2) | MET | `claim.test.tsx` › "E1 shows the KYC name as text, never a field, and sends only the contact phone" and "Change phone number from G7: the name stays read-only…" (pass); screens `claim-confirm-*`, `claim-edit-*` |
| 2 Each claim status renders the right step; polling every 30 s while on the page | MET | `claim-view.test.ts` (9 statuses), `claim.test.tsx` › E2/E3/G7/forfeited tests, "asks again every 30 s…", "stops asking once DELIVERED/FORFEITED" (pass); screens `claim-we-call-*`, `claim-calling-*`, `claim-agreed-*`, `claim-out-*`, `claim-delivered-*`, `claim-unreachable-*`, `claim-forfeited-*` |
| Contract 0.11.0 items (entry, 403, status → screen, E1 body, G7, errors, deleted data) | MET | spec-verifier's table; the review-fix tests add the callback's errors and key, a write's 403 and a hand-over mid-write |

## Tests proven

Each new test was seen failing against the behaviour it guards (broken once, then restored from a copy).

| Test | Broken to see it fail |
| --- | --- |
| `phone.test.ts` › normalizeMsisdn refuses "0812345678", "0112345678", "091234567" | `[79]` widened to `[0-9]` (3 fail) |
| `States.test.tsx` › G7 "no number (null…)" / "an empty string" reads the copy that names no number | written before the change: both failed on the old `looksMasked` |
| `claim-view.test.ts` › maps every claim status to its screen and step: CALLBACK_REQUESTED | CALLBACK_REQUESTED mapped to E3 |
| `claim.test.tsx` › E1 shows the KYC name as text, never a field, and sends only the contact phone | the name rendered as an `<input>`; separately, `recipientName` added to the body |
| `claim.test.tsx` › asks again every 30 s while on the page and follows the new status | `refetchInterval: false` |
| `claim.test.tsx` › stops asking once DELIVERED | DELIVERED left out of the final statuses |
| `claim.test.tsx` › after no answer, the next tap of the same number sends the same key; another number a new one | a new key on every tap; separately, the open key reused for another number; separately, the key cleared on an unknown outcome |
| `claim.test.tsx` › a lost answer is resent with the same key; a new number gets a new key | `retry: false` |
| `claim.test.tsx` › shows the called number masked, not the telebirr one | G7 bound to the telebirr mask (`•42`) |
| `claim.test.tsx` › stays busy until the re-read lands | `onSuccess` fires the re-read without returning it |
| `claim.test.tsx` › 409 re-reads the claim and shows where it stands | no re-read on INVALID_STATE |
| `claim.test.tsx` › 403 reads as not the winner, never as not found | the FORBIDDEN check removed (generic error) |
| `claim.test.tsx` › Call me again sends one callback and shows E2 (focus on the new title) | the title's focus removed |
| `claim.test.tsx` › a 422 from the server shows the same field error | the server's VALIDATION not shown on the field |
| `claim.test.tsx` › E3 for CALLING / DELIVERY_AGREED / OUT_FOR_DELIVERY (no number on E3) | the contact phone printed on E3 (3 fail) |

Review fixes (`02edba2`): the tests below failed before the fix (8 of them in one red run, Q1 in another) and pass with
it; the guard tests that passed on the old code were broken once to see them fail.

| Test | Red without the fix / broken to see it fail |
| --- | --- |
| A1: a 409 notice follows the new screen's title and is read with it… | red before the fix; then `aria-describedby` removed; the form closed on the 409 (focus landed on E2, then E3) |
| A1: on G7 the notice fills a status region that was already there | red before; the region mounted only when filled |
| A2: the support line is one message… | red before; the line joined in code again |
| A3 / A4 / A5 (×2) / C1 / Q1 | red before; each fix removed once |
| Q3: a 409 on E1… Confirm can't be tapped again | the block removed |
| Q7: a form a poll closed stays closed… | the reset removed |
| Change phone number from G7 … (focus once) | the form closed on the write's answer (a frame of G7, focus twice) |
| S1: Call me again after no answer: the same key | a new key on each tap |
| S1: a write answered 403 re-reads… | no re-read on FORBIDDEN |
| forfeited: the claim has ended (no number) | the number printed on forfeited |
| SEC1: a resend never goes out for the next identity | `middleware: as.middleware` removed from the claim POST |
| E1 shows the KYC name… (no focus on the first screen, Q6) | `moved` starting `true` |
| E2 for DETAILS_CONFIRMED… (3-3-3, D2) | the old 2-3-4 grouping |

Not distinguishable any more: setting the notice after the re-read (or reading it from the mutation's error) stays green,
because the form now closes with the re-read and TanStack delivers the re-read and the mutation's error to React in one
flush, so the title never takes focus before the notice is there.

## Self-review

- **Server is right:** nothing on the claim is shown before the server says so; both buttons busy until the answer;
  a 200 invalidates `["award", id]` and stays busy until the re-read lands (never patched); 409/403 re-read.
- **Money:** none shown or charged (no santim, no `formatEtb`).
- **Clock:** no countdown; dates (deadline, slot, delivery) via `useFormatDate()` in Addis time. No `Date.now()`,
  no timer of its own: the 30 s re-read is TanStack's `refetchInterval`.
- **Idempotency:** one key per action, made at the tap; kept after an unknown outcome and resent by the next tap of the
  same action; a new number is a new key; tests assert the keys in `mock.log`.
- **New values:** `recipientName` on E1, the form and E2 only; `contactPhone` in full on E1 (the input) and E2 only,
  masked on G7 via `maskMsisdn(claim.contactPhone)` (not `Me.phoneMasked`), absent on E3 and forfeited;
  `supportNumber` on E2, E3 and forfeited, hidden when empty.
- **Async tests:** every assertion follows `run()` past the answer; the busy test holds the re-read and asserts on the
  db's new status first.
- **Static export:** `useSearchParams` inside `<Suspense>`; no server features (`check-static-export` OK).
- **Boundaries and privacy:** no new imports across boundaries; the number never in a URL, a log or storage (the
  mock's log masks it).
- **Copy:** every string via `packages/i18n` in am and en; no banned words; drafts listed in `packages/i18n/README.md`.
- **Screens:** 15 states × am/en (`e2e/screens.spec.ts`), axe for each (`e2e/a11y.spec.ts`).
- **Docs:** the plan's Files list and AC → tests names match the code (updated after implementation).

## Screens

All 15 states × am/en re-taken after the fixes (`pnpm playwright test --project=screens --grep claim-` on the final
build, 30 passed), 360 × 800, `e2e/screenshots/claim-<state>-<am|en>.png`. Frames E1–E3/G7 are not exported:
compared with design-spec §2–§4 and §8.2/§8.4 (design-match: PASS).

| Frame | State | am | en | Matches design-spec? |
| --- | --- | --- | --- | --- |
| E1 | confirm, invalid, failed | ✓ | ✓ | yes (name locked, field rounded and 3:1 after D1/A6) |
| E2 | we-call | ✓ | ✓ | yes (number 3-3-3, secondary "Change phone number") |
| E2 → form | edit | ✓ | ✓ | yes |
| E3 | calling, agreed, out, delivered | ✓ | ✓ | yes (place on its own line) |
| G7 | unreachable | ✓ | ✓ | yes (called number masked, last 2 digits) |
| — | forfeited, invalid-state, not-yours | ✓ | ✓ | yes |
| G3 / G1 | offline, loading | ✓ | ✓ | G1 is the drop-card skeleton (D5, follow-up) |

## Review findings

One pass, 7 reviewers (spec-verifier, quality, security, design-match, a11y-i18n, perf-budget, contract-keeper; no money
or live code). Verdicts: 6 PASS, a11y-i18n FAIL (2 MAJOR). No BLOCKER.

| ID | Reviewer | Severity | Summary | Decision |
| --- | --- | --- | --- | --- |
| A1 | a11y-i18n | MAJOR | 409 notice above the title, appearing after focus moved: likely missed | fixed in `02edba2` (after the title, `aria-describedby`, a mounted status region; the form closes with the re-read) |
| A2 | a11y-i18n (design-match D4 too) | MAJOR | "Calls come from" + number joined in code; Amharic grammar broken | fixed in `02edba2` (`claim.from`/`help` with `{phone}` and `<b>`) |
| A3 | a11y-i18n | MINOR | second invalid submit announced nothing | fixed (focus to the field) |
| A4 | a11y-i18n, quality Q2, contract note | MINOR | server 422 stayed while editing | fixed |
| A5 | a11y-i18n | MINOR | focus fell to the page after G3's retry / a later 403 | fixed |
| A6 | a11y-i18n | MINOR | field border 1.26:1 | fixed (`border-text-2`) |
| D1 | design-match (a11y note) | MINOR | `rounded-button` isn't a token: square field | fixed (`rounded-btn`) |
| D2 | design-match | MINOR | number grouped 2-3-4 | fixed (3-3-3) |
| D3 | design-match | MINOR | place broke mid-name in Amharic | fixed (own line) |
| D5 | design-match | MINOR (optional) | G1 is the drop-card skeleton | follow-up |
| P1 | perf-budget | MINOR | drop re-read on each return for the name | fixed (`staleTime: Infinity`) |
| P2 | perf-budget, quality Q4, security note | MINOR | polling after a 403; final claims re-read on focus | fixed |
| SEC1 | security | MINOR | no hand-over test for a claim write | fixed (test) |
| C1 | contract-keeper | MINOR | callback 422 showed nothing | fixed |
| C2 | contract-keeper | MINOR | drop-backend is at 0.12.0 (F09's parts identical) | follow-up: `contracts: sync 0.12.0` |
| S1 | spec-verifier (quality Q6 in part) | MINOR | callback errors/key and a write's 403 untested | fixed (tests); 429 > 10 s left untested (Gaps) |
| S2 | spec-verifier | MINOR | forfeited test had no number to leak | fixed |
| Q1 | quality | MINOR | an unknown-outcome key outlived the claim's status | fixed (settled by any new status) |
| Q3 | quality | MINOR | E1 tappable after a 409; notice stays across polls | fixed in part (Save blocked); notice persistence: follow-up |
| Q5 | quality | MINOR | a failed re-read after a 200 is silent until the next poll | follow-up |
| Q6 | quality | MINOR | focus logic half-tested | fixed (first screen, poll) |
| Q7 | quality | MINOR | `editing` not reset when a poll closed the form | fixed |
| Q8 | quality | MINOR | sixth copy of the UUID regex | follow-up (`isDropId()`) |

Notes: the change-phone form from G7 shows the full number in the input (plan D4: it is E1's form for the user's own
number; security accepted it). A suspended winner reads "Only the winner can see this prize" (the contract's 403 never
says which). The shared messages chunk grows ~1 kB per feature on every route (perf note).

**Not re-reviewed:** every fix in `02edba2`. Each is confirmed by its test failing without it and passing with it, then one
final `pnpm verify` (no new review round, the user's rule). The reviewers' PASS verdicts were on `5e5600c`.

## Gaps

- No E1–E3/G7 frames exported: the screens follow design-spec §4 and the approved drafts.
- The 30 s poll pausing while the page is hidden is TanStack's default (checked in its source by perf-budget), not tested.
- A 429 with `Retry-After` over 10 s on a claim write (shows "We couldn't save this", key kept) is not tested.
- The mock replays a same-key write word for word and answers 403 (not 401) without a session (its known gaps).
- Amharic `claim.*` drafts wait for the native copywriter.

## What changed

- `/claim?id=`: E1 (KYC name locked, contact phone with Ethiopian validation), E2, E3 timeline, G7, forfeited and "only
  the winner", from `GET /awards/{id}`, re-read every 30 s until delivered or forfeited.
- Writes `POST /awards/{id}/claim {contactPhone}` and `/callback`: one key per action, kept after an unknown outcome,
  settled by a new status; busy until the re-read lands; 409/403 re-read; a hand-over can't resend.
- `core-ts` `normalizeMsisdn()`; `packages/api` `awardQuery`; `packages/ui` G7 without a number and `focusTitle`;
  `claim.*` copy in en and am.
- `e2e`: 15 claim states in screens and axe; a run id in `scopeFor()` (the backlog chore that made `pnpm verify` fail
  beside `pnpm dev`).

## Deviations from the design

- E1/E3/forfeited/"only the winner" copy and layout are new (no frames, no starter copy): approved at the plan gate (Q2).
- E3's timeline has five steps (plan D2) where PRD §5.2 lists "Preparing → Out for delivery → Delivered" with a photo:
  TDD §0 #4 (claim by phone) replaces that flow and the contract has no photo.
- E2 has a "Back to drops" text link under "Change phone number" (design-spec names only the secondary button).

## Contract requests

None. A server-side `contactPhoneMasked` was declined at the plan gate (Q3).

## Follow-ups

- `contracts: sync 0.12.0` (its own PR; drop-backend moved during this task; F09's operations are unchanged).
- A shared `isDropId()` for the six copies of the UUID check (Q8).
- An inline offline line when a re-read fails after a save (Q5); clear the 409 notice once a later read shows a new
  status (Q3).
- A claim-shaped G1 skeleton (D5); a Storybook story for G7 with no number.
- The Amharic `claim.*` drafts to the copywriter (listed in `packages/i18n/README.md`).
