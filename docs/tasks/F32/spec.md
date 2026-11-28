---
id: F32
title: "Notifications inbox and claim"
status: in_progress # split into F32a (inbox) and F32b (claim) at its plan gate (28 Nov 2026, the lead: ~5–6 h, past ~4 h); todo → in_progress → planned → verifying → done | blocked
depends_on: [F30]
lane: A
backend: [B22, B23]
owns:
  - apps/miniapp/app/me/notifications/page.tsx
  - apps/miniapp/app/claim/{page.tsx,called/page.tsx,status/page.tsx}
  - apps/miniapp/src/features/notifications/**
  - apps/miniapp/src/features/claim/** # claim-view.ts and use-claim-writes.ts kept and adapted; the V1 screen deleted
  - packages/i18n/src/messages/{notifications,claimConfirm,claimCallBack,claimStatus}/*
  - packages/api/src/queries/{notifications,awards}.ts
  - packages/api/src/queries/me.ts # the Me query's refetch policy only (F30's file, same lane)
  - packages/api/src/mocks/areas/{notifications,awards}/**
  - e2e/{notifications,claim}.spec.ts
  - apps/miniapp/src/routes.ts # the /me/notifications and /claim* rows only
frames: ["V2Notifications", "V2NotificationsEmpty", "E1Confirm", "E2CallBack", "E3Status", "G7Unreachable"]
touches_money: true # true → money-reviewer (amounts in OUTBID, DROP_CANCELLED and DEMO_CREDIT items)
touches_live: false # true → live-clock-reviewer
touches_ui: true # true → design-match + a11y-i18n
touches_api: true # true → contract-keeper (GET /me/notifications, read, claim, photo-consent)
touches_security: true # true → security-reviewer (the full own number on E1/E2 only, the claim name)
---
# F32 — Notifications inbox and claim

**Design frames:** V2Notifications, V2NotificationsEmpty (H3); E1Confirm (H4), E2CallBack (H5), E3Status (H6),
G7Unreachable (States board)  
**Depends on:** F30 (Me, its query and the Notifications row)  
**Read first:** CLAUDE.md rules 2, 5, 9; docs/design/design-spec.md §2.12, §2.15; docs/v2/routes.md (H3–H6);
docs/handoff/04-screens.md H3–H6; 03-flows.md §7 and §11; 02-rules.md §11 and §14; joint plan Appendix A7 (claim,
photo consent) and A8 (inbox); `apps/miniapp/src/features/claim/claim-view.ts`.

## Goal
A player sees every alert in one inbox, each opening the right screen, with an unread count on the bell; a winner
who signed in by phone claims their prize by typing their name, follows its status and chooses whether their
delivery photo is shown.

## Scope
- **H3 `/me/notifications`** (`features/notifications/`, NotificationRow in `features/notifications/components/`):
  - BackBar + "Mark all read"; Tabs All · Unread (`?unread=true`); "Alerts on this phone: On|Off · Manage" from
    `preferences.newDropAlerts` (Manage → `/me`); cursor paging.
  - each item is rendered from `type` + `params` + `productName` + `createdAt` with our own strings (no server
    sentences): OUTBID, PRIZE_WAITING, DROP_STARTING, WINNER_ANNOUNCED, DROP_CANCELLED, DROP_POSTPONED (`startAt`,
    `previousStartAt`), CLAIM_UPDATE (`status`), DEMO_CREDIT; an icon per type, the unread dot from `readAt`.
  - tap → `POST /me/notifications/read {ids: [id]}` (not awaited) and the deep link: OUTBID → `/drop/live?code=`;
    PRIZE_WAITING → `/claim?code=`; DROP_STARTING and DROP_POSTPONED → `/drop/wait?code=` (it moves into the live
    room itself); WINNER_ANNOUNCED → `/drop/result?code=`; DROP_CANCELLED → `/me/transactions?group=REFUND`;
    CLAIM_UPDATE → `/claim/status?code=`; DEMO_CREDIT → `/me/transactions?group=TOPUP`. An unknown type renders a
    generic row that opens nothing (no button role).
  - "Mark all read" → `{all: true, upTo: <newest id loaded>}` with one Idempotency-Key per tap; the list and the
    badge refetch after the 204.
  - empty state ("No notifications yet" + **Find a drop** → `/drops`), Unread empty, loading, error, offline.
- **Bell badge:** F24's shell already shows `Me.unreadNotifications` on the bell; this task gives the Me query
  (`queries/me.ts`) `refetchOnWindowFocus` and a 60 s `refetchInterval` while signed in, and refetches it after any
  read call.
- **Claim on the kit** (`features/claim/`), the drop picked by `?code=` (→ `GET /drops/by-code/{code}` →
  `GET /awards/{dropId}`):
  - **H4 `/claim?code=`:** prize card; **Full name** TextField, empty for a phone account and typed by the winner,
    length and pattern from `config.claimName` (Ethiopic or Latin letters, spaces, `. ' -`), read-only when
    `nameEditable` is false (a phase-2 KYC name); **Phone** PhoneField prefilled with `contactPhone`; **Confirm &
    request a call** → `POST /awards/{dropId}/claim {contactPhone, recipientName}` with one key per tap (rule 5),
    the button locked until the answer. 422 NAME_REQUIRED and NAME_LOCKED show under the field; 409 INVALID_STATE
    (delivery agreed) → H6.
  - **H5 `/claim/called?code=`:** name, the full number, prize, three steps, "Calls come from"
    `config.support.callsFrom`, the PIN line, **See prize status**, and "Change name or phone" (→ H4) only while
    `detailsEditable`.
  - **H6 `/claim/status?code=`:** the timeline from `claim-view.ts` with "Claim received" at `confirmedAt`; "We
    call" shows the own mask `Me.phoneMaskedOwn`, never the full number; the toggle "Show my delivery photo in
    Recent winners" from `showDeliveryPhoto` → `PUT /awards/{dropId}/photo-consent {show}` with one key per tap,
    showing the server's value; "Change name or phone" only while `detailsEditable`; Help → `/help`.
  - **G7 unreachable** kept as today's claim-view state, on the kit.
  - the full own number appears on H4 and H5 only (rule 9).
- Mocks and queries: `getNotifications({unread, cursor})`, `markRead`, `getClaim`, `postClaim`, `putPhotoConsent`,
  with fixtures for every type and claim status.
- Delete the V1 `claim-screen.tsx` and `claim.test.tsx`; keep and adapt `claim-view.ts` and `use-claim-writes.ts`.

Out (do not build here):
- Push, buzz or inbox updates over the socket (phase 2); per-drop reminder chips (O21).
- The claim deadline and re-drop rules on screen (no frame shows them).

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. `notification-row.test.tsx`: each of the 8 types renders its own line in en and am from `params`, with no raw
   key; each opens its deep link; an unknown type has no link and no button role.
2. `notifications.test.tsx`: "Mark all read" sends `{all: true, upTo}` with the newest loaded id and one key per tap;
   the badge reads 0 after the refetch; a tap marks one item read and navigates without waiting.
3. `me-refetch.test.tsx`: the Me query refetches on focus and every 60 s (fake timers), not while signed out, and
   after a read call.
4. `notifications.spec.ts` `checkScreen()` en + am at 360×800: All with every type, Unread, empty, Unread empty,
   loading, error, offline.
5. `claim.test.tsx`: NAME_REQUIRED and NAME_LOCKED show under the name; the name follows `config.claimName`; one key
   per tap, reused after no answer; "Change name or phone" only while `detailsEditable`; the photo toggle shows the
   server's value after the PUT.
6. `claim.spec.ts` `checkScreen()` en + am: H4 empty, H4 filled, H4 name error, H4 read-only name, H5, H6 at each
   status with `confirmedAt`, photo on and off, G7, loading, error, offline; the screen check finds a full number
   only on H4 and H5.
7. Gate output (plan §4).

## Notes
- **Split (28 Nov 2026, the lead's scope):** F32a builds H3 and the bell (ACs 1–4), F32b the claim (ACs 5–6).
  Each has its own spec; this one is done when both are.
- H4's name help ("must match your telebirr account") and H6's "We call +251 …" (a full number) don't fit phase 1
  or rule 9: draft a phone-account help line and use the mask.
- A refund notification can't highlight its ledger row (no id links them); it opens the Refunds group.
- Gate: docs/v2/plan.md §4. Copy: English and Amharic in the task's own namespace; money lines only from
  docs/v2/money-copy.md (pending lines don't ship).
