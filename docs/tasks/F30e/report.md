# F30e report: Me on the real backend (sync contract 0.13.26)

## Review brief
- **Sync:** `contracts/` 0.13.25 → 0.13.26 (f66f06e): Me's four fields required, the preferences 403 its own.
- **Mock (`packages/api/src/mocks/areas/me`):** `GET /me` derives `pendingClaim` from the claims (waiting on the winner
  first, then the oldest won) and serves `handleChangeableAt` never in the past; `PATCH /me/preferences` checks the
  body (422) before the consent, and an opt-out only passes without it (plan D3, D4).
- **App:** the own mask only (`phoneMaskedOwn`: Me's card, the wallet; rule 9); the smart button by the claim's status
  and Me's badge only while it waits on the winner (D1, approved by the owner as written); the rename sheet's "allowed
  now" judged on the server's clock (GET /me's `X-Server-Time`, D2 after review Q1); the tolerance of a Me without the
  four fields retired.
- **The mock's sample user (D5, the PM's call after review C4):** a phone account (SMS, no KYC name): the sample claim
  is nameless and typed; the telebirr variant only in the phase-2 cases (claim.test, awards handlers.test, `e2e/claim.ts`).
- **Risk:** rule 9 (the own mask), the claim's ranking, the rename sheet's clock; the locale tests now give the server
  its consent.
- **Not done:** B22e/B22f's fields.

## Tests proven
| test | what was broken |
|---|---|
| mock "Me on 0.13.26" (6) | the consent check dropped; the consent checked before the body; no waiting-on-winner first; the static `pendingClaim` (2 red) |
| me.test "the claim %s: its line, the product, the badge as the owner set it" (4 groups, every status) | the badge for every status (the 2 DROP groups red); the delivery read as the call; the call-back read as confirm |
| me.test "never the 2-digit mask …" (and the card) | the public mask on the card (2 red) |
| wallet.test "the own number's mask, never the 2-digit one" | the public mask in the wallet (3 red) |
| handle-sheet.test "allowed now is the time of the answer, judged on the server's clock: a phone 3 hours behind …" (review Q1) | the phone's clock deciding: red |
| mock "the one waiting on the winner comes first, then the oldest won" (review Q2, Q3) | no sort (2 red); the claim's deadline taken as when it was won: red |
| me.test "a claim status this app wasn't synced to …" (review Q6) | no default: Me broken, red |

## Automated gate
| check | result |
|---|---|
| `pnpm check` | PASS |
| e2e (static mock build): me, wallet, home, acceptance | PASS 119 before the review fixes |
| final `pnpm verify` before the sample-user change (main 9b7d5f1 merged, under the lock) | PASS at 66bd2a7: check, build, size, live 31, static 911 + 1 flaky (F40's back.spec signed-out deep link: the code typed before A3 drew, `Received: "/login/code/"`; it passed on retry; the test now waits for A3: 72/72 on three repeats), dev 2 |
| e2e (static mock build) after the sample-user change: claim, me, acceptance, wallet | PASS 130 |
| **final `pnpm verify`** (main 320d419 merged, the sample a phone account, under the lock) | **PASS** at 3e16b5b: check, build, size (every route under 290 KB, the largest 283.97 kB), live 31, static 912, dev 2; no flake |
| **real-backend smoke** (`make seed-drop`, `DROP_PORT_BASE=4173 pnpm smoke --grep-invert F32b`, drop-backend 0.13.26) | **PASS 19** at 3e16b5b (a fresh number; F32b left out): "Me shows +251 9•• ••• 115 and \"Verified by SMS\" from drop-backend"; F30c's rename in the sheet on the server's clock; F34a's wallet step with the required fields |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | MET | the sync commit f66f06e: 0.13.25 → 0.13.26 only (contract-keeper: byte-identical to drop-backend's); `pnpm check` |
| 2 | MET | mock "Me on 0.13.26" (8), me.test (the 4 status groups, the own mask, an unknown status), wallet.test, handle-sheet.test, smart-button.test, each proven red; `e2e/me.spec.ts` `me-claim-calling` en + am through `checkScreen()` with the other Me states |
| 3 | MET | "F30e: Me on drop-backend": the fresh phone account's own mask and "Verified by SMS" on Me, GET /me's four fields, no full number on the page |
| 4 | MET | the final `pnpm verify` at 3e16b5b (live 31, static 912, dev 2) |

