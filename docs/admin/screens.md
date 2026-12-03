# Admin app (V14 / F11): screens and the API calls each needs — DRAFT

> **On hold (the owner, 3 Dec 2026): "do not worry about the admin for now, i will provide you the UI design and you will
> plan after it".** This is only the contract mapping drafted before that. The plan, the screens and the tasks wait for
> the owner's design. Nothing here is sent to drop-backend or split into tasks.

The owner first said "Plan now, build after" (3 Dec 2026), then put admin on hold until their UI design.

- **Contract:** drop-backend 0.13.34 as synced here; B26c (admin create with phase kinds, likely 0.13.36) is coming.
- **Design:** none yet. F11 says `packages/ui` plus plain tables. The admin app is a normal Next.js server build, behind
  the VPN (CLAUDE.md).
- **Auth:** `adminBearer`, an ES256 JWT with a `role` claim (ADMIN, OPS, FINANCE, SUPPORT, COMPLIANCE), ≤ 1 h. In dev
  it comes from `make admin-token ROLE=…`. In staging and production it comes from the admin identity proxy (ADR-010),
  which doesn't exist yet, so the hosted console is a later hosting task (drop-backend's PM, 3 Dec 2026).
- **Addresses:** `/admin/*` on the admin address (dev: `http://localhost:8000/v1`); `/config`, `/drops/*` and `/live`
  on the public one.

## Screens

| # | Screen | Roles | API calls | Notes |
|---|---|---|---|---|
| A0 | **Sign in** (paste an admin token; dev only until the identity proxy) | all | none to log in; the first screen's call checks the token (401 → back here; 403 → "your role can't see this") | the role from the token's `role` claim drives the nav; the token stays in memory only, never storage |
| A1 | **Drops** (list, filters by status, pending approvals) | ADMIN, OPS, FINANCE, COMPLIANCE | `GET /admin/drops` (with `pendingApprovals`) | read-only for FINANCE and COMPLIANCE |
| A2 | **New drop** (product, start, entry, ladder, phases, then publish) | ADMIN, OPS | `GET /admin/products` (picker), `GET /config` (`defaultDrop` terms), `POST /admin/drops` (Idempotency-Key), `POST /admin/drops/{id}/publish` | `validateLadder` from `core-ts` live, with the server's error codes; start ≥ 15 min ahead (B25a); **B26c changes the create body (phase kinds, no hard stop): build against 0.13.36** |
| A3 | **A drop** (its terms, status, counts, the actions) | ADMIN, OPS (actions); FINANCE, COMPLIANCE (read) | `GET /admin/drops` (its row); `GET /drops/{id}` (public detail); actions: `POST /admin/drops/{id}/{pause\|resume\|cancel}`, `POST /admin/drops/{id}/postpone` | pause, resume, cancel and postpone need **two different admins**: one requests, another approves (A4). **Gap: no admin read of one drop's live state** (see below) |
| A4 | **Approvals** (actions waiting for a second admin) | ADMIN, OPS | `GET /admin/drops` (`pendingApprovals`); approve = the same action call by a different admin | the requester can't approve their own |
| A5 | **Products** (list, add) | ADMIN, OPS (add); FINANCE, COMPLIANCE (list) | `GET /admin/products`, `POST /admin/products` (Idempotency-Key) | image URL host must be in `PRODUCT_IMAGE_HOSTS` (and our `DROP_IMAGE_ORIGINS`: the two lists change together). **Gap: edit a product** |
| A6 | **Call desk** (claims queue, attempts, status) | OPS, SUPPORT (PATCH: OPS) | `GET /admin/claims`, `POST /admin/claims/{dropId}/attempts`, `PATCH /admin/claims/{dropId}` | rows carry contact phones: hidden from ADMIN, FINANCE, COMPLIANCE (403) |
| A7 | **Users** (search, test credit, end sessions) | OPS, FINANCE (search, credit); SUPPORT, OPS (revoke) | `POST /admin/users/search`, `POST /admin/users/{id}/test-credit`, `POST /admin/users/{id}/sessions/revoke` | test credit is demo money only (staging). **Gap: a user's detail (balance, drops), suspend** |
| A8 | **Support cases** | SUPPORT, OPS | `GET /admin/support/cases` | **Gap: change a case's status or reply** (if wanted) |
| A9 | **Reports** (a drop's report, the monthly drop rows CSV, the monthly compliance CSV) | ADMIN, OPS, FINANCE, COMPLIANCE (compliance CSV: ADMIN, FINANCE, COMPLIANCE) | `GET /admin/reports/drops/{id}`, `GET /admin/reports/drops`, `GET /admin/reports/compliance` | CSVs downloaded as files |

## Gaps (not in the contract; each would be a contract request; the owner picks)

Proposed by the PM. Items 1–2 matter most for running live drops safely.
1. **A drop's live view for admins:** `GET /admin/drops/{id}` with the live fields (status, deadline, phase, bids,
   registered, leader), or an admin `sub` on the gateway (today's socket needs a player's session). Without it the console
   can't watch a live drop it may need to pause.
2. **Edit or delete a draft drop** (before publish): today a mistake means a new drop.
3. Edit a product.
4. A user's detail page (balance, drops, claims) and suspend.
5. Support case status or reply.
6. An audit-log view (who requested and approved what).
7. Excluding a player (self-exclusion is parked with safer play).
8. Feature flags view (F11's old scope: two approvals and a clearance ref). Today flags change through drop-backend's
   settings.

## Build order (tasks, after the mini-app queue)
F11a (the shell, A0) → F11b (products, A5) → F11c (drops, create and publish, A1–A2, on 0.13.36) → F11d (drop actions and
approvals, A3–A4) → F11e (call desk, A6) → F11f (users and support, A7–A8) → F11g (reports, A9). Live monitor: after
gap 1 lands.
