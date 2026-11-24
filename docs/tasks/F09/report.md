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

Final `pnpm verify` (`e72f3a3`): exit 0 — Vitest: ui 474, miniapp 898, root 118 (+ the other packages); Playwright
330 + 2 + 244 passed, 0 flaky, 0 retries.

Size-limit (first load, gzipped, budget 300 kB): `/claim` **259.86 kB** (the placeholder was ~247 kB) · `/` 260.32 ·
`/drop` 268.55 · `/drop/live` 269.65 · `/drop/result` 260.53 · `/drop/wait` 260.69 · `/welcome` 251.11 · placeholders
247.13–247.16.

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
