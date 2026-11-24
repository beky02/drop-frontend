---
id: F10b
title: "Split from F10: How it works, Fairness and Help"
status: verifying # todo → in_progress → planned → verifying → done | blocked
depends_on: [F10a]
frames: ["F3", "F4", "F6"]
touches_money: false # true → money-reviewer (the rules' amounts come from a drop or the API, never literals)
touches_live: false # true → live-clock-reviewer
touches_ui: true # true → design-match + a11y-i18n
touches_api: true # true → contract-keeper (POST /support/cases, the public log and daily hash links)
touches_security: true # true → security-reviewer (links built from data, the support message)
---
# F10b — How it works, Fairness and Help

**Design frames:** F3, F4, F6 (not exported: design-spec §4, PRD §4.1, §5.3 S8–S9 and §7.1 are the reference)  
**Depends on:** F10a (Settings links to these pages)  
**Read first:** CLAUDE.md, docs/design/design-spec.md §4/§7, PRD §4.1, §5.3 S8–S9, §7.1, docs/tdd.md §8.1,
contracts/ operations: `POST /support/cases`, `GET /public/drops/{dropId}/log.csv`, `GET /public/hash/daily/{date}`,
`GET /drops/{dropId}/bids`; `docs/tasks/F10/spec.md` (the parent)

## Goal
A user can read how a drop works (entry, bids, the clock), why it is fair (the no-house-bidding pledge, how the
winner is decided, the public bid log and the daily hash), and get help: an FAQ, how to reach support, and "Report a
problem" that sends a case with the drop and the user's own bid receipts.

## Scope
- **First: `contracts: sync 0.12.0`** as its own PR (drop-backend's B11 changes `POST /support/cases` — exact body,
  `bidIds` ≤ 10 of the caller's own, 201 `{caseId, createdAt}`, 403/422/429/503 — and the log CSV and daily hash).
- `/settings/how` (F3), `/settings/fairness` (F4: pledge, log CSV link per drop, daily hash, the final hash and a
  bid-log page from F08a's backlog row), `/settings/help` (F6: FAQ + `POST /support/cases` with one key per send).
- Copy for F3, F4 and F6 has no design source: draft it and get the English approved at the plan gate.

## Acceptance criteria
AC 1 and F6 moved to **F10d** at the plan gate (24 Nov 2026, plan D1); F10b proves AC 2 and AC 3 for F3 and F4.
1. *(F10d)* "Report a problem" from a drop prefills the drop and the user's bid receipts, sends one idempotency key per send
   (the same on Try again), and shows the server's answer.
2. The fairness page links to the drop's log CSV and the day's hash from the API, never a URL from the phone.
3. Frames F3, F4 and F6 match (am/en).

## Notes
- Split from F10 on 24 Nov 2026 (F10a's plan).
- `contracts: sync 0.12.0` was done on 24 Nov 2026 (branch `contracts/sync-0.12.0`). F10b's plan reads the 0.12.0
  changelog for the support case and the public reads. It must also reproduce every row of the new
  `golden/daily_root_cases.csv` before the fairness page checks a root (the mock's daily root already follows the
  formula), and link `contracts/README.md`'s two verifier commands, telling people to pass `--final`.
- **Split again at the plan gate (24 Nov 2026):** F10b = F3 + F4; **F10d** = F6 Help and Report a problem
  (`docs/tasks/F10d/spec.md`). The caller's bid receipts and a cancelled drop's end: contract request 017.