## Screens
`e2e/screenshots/me-claim-calling-{en,am}.png` (360×800): the claim waiting on DROP reads "Our team will call you"
with the product, no badge on My wins; the card shows the own mask and "Verified by SMS". The other Me states are
unchanged and pass `checkScreen()`.

## Review findings
| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| Q1 | quality | MAJOR | the rename sheet compared the server's "allowed now" with this phone's clock (no offset on Me): a phone 20 min to hours behind showed a block the server lifted | fixed in 7c20ef4: GET /me read with its `X-Server-Time`, the server's clock through core-ts; test with a phone 3 hours behind, red then green |
| S1 | spec | MAJOR | AC 3's smoke not yet run | run after the final verify (the smoke row) |
| Q2 / note | quality, contract | MINOR | the ranking test passed on insertion order; no case of two waiting on the winner | fixed: the later-inserted claim is the older; a two-waiting-on-the-winner case; red without the sort |
| Q3 | quality | MINOR | without a result, a claim ranked as won 14 days later (its deadline) | fixed: the claim window's start |
| Q4 | quality | MINOR | the stored `db.me.pendingClaim` was dead state, writable without effect | fixed: the stored Me has none (`StoredMe`); writing it fails typecheck |
| Q5 | quality | MINOR | the lost-rename test asserted under a condition | fixed: the exact line |
| Q6 | quality | MINOR | an unknown claim status broke Me | fixed: the claim's own line; test red then green |
| Q7 | quality | MINOR | a claim waiting on DROP over an outbid live drop not pinned | fixed: pinned (claim first, as the approved button keeps); the PM may revisit |
| SEC1 | security | MINOR | the smoke didn't check Me's page for a full number | fixed: the page's text, spaced or local form |
| S2 | spec | MINOR | the smoke's wallet step tolerated a Me without the fields | fixed: required, asserted |
| C2 | contract | MINOR | the forced 429's comment | fixed: the scenario answers ahead of every check |
| C3 | contract | MINOR | the sync test didn't pin the pendings | fixed: no B22d pending, `Preferences` B22e |
| S5 | spec | MINOR | auth handlers and ws-types not listed outside owns | fixed (plan) |
| C1 | contract | MINOR | the mock replays a reused key before the body and the consent (the server checks it last) | follow-up (shared `respond.ts`, older) |
| C4 | contract | MINOR | the sample user is SMS with a KYC name (0.13.26: SMS = made by phone) | fixed (the PM's call, plan D5): a phone account, SMS with no KYC name; the tests that leaned on the name type it or confirm under it; the telebirr variant only in the phase-2 cases |
| S3 | spec | MINOR | the opt-outs can't be reached before A1 (the gate) | settled by the owner via the PM (29 Nov 2026): keep the terms screen first, no gate change (plan D3) |
| S4 | spec | MINOR | money-copy.md didn't hold the approval | the PM recorded it on main (4f28b3a), merged here |
| S6 | spec | MINOR | the README row; the report's sections | the README is the PM's (lane mode); sections added here |
| S7 | spec | MINOR | the 10-minute allowance | gone with Q1's fix |

Notes: the extra `GET /me` is read only while the rename sheet is open (under `/me`'s key). No fix was re-reviewed (one
pass).

## Gaps
- The final verify had one flaky test, outside this task's code: F40's `e2e/back.spec.ts` signed-out deep link typed the
  code before A3 drew (`Received: "/login/code/"`); it passed on retry. Fixed here (it waits for A3; `e2e/back.spec.ts`
  is outside `owns`, F40's), 72/72 on three repeats; the full verify wasn't re-run for a test-only change.
- The mock has no `/me/*` rate limit: 403 before 429 isn't provable there (the server's order; the scenario forces a 429).

## What changed
- Contract 0.13.26 synced (Me's four fields, the opt-outs without consent).
- Me and the wallet show only the own number's mask; the smart button names a claim by its status (the owner's lines);
  the rename sheet judges the 30-day rule on the server's clock.
- The mock serves the four fields as the server does (the claim derived from the claims) and the preferences' new order.
- The mock's sample user is a phone account, as every phase-1 account is: SMS, no telebirr KYC name, so its claim's
  name is typed (the PM's call).

## Contract requests
None.

## Follow-ups (for the backlog)
- The mock's reused-key check comes before the body and the consent (`respond.ts`'s `serve()`, shared and older); the
  server checks the key last (C1).
- The sample identity's leftovers: `e2e/acceptance.spec.ts` still sets `me.displayName = null` before its claim
  (now the default, harmless; F36's file, left as it is); the KYC name is only reachable by setting it in a test until
  phase 2's telebirr login lands.
