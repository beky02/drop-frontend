// Generated from contracts/openapi.yaml and contracts/ws-events.schema.json (contract VERSION 0.13.2) by `pnpm contract:sync`.
// Do not edit: change the contract in drop-backend, then sync (contracts/SYNC.md).

/**
 * What the real server hasn't built yet, from the contract's `x-implemented: false` + `x-task` and
 * `x-unimplemented-values` marks (drop-backend's tools/contract_marks.py): key → the task that builds it.
 * A key that isn't listed is built. One table per kind, so a WS message and a WS property never collide.
 */
export const NOT_IMPLEMENTED = {
  /** An operation: `GET /drops/{dropId}/bids`. */
  operations: {
    "GET /drops/by-code/{code}": "B19",
    "GET /handles/check": "B16",
    "GET /handles/suggest": "B16",
    "GET /me/drops": "B22",
    "GET /me/notifications": "B22",
    "GET /winners": "B23",
    "PATCH /me/handle": "B16",
    "POST /admin/drops/{dropId}/postpone": "B25",
    "POST /admin/users/search": "B16a",
    "POST /admin/users/{userId}/sessions/revoke": "B16",
    "POST /admin/users/{userId}/test-credit": "B16a",
    "POST /auth/logout": "B16",
    "POST /auth/otp/request": "B16",
    "POST /auth/otp/verify": "B16",
    "POST /auth/signup": "B16",
    "POST /me/notifications/read": "B22",
    "PUT /awards/{dropId}/photo-consent": "B23",
  },
  /** A response: `GET /drops/{dropId}/bids 401`, or a component one: `#/components/responses/Name`. */
  responses: {
    "GET /drops/{dropId}/bids 401": "B21",
    "GET /drops/{dropId}/bids 403": "B21",
    "GET /public/drops/{dropId}/log.csv 409": "B21",
    "POST /me/break 409": "B20",
    "PUT /me/limits 409": "B20",
  },
  /** A request body: `POST /drops/{dropId}/registrations body`. */
  requestBodies: {
    "POST /drops/{dropId}/registrations body": "B20",
  },
  /**
   * A parameter: `GET /drops/{dropId}/bids?order` (query), `… path:dropId`, `… header:Name`, `… cookie:name`;
   * a path-level one under each operation of its path that isn't marked and doesn't declare its own.
   */
  parameters: {
    "GET /drops/{dropId}/bids?beforeSeq": "B19",
    "GET /drops/{dropId}/bids?order": "B19",
    "GET /wallet/ledger?group": "B24",
    "GET /wallet/ledger?q": "B24",
  },
  /** A whole schema: `ProductCategory` (an OpenAPI `$defs` entry: `Schema/$defs/Name`). */
  schemas: {
    MyBidReceipt: "B23",
    MyDropRow: "B22",
    Notification: "B22",
    OtpVerifyResult: "B16",
    ProductCategory: "B19",
    Winner: "B23",
  },
  /**
   * A property, at any depth: `DropSummary.code`, `DropSummary.product.imageSmall`, `Schema.list[].field`,
   * `POST /awards/{dropId}/claim body.recipientName`, `GET /path 200.field`.
   */
  properties: {
    "AdminApproval.startAt": "B25",
    "AdminDropRow.postponedFromStartAt": "B25",
    "Claim.confirmedAt": "B23",
    "Claim.detailsEditable": "B23",
    "Claim.nameEditable": "B23",
    "Claim.showDeliveryPhoto": "B23",
    "DropResult.bidderCount": "B19",
    "DropResult.code": "B19",
    "DropResult.endedAt": "B19",
    "DropResult.winnerBidsUsed": "B19",
    "DropResult.winnerPhoneMask": "B19",
    "DropResult.winnerSpentSantim": "B19",
    "DropResult.winningBid": "B19",
    "DropSummary.code": "B19",
    "DropSummary.joinOpen": "B20",
    "DropSummary.postponedFromStartAt": "B25",
    "DropSummary.product.category": "B19",
    "DropSummary.product.imageMedium": "B19",
    "DropSummary.product.imageSmall": "B19",
    "DropSummary.product.referencePriceSantim": "B19",
    "LedgerEntry.bidNumber": "B24",
    "LedgerEntry.dropCode": "B24",
    "LedgerEntry.group": "B24",
    "LedgerEntry.productName": "B24",
    "LedgerEntry.reference": "B24",
    "Me.entryFeeAcknowledged": "B20",
    "Me.handleChangeableAt": "B22",
    "Me.onboarding": "B22",
    "Me.pendingClaim": "B22",
    "Me.phoneMaskedOwn": "B22",
    "Me.stats": "B22",
    "Me.unreadNotifications": "B22",
    "Me.verification": "B22",
    "MyDropState.bids": "B23",
    "MyDropState.maxBids": "B20",
    "PATCH /admin/claims/{dropId} body.publicPhotoUrl": "B23",
    "POST /awards/{dropId}/claim body.recipientName": "B23",
    "Phase.kind": "B26",
    "Preferences.homeChecklistHidden": "B22",
    "PreferencesPatch.homeChecklistHidden": "B22",
    "Problem.lockedUntil": "B16",
    "Problem.nextChangeAt": "B16",
    "Problem.triesLeft": "B16",
    "Product.category": "B19",
    "Product.imageMedium": "B19",
    "Product.imageSmall": "B19",
  },
  /**
   * An enum value (`x-unimplemented-values`): `ErrorCode.ENTRY_FEE_ACK_REQUIRED`, `Problem.reason.TOO_SHORT`,
   * `GET /wallet/ledger?group.VALUE`.
   */
  values: {
    "AdminApproval.action.postpone": "B25",
    "ErrorCode.CHANNEL_UNAVAILABLE": "B16",
    "ErrorCode.CODE_EXPIRED": "B16",
    "ErrorCode.ENTRY_FEE_ACK_REQUIRED": "B20",
    "ErrorCode.HANDLE_CHANGE_TOO_SOON": "B16",
    "ErrorCode.HANDLE_INVALID": "B16",
    "ErrorCode.HANDLE_LOCKED_LIVE": "B16",
    "ErrorCode.HANDLE_TAKEN": "B16",
    "ErrorCode.INVALID_CODE": "B16",
    "ErrorCode.NAME_LOCKED": "B23",
    "ErrorCode.NAME_REQUIRED": "B23",
    "ErrorCode.OTP_LOCKED": "B16",
    "ErrorCode.SIGNUP_TOKEN_INVALID": "B16",
    "Problem.reason.BAD_CHARACTERS": "B16",
    "Problem.reason.MIXED_SCRIPTS": "B16",
    "Problem.reason.NOT_ALLOWED": "B16",
    "Problem.reason.PHONE_INVALID": "B16",
    "Problem.reason.TOO_LONG": "B16",
    "Problem.reason.TOO_SHORT": "B16",
  },
  /** A WS message, by its `type`: `ws:lobby`, `ws:lobby.tick`. */
  wsMessages: {
    "ws:lobby": "B21",
    "ws:lobby.tick": "B21",
  },
  /** A WS `$defs` entry that isn't a message: `ws:lobbyFields`. */
  wsDefs: {
    "ws:lobbyFields": "B21",
  },
  /** A WS property: `ws:snapshot.maxBids`, `ws:snapshot.phase.kind`. */
  wsProperties: {
    "ws:paused.pausedAt": "B21",
    "ws:paused.remainingMs": "B21",
    "ws:phase.kind": "B26",
    "ws:postponed.postponedFromStartAt": "B25",
    "ws:postponed.startAt": "B25",
    "ws:snapshot.maxBids": "B20",
    "ws:you.maxBids": "B20",
  },
  /** A WS enum value: `ws:phase.kind.VALUE`. */
  wsValues: {},
} as const;

