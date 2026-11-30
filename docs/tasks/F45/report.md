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
| smoke, full | `make seed-drop`, then `DROP_PORT_BASE=4173 pnpm smoke` (drop-backend main 3b4d352, DEV_TLS=1) | PASS: 21 passed, 2 skipped (5.3 min). The two new rows and F29b on `wss:` tickets passed. Skipped by their existing conditions: the cancel step (no `SMOKE_ADMIN_TOKENS` minted) and F32b (no Seed_05 award on the first page of winners) |
| lint + format (the smoke) | `eslint e2e/live-backend.smoke.ts`, `prettier --check` | PASS |
| unit + lint + types + golden + i18n | `pnpm check` | PASS (miniapp 1,848, packages 248, practice 137) |
| live build | `pnpm build` | PASS |
| size | `pnpm size` | PASS, the largest route 284.72 kB of 290 (no app code changed) |
| final | `pnpm verify` | (after review) |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | done | DEMO_CREDIT: red alone with a wrong amount (the server said 100,000), then green in the full run ("signed up Smoke55015…: one TEST_CREDIT entry, one DEMO_CREDIT row"). CLAIM_UPDATE: none before the claim, exactly one after, in the full run ("won DR-BCAJB and claimed it in the app: DETAILS_CONFIRMED, H5 and H6 shown, one CLAIM_UPDATE row") (plan D6) |
| 2 | pending | the final `pnpm verify`; the panel |

## Tests proven
| test | how it went red |
|---|---|
| "F33: a new phone account signs up…" (the DEMO_CREDIT row) | the expected amount + 1 santim: drop-backend's row (100,000) failed it |
| "F12e: the live drop closes… the account won…" (the CLAIM_UPDATE row) | within the run: no row before the claim (asserted), one after (plan D6) |

## Review findings
(after the panel)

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
