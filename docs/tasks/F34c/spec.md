---
id: F34c
title: "Help & support with Report a problem (split from F34b)"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
depends_on: [F34b]
lane: B # split from F34b at its plan gate (29 Nov 2026, the lead: F34b ~6 h)
backend: [B23b] # POST /support/cases served; GET /drops/{id}/me `bids` (receipts) x-implemented false
owns:
  - apps/miniapp/app/help/page.tsx
  - apps/miniapp/src/features/help/**
  - packages/i18n/src/messages/help/*
  - packages/api/src/queries/support.ts # and its test
  - packages/api/src/mocks/areas/support/**
  - apps/miniapp/src/config/fallback.ts # `support` only, if the mock needs a chat URL
  - e2e/info.spec.ts # I5's states
  - apps/miniapp/src/routes.ts # the /help row only
  - apps/miniapp/src/lib/page-messages.ts # its entry only
frames: ["F6Help"]
touches_money: true # FAQ answers about fees and refunds (money-copy.md only)
touches_live: false
touches_ui: true
touches_api: true # POST /support/cases, GET /drops/{id}/me receipts
touches_security: true # support links (https:, tel:), the report's bids, the message never echoed
---
# F34c — Help & support with Report a problem

**Design frames:** F6Help (I5)  
**Depends on:** F34b  
**Read first:** F34's spec (the parent: I5), F34b's plan (the split), F10d's spec, contract `POST /support/cases`,
`GET /drops/{id}/me` (`bids`, B23b), `Config.support`.

## Goal
A player finds an answer to a common question, or reports a problem with a drop (prefilled with the drop, the date and
their bids when the server sends them), and reaches the team by chat or phone.

## Scope
F34's scope for **I5 `/help`** as written there, with:
- question search over the FAQ; the answers about money only from money-copy.md; a log-out-everywhere answer pointing
  at Report a problem with the ACCOUNT category;
- Report a problem prefilled from `?code=`: the drop, the date, and `bidIds` from `GET /drops/{id}/me` receipts only when
  served (B23b); category (BID, PAYMENT, PRIZE, ACCOUNT, OTHER) and message per the contract; one Idempotency-Key per
  send, the same on Try again after no answer; 201 → "Sent" with `caseId`;
- 403 FORBIDDEN (suspended or closed), 422, 429 (`Retry-After`) and 503 each with their own line (F10d); 403
  CONSENT_REQUIRED goes to A1 by the app-wide rule (design-spec §6; plan D3);
- the busy key (contract 0.13.22): a 503 `INTERNAL` with `Retry-After` is sent again once with the same key after the
  wait (matched on the status and the code, never `detail`); a changed report gets a new key (plan D4);
- the FAQ's amounts from `/config`'s `defaultDrop` through `formatEtb`, never a literal (plan D2);
- `?code=` read through `normalizeDropCode` and `dropByCodeQuery`; an unknown code is a report without a drop (D5);
- Chat with us only for an `https:` `config.support.chatUrl` (hidden when null or another scheme); Call us as `tel:` +
  `config.support.phone`, only once `/config` answers (the fallback has no number; D6).

Out: the support team's side (admin); a live chat.

## Acceptance criteria
1. `help.test.tsx`: the report prefills the drop and its bids from `?code=` (receipts served, and absent); one key per
   send, the same on Try again, a new one for a changed report; the busy 503 sent again once with the same key; each
   error code shows its line; only an `https:` chat link renders; `tel:` from config once it answers; FAQ amounts from
   `defaultDrop`.
2. `e2e/info.spec.ts` `checkScreen()` en + am at 360×800: I5 default, report filled, sent, error.
3. Copy: every new line approved by the owner (the FAQ, the form, the categories, the error lines) before the merge.
4. Gate output (plan §4), with a grep showing no fee literal in `features/help/`. F10d closes with this task.
5. Contract 0.13.23 synced (the PM, 29 Nov 2026): the mock's `PUT /me/limits` and `POST /me/break` answer 409
   `FLAG_OFF` while `flags.saferPlay` is false and change nothing (a stored answer replays), with a test; nothing shows
   spend against a limit while it is off, and an old `breakUntil` never holds a join or a bid on the client.

## Notes
- **Split (29 Nov 2026, the lead's scope of F34b):** I5's copy has no source in the handoff (only the title, search,
  report, reportSub, chat, call and faqTitle) or money-copy, so it waits for the owner while F34b ships I1, I2 and I3.
- `help.reportSub` "Galaxy A17 · today · your bids attached" needs `{product} · {date}`, with "your bids attached" only
  when receipts are served.
