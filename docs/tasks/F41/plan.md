# F41 — plan (links by code only, and one busy-retry helper)

**Auto-approved** (chain and lane mode, lane A; the PM's brief, 29 Nov 2026). Lean: one panel (money, live-clock,
quality, security, contract) and one final verify.

## Understanding
Every in-app link and e2e URL names a drop by its public `code` (required since contract 0.13.23), never its internal
id. An old link already shared with `?id=` still works: the page reads the drop by its id, then replaces the URL with
its `?code=` one (or shows not-found), never a blank screen. Separately, five keyed writes each carry their own copy of
"a busy 503 resends with the same key after Retry-After"; one helper in `packages/api` replaces them, and the claim and
preferences, which don't resend a busy answer today, get it too. Verify and sign-up keep 0.13.25's own rule.

## Doc conflicts and decisions
- **The helper's rule** (contract 0.4.0 RateLimited, 0.13.22 KeyBusy, CLAUDE.md rule 5): one resend, with the same
  variables (the same key), after no answer, a short 429, or the busy 503 (`INTERNAL` + `Retry-After` ≤ 10 s, matched on
  status and code, never `detail`); a definitive answer ends the action. Limits/break and preferences keep their
  rule of no resend after no answer (`resendAfterWait`: the lost answer is the user's to resend); the claim and
  preferences gain the busy resend.
- **Not in the helper:** the bid (its own window and TOO_LATE rules, not in F41's list), the welcome consent (its own
  bound), verify and sign-up (0.13.25: never retry once the first answer arrived).
- **Lane B:** F30e owns `features/me/**` and is in its final verify. Preferences (`features/me/use-save-preference.ts`),
  the rename (`features/me/components/handle-sheet-save.ts`) and the smart button's link
  (`features/me/components/smart-button-link.tsx`) change only after F30e lands and main is merged; the resend call and
  the link only (the PM).
- **Old `?id=` links:** a valid drop id with no `?code=` → `GET /drops/{id}` → `router.replace` to the same path with
  `?code=` (other params kept, `id` dropped); 404 or a drop without a code → not-found; a failed read → the lookup error
  with Try again. The new URL is built from the path and the API's code (normalised): no open redirect.
- **V1 kept:** the unrouted V1 Detail (`features/drop/detail-screen.tsx`, `features/join/join-sheets.tsx`) and
  `useV1DropId` keep their `?id=` until they go (the backlog row); the grep test names them as the only exceptions.
  Stories (`/story/?id=`) name a story, not a drop.

## Design
- `packages/api/src/retry.ts`: `resendKeyedWrite` (the `retry` predicate) and `keyedWriteResendDelayMs` (`retryDelay`),
  exported with `busyDelayMs`; the local `busyDelayMs` copies in join, limits, Help's report and the rename go.
- `apps/miniapp/src/lib/links.ts`: `dropHref` builds `?code=` only (`null` without a code); `readDropRef` stays as the
  old-link reader. Callers that passed only an id pass the drop's code.
- `apps/miniapp/src/lib/use-drop-id.ts`: an `?id=` resolves through the drop's read and a URL replace (`resolving` meanwhile).
- `e2e/**`: every `?id=` URL becomes `?code=` (from the fixtures' codes).

## Screens and states
No new screen or copy.

## Files
`packages/api/src/{retry.ts,retry.test.ts,index.ts}`; `apps/miniapp/src/lib/{links.ts,links.test.ts,use-drop-id.ts,
use-drop-id.test.ts}`; the callers of `dropHref` with an id only (`features/drop/drop-detail.tsx`,
`features/result/result-screen.tsx`, after F30e `features/me/components/smart-button-link.tsx`); the five writes
(`features/join/use-join.ts`, `features/limits/use-limits.ts`, `features/help/use-report.ts`,
`features/claim/use-claim-writes.ts`, after F30e `features/me/{use-save-preference.ts,components/handle-sheet-save.ts}`)
and their tests; `e2e/**` (URLs); a grep test; `docs/tasks/F41/**`.

## Acceptance criteria → tests
| AC | test | how |
|---|---|---|
| 1 | `links.test.ts` "no in-app link or e2e URL builds ?id=" (a grep over `apps/miniapp/src`, `e2e`); `use-drop-id.test.ts` "an old ?id= link lands on the drop by its code" | the grep finds none outside the named V1 files; the hook replaces the URL with `?code=` |
| 2 | `retry.test.ts` (the helper); each caller's "a busy 503 resends with the same key" | same key on the resend; red then green |
| 3 | the final `pnpm verify`; the real-backend smoke (fresh numbers, when drop-backend's stack is up) | report.md |

## Risks
- **Money:** the claim's and the join's resends: same key, one resend, only after a busy or no answer (tests per caller).
- **Security:** the old-link redirect builds its URL from the path and the API's code, never from the query.
- **Merge:** lane B's F30e in `features/me/**`: those three files after it lands.

## Out of scope
The bid's and the consent's own retries; the V1 Detail; new screens or copy; the admin app.

## Sub-tasks
None.