/** `x-pending`: served today, changing later (`at` is the key of where it sits). For docs only; never gate on it. */
export const PENDING = [
  {
    at: "AdminDropCreate",
    task: "B26",
    change: "phases take a kind (1–5 phases, the last FINAL or LAST) and resets down to 10 s",
  },
  {
    at: "AdminDropCreate",
    task: "B25",
    change: "no T−30 rule for registration (no funding gate)",
  },
  {
    at: "AdminDropCreate.maxDurationS",
    task: "B26",
    change: "removed: admin create refuses maxDurationS",
  },
  {
    at: "AdminDropCreate.minRegistrations",
    task: "B25",
    change: "removed: admin create refuses minRegistrations",
  },
  {
    at: "AdminDropRow.minRegistrations",
    task: "B25",
    change: "no longer sent",
  },
  {
    at: "Config.bid",
    task: "B21",
    change: "the bid decision ceiling is enforced",
  },
  {
    at: "Config.defaultDrop",
    task: "B26",
    change: "a fifth default phase, LAST 0:10 from 60 min",
  },
  {
    at: "Config.links.shareHost",
    task: "B23",
    change: "the share page is served",
  },
  {
    at: "DropDetail.maxDurationS",
    task: "B26",
    change: "always null (no hard stop)",
  },
  {
    at: "DropDetail.registrationClosesAt",
    task: "B20",
    change: "joining no longer closes at the start",
  },
  {
    at: "DropStatus",
    task: "B25",
    change: "POSTPONED is no longer produced: a postponed drop stays SCHEDULED",
  },
  {
    at: "GET /drops",
    task: "B25",
    change: "a postponed drop stays SCHEDULED (upcoming); POSTPONED is no longer produced",
  },
  {
    at: "GET /drops/{dropId}/bids",
    task: "B21",
    change:
      "while LIVE/PAUSED: 401 without a session, 403 NOT_REGISTERED without a registration; security becomes an optional bearer",
  },
  {
    at: "GET /drops/{dropId}/share 200",
    task: "B23",
    change: "url is the share page, https://<shareHost>/d/DR-XXXXX with no query (no sharer id)",
  },
  {
    at: "GET /drops/{dropId}/share 200",
    task: "B19",
    change: "links use /drop?code=",
  },
  {
    at: "GET /public/drops/{dropId}/log.csv",
    task: "B21",
    change: "409 INVALID_STATE until the drop ends",
  },
  {
    at: "PATCH /me/preferences",
    task: "B22",
    change: "a patch that only turns these off works without the current consent",
  },
  {
    at: "POST /admin/drops/{dropId}/{action}",
    task: "B25",
    change:
      "publish no longer waits for a funding gate (start at least 30 minutes away stays B25's call)",
  },
  {
    at: "POST /admin/drops/{dropId}/{action}",
    task: "B26",
    change: "no safety stop: resume's deadline isn't capped",
  },
  {
    at: "POST /awards/{dropId}/claim",
    task: "B23",
    change: "the recipient's name typed at the claim for phone accounts",
  },
  {
    at: "POST /drops/{dropId}/bids",
    task: "B21",
    change: "decided within 3 s or 503 with nothing stored (a statement timeout on the bid)",
  },
  {
    at: "POST /drops/{dropId}/bids",
    task: "B20",
    change:
      "no ON_BREAK or LIMIT_REACHED_* while safer play is off; NO_BIDS_LEFT at the ladder's length",
  },
  {
    at: "POST /drops/{dropId}/registrations",
    task: "B20",
    change:
      "joins while LIVE before deadlineAt; JOIN_CLOSED no longer covers 'already started'; the check order; no limit checks while safer play is off",
  },
  {
    at: "POST /live/ticket",
    task: "B21",
    change:
      "a session is needed: no spectator tickets (401 without one); security becomes bearer only",
  },
  {
    at: "POST /me/break",
    task: "B20",
    change: "409 FLAG_OFF while safer play is off",
  },
  {
    at: "PUT /me/limits",
    task: "B20",
    change: "409 FLAG_OFF while safer play is off",
  },
  {
    at: "Preferences",
    task: "B22",
    change:
      "smsReminders on by default for accounts not made by sign-up (sign-up sets it from its switch)",
  },
  {
    at: "Preferences",
    task: "B16",
    change: "locale en by default for new accounts",
  },
  {
    at: "openapi.yaml",
    task: "B16",
    change: "the session's 30-day sliding refresh and 90-day cap; the phone login's replay rule",
  },
  {
    at: "openapi.yaml",
    task: "B21",
    change: "a repeat while its key's first request runs answers 503 at once on every keyed route",
  },
  {
    at: "openapi.yaml",
    task: "B22",
    change:
      "a preferences patch that only turns notices and the mask off works without the current consent",
  },
  {
    at: "ws:postponed",
    task: "B25",
    change: "no longer ends the drop: a new start, entries carried over",
  },
  {
    at: "ws:registered",
    task: "B20",
    change: "also while LIVE, after late joins",
  },
  {
    at: "ws:resumed",
    task: "B26",
    change: "no safety stop: the deadline isn't capped",
  },
  {
    at: "ws:snapshot",
    task: "B21",
    change: "no snapshot of a SCHEDULED, LIVE or PAUSED drop for a sub that isn't registered",
  },
] as const;

/**
 * Each operation whose JSON body is a component schema → its name: a mark on that schema's fields
 * (`properties`: `PreferencesPatch.homeChecklistHidden`) applies to the operation's body (F22c C1).
 */
export const REQUEST_BODY_SCHEMAS = {
  "PATCH /me/preferences": "PreferencesPatch",
  "POST /admin/drops": "AdminDropCreate",
  "POST /drops/{dropId}/bids": "BidRequest",
} as const;
