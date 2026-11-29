---
id: F11b
title: "The drop scheduler: create a drop with live ladder checks"
status: todo # todo → in_progress → planned → verifying → done | blocked | superseded
depends_on: [F11a]
lane: B
owns:
  - apps/admin/** # the scheduler screen and its form
  - packages/core-ts/src/fees.ts # validateLadder to the contract's reason order
  - packages/core-ts/src/*.test.ts
  - packages/api/src/{queries,mocks}/** # the admin create operation and its mock
  - packages/i18n/src/messages/admin/*
frames: [] # no admin design: packages/ui tokens and plain tables
touches_money: true # entry fee and ladder in ETB → santim, max spend
touches_live: false
touches_ui: true
touches_api: true
touches_security: true # admin writes
---
# F11b — The drop scheduler

**Design frames:** — (no admin design; the kit and plain forms)  
**Depends on:** F11a (sign-in, shell, admin client, KeyBusy helper)  
**Read first:** CLAUDE.md; docs/tasks/F11/spec.md (the split) and F11a's report; docs/tdd.md §0/§6; docs/prd.md §9;
contracts `POST /admin/drops` (`AdminDropCreate`, LADDER_INVALID `reason`, VALIDATION `errors[].loc`, 503 KeyBusy),
`GET /config` `defaultDrop`; `contracts/golden/ladder_validation_cases.csv`; `packages/core-ts/src/fees.ts`.

## Goal
An ADMIN or OPS admin creates a DRAFT drop from `GET /config`'s `defaultDrop`, sees a ladder or entry-fee mistake as
they type (the same `reason` the server would return), and lands on the drops list with the new DRAFT, ready to
publish (F11a).

## Scope
- The create form: product id (a UUID field: no product list route), start and registration times (Africa/Addis_Ababa
  on screen, RFC 3339 UTC sent), entry fee and the fee ladder in whole ETB (sent as santim), phases and the other
  required fields from `defaultDrop`; `maxDurationS` and `minRegistrations` sent while the contract still requires
  them (B26b, B25: follow `implemented.gen.ts`).
- Live `validateLadder` from `packages/core-ts`, fixed to the contract's reason order (NOT_WHOLE_ETB first, then the
  pairs in order, each pair checked for a decrease before its step); a golden-style case for the order in core-ts'
  own tests (`contracts/golden/` stays as synced).
- The server's 422s mapped to fields (`errors[].loc`), its `detail` shown (the owner, 29 Nov); one Idempotency-Key per
  create, kept through 503 and a 401 re-sign-in.
- Break-even: only as the owner decides at this part's plan (the PM asks).

Out (do not build here):
- Publishing (F11a), postpone (B25), the lifecycle commands (F11c), a product list or upload (no route).

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. Invalid ladders are blocked client-side with the same codes the backend returns (F11's AC 1): core-ts passes
   `ladder_validation_cases.csv` and the new order cases ([2, 5, 4] ETB → STEP_ABOVE_1_7X; a 250-santim fee →
   NOT_WHOLE_ETB).
2. A valid form sends one `POST /admin/drops` with whole santim, and a retry after 503 or a re-sign-in reuses its key.
3. A server 422 shows on its field (or the form) with the server's `detail`; nothing is lost from the form.
4. SUPPORT and FINANCE/COMPLIANCE don't see the create entry; a 403 shows the role page.

## Notes
- Split from F11 (the PM, 29 Nov 2026). The PM asks the owner about break-even before this part's plan.
