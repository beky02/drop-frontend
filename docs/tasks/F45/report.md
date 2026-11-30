# F45 report: the inbox's CLAIM_UPDATE and DEMO_CREDIT rows on the real server

## Review brief
- **What:** `e2e/live-backend.smoke.ts` only; no app code, no sync, no mock change (plan D1).
  - **The sign-up step (F33):** `GET /me/notifications` holds one DEMO_CREDIT row: the ledger's TEST_CREDIT amount, no
    drop, unread. Home's bell says "Notifications, 1 new". H3's row is written from its params, and its link opens H2
    with the Demo money entry.
  - **The win step (F12e):** no CLAIM_UPDATE row for the prize before the claim. After the claim, and its replay with
    the same key, exactly one: the claim's status, the drop's code and product, unread. The unread count rose by
    exactly the newly unread rows, this one among them. Home's bell, read afresh, says the server's count. H3's row
    opens H6, which reads `GET /awards/{dropId}`.
  - **F29b on drop-backend's DEV_TLS=1 stack (D2):** it waits for the app's second `POST /live/ticket` instead of a
    console line only a `ws:` ticket logs, so the serial run goes on. No CA is trusted (F44).
  - **F32b (D3):** skips on the seed winner's daily code cap (429) instead of failing the chain.
- **Where the risk is:**
  - Money: DEMO_CREDIT's amount comes from the server and is checked against the ledger.
  - Live: F29b's wait must still prove "no clock without a socket".
  - The smoke's own robustness: other rows can land around the claim (the unread accounting).
- **Decisions:** auto-approved plan (D1–D7). The PM was told D2, D7 and the `owns` change.
- **Not done:** the sync and the mock's handlers (F46); the room over wss (F44); an instant bell after a claim.

## Automated gate
| check | command | result |
|---|---|---|
| smoke, red | `DROP_PORT_BASE=4173 pnpm smoke -g "F33: a new phone account"` with the amount + 1 | FAIL as meant: expected 100001, the server's row said 100000 |
| smoke, red (H2's entry, after review) | `… -g "F33: a new phone account"` with the credit + 1 ETB | FAIL as meant: H2 showed "+ETB 1,000" (the bell and H3 checks passed before it) |
| smoke, full | `make seed-drop`, then `DROP_PORT_BASE=4173 pnpm smoke` (drop-backend main 3b4d352, DEV_TLS=1) | PASS: 21 passed, 2 skipped (5.3 min). The two new rows and F29b on `wss:` tickets passed. Skipped by their existing conditions: the cancel step (no `SMOKE_ADMIN_TOKENS` minted) and F32b (no Seed_05 award on the first page of winners) |
| smoke, full after review | `make seed-drop`, then `DROP_PORT_BASE=4173 pnpm smoke` at d0c893f | PASS: 21 passed, 2 skipped by the same conditions (5.4 min): "one DEMO_CREDIT row", "won DR-WW009 and claimed it…: one CLAIM_UPDATE row" |
| lint + format (the smoke) | `eslint e2e/live-backend.smoke.ts`, `prettier --check` | PASS |
| unit + lint + types + golden + i18n | `pnpm check` | PASS (miniapp 1,848, packages 248, practice 137) |
| live build | `pnpm build` | PASS |
| size | `pnpm size` | PASS, the largest route 284.72 kB of 290 (no app code changed) |
| final | `pnpm verify` (under the lock, after merging main f2dc5f4 with F46's 0.13.28 sync) | PASS: e2e live 67, static 951, dev 2 (none failed or flaky); unit miniapp 1,856, api 1,691, packages 248; build; size, the largest route 284.71 kB |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | done | DEMO_CREDIT: red alone with a wrong amount (the server said 100,000), then green in the full run ("signed up Smoke55015…: one TEST_CREDIT entry, one DEMO_CREDIT row"). CLAIM_UPDATE: none before the claim, exactly one after, in the full run ("won DR-BCAJB and claimed it in the app: DETAILS_CONFIRMED, H5 and H6 shown, one CLAIM_UPDATE row") (plan D6) |
| 2 | done | the final `pnpm verify` green; the panel (spec, quality, money, contract-keeper, live-clock) all PASS, no BLOCKER or MAJOR; every MINOR fixed (Review findings) |

## Tests proven
| test | how it went red |
|---|---|
| "F33: a new phone account signs up…" (the DEMO_CREDIT row) | the expected amount + 1 santim: drop-backend's row (100,000) failed it |
| "F12e: the live drop closes… the account won…" (the CLAIM_UPDATE row) | within the run: no row before the claim (asserted), one after (plan D6) |
| the same F33 step, H2's entry (money M1) | the expected credit + 1 ETB: H2 showed "+ETB 1,000" |

## Review findings
Five reviewers (spec, quality, money, contract-keeper, live-clock): all PASS, no BLOCKER or MAJOR.

| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| C1 / Q1 | contract, quality | MINOR | the bell compared with a separate `GET /me` read (a worker notice between two reads) | fixed in d0c893f: Home's own `/me` answer, at least the after-claim count |
| L1 / C4 / Q6 | live-clock, contract, quality | MINOR | F29b counted refused ticket calls (401, 429, 503) | fixed in d0c893f: 200 tickets only |
| L4 / Q6 | live-clock, quality | NOTE | a trusted dev CA makes F29b fail with a message blaming the app | fixed in d0c893f: the message names the certificate (F44) |
| S1 / L2 / Q3 | spec, live-clock, quality | MINOR | the four "ws: tickets" comments not updated as D2 promised | fixed in d0c893f |
| C5 | contract | NOTE | the smoke needs drop-backend 0.13.27+; the header said 0.13.5 | fixed in d0c893f (header); drop-backend main serves 0.13.28 |
| Q2 | quality | MINOR | F32b skipped on any 429, under a "daily cap" reason | fixed in d0c893f: RATE_LIMITED only, with Retry-After; an options object |
| Q4 / M2 | quality, money | MINOR | `lineOf`'s no-break-space reason was wrong; a string `hasText` folds spaces | fixed in d0c893f: removed |
| Q5 | quality | MINOR | a hand-written `InboxRow` | fixed in d0c893f: `Schemas["Notification"]` |
| M1 / Q8 | money, quality | MINOR | H2 checked the "Demo money" label, not the entry's amount | fixed in d0c893f: the row reads "+ETB 1,000" (proven red with +1 ETB) |

Notes (no decision needed):
- L3 (live-clock): the placeholder is checked at one moment after the second ticket; a fallback starting seconds later
  wouldn't be seen (the old wait had the same limit). F44 rewrites this step.
- C2 (contract): DEMO_CREDIT unread isn't written in 0.13.27's text for that type; the smoke keeps asserting it (D7).
- C3: the smoke imports the generated types now (Q5).
- S2, S3 (spec): CLAIM_UPDATE's red is the in-run before/after (D6); D3's skip read, not run.
- Q7 (quality): the unread accounting holds on row ids; OUTBID's in-place updates counted.

## Gaps
- The smoke isn't in `pnpm verify` (it needs drop-backend running); its runs are recorded above.
- D3's 429 skip didn't fire in this run (F32b skipped earlier, on no seeded award): it's read, not run.
- The cancel step wasn't run (no admin tokens minted): untouched by this task.

## Follow-ups (for the PM's backlog)
- The mock's handlers write DEMO_CREDIT at sign-up and CLAIM_UPDATE on a claim's change, as the server does (after
  F46, which owns the mocks).
- An instant bell after the user's own claim (today: the 60 s poll or coming back; B22f promises only "refetching
  shows it").

## Contract requests
None.
