// Generated from contracts/openapi.yaml and contracts/ws-events.schema.json (contract VERSION 0.13.13) by `pnpm contract:sync`.
// Do not edit: change the contract in drop-backend, then sync (contracts/SYNC.md).

/**
 * What the real server hasn't built yet, from the contract's `x-implemented: false` + `x-task` and
 * `x-unimplemented-values` marks (drop-backend's tools/contract_marks.py): key → the task that builds it.
 * A key that isn't listed is built. One table per kind, so a WS message and a WS property never collide.
 */
export const NOT_IMPLEMENTED = {
  /** An operation: `GET /drops/{dropId}/bids`. */
  operations: {
    "GET /me/drops": "B22",
    "GET /me/notifications": "B22",
    "POST /admin/drops/{dropId}/postpone": "B25",
    "POST /me/notifications/read": "B22",
    "PUT /awards/{dropId}/photo-consent": "B23c",
  },
  /** A response: `GET /drops/{dropId}/bids 401`, or a component one: `#/components/responses/Name`. */
  responses: {
    "GET /drops/{dropId}/bids 401": "B21",
    "GET /drops/{dropId}/bids 403": "B21",
    "GET /public/drops/{dropId}/log.csv 409": "B21",
    "POST /me/break 409": "B20c",
    "PUT /me/limits 409": "B20c",
  },
  /** A request body: `POST /drops/{dropId}/registrations body`. */
  requestBodies: {
    "POST /drops/{dropId}/registrations body": "B20b",
  },
  /**
   * A parameter: `GET /drops/{dropId}/bids?order` (query), `… path:dropId`, `… header:Name`, `… cookie:name`;
   * a path-level one under each operation of its path that isn't marked and doesn't declare its own.
   */
  parameters: {},
  /** A whole schema: `ProductCategory` (an OpenAPI `$defs` entry: `Schema/$defs/Name`). */
  schemas: {
    MyBidReceipt: "B23b",
    MyDropRow: "B22",
    Notification: "B22",
  },
  /**
   * A property, at any depth: `DropSummary.code`, `DropSummary.product.imageSmall`, `Schema.list[].field`,
   * `POST /awards/{dropId}/claim body.recipientName`, `GET /path 200.field`.
   */
  properties: {
    "AdminApproval.startAt": "B25",
    "AdminDropRow.postponedFromStartAt": "B25",
    "Claim.confirmedAt": "B23d",
    "Claim.detailsEditable": "B23d",
    "Claim.nameEditable": "B23d",
    "Claim.showDeliveryPhoto": "B23c",
    "DropSummary.postponedFromStartAt": "B25",
    "Me.entryFeeAcknowledged": "B20b",
    "Me.handleChangeableAt": "B22",
    "Me.onboarding": "B22",
    "Me.pendingClaim": "B22",
    "Me.phoneMaskedOwn": "B22",
    "Me.stats": "B22",
    "Me.unreadNotifications": "B22",
    "Me.verification": "B22",
    "MyDropState.bids": "B23b",
    "PATCH /admin/claims/{dropId} body.publicPhotoUrl": "B23c",
    "POST /awards/{dropId}/claim body.recipientName": "B23d",
    "Phase.kind": "B26b",
    "Preferences.homeChecklistHidden": "B22",
    "PreferencesPatch.homeChecklistHidden": "B22",
  },
  /**
   * An enum value (`x-unimplemented-values`): `ErrorCode.ENTRY_FEE_ACK_REQUIRED`, `Problem.reason.TOO_SHORT`,
   * `GET /wallet/ledger?group.VALUE`.
   */
  values: {
    "AdminApproval.action.postpone": "B25",
    "ErrorCode.ENTRY_FEE_ACK_REQUIRED": "B20b",
    "ErrorCode.NAME_LOCKED": "B23d",
    "ErrorCode.NAME_REQUIRED": "B23d",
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
    "ws:phase.kind": "B26b",
    "ws:postponed.postponedFromStartAt": "B25",
    "ws:postponed.startAt": "B25",
  },
  /** A WS enum value: `ws:phase.kind.VALUE`. */
  wsValues: {},
} as const;

/** `x-pending`: served today, changing later (`at` is the key of where it sits). For docs only; never gate on it. */
export const PENDING = [
  {
    at: "AdminDropCreate",
    task: "B26b",
    change:
      "phases take a kind (1–5 phases, the last FINAL or LAST); fromS and resetS get upper caps",
  },
  {
    at: "AdminDropCreate",
    task: "B25",
    change: "no T−30 rule for registration (no funding gate)",
  },
  {
    at: "AdminDropCreate.maxDurationS",
    task: "B26b",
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
    at: "Config.links.shareHost",
    task: "B23e",
    change: "the share page is served",
  },
  {
    at: "DropDetail.maxDurationS",
    task: "B26b",
    change: "always null",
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
    task: "B23e",
    change: "url is the share page, https://<shareHost>/d/DR-XXXXX with no query (no sharer id)",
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
    at: "POST /awards/{dropId}/claim",
    task: "B23d",
    change: "the recipient's name typed at the claim for phone accounts",
  },
  {
    at: "POST /drops/{dropId}/bids",
    task: "B21",
    change: "decided within 3 s or 503 with nothing stored (a statement timeout on the bid)",
  },
  {
    at: "POST /drops/{dropId}/bids",
    task: "B20c",
    change: "no ON_BREAK or LIMIT_REACHED_* while safer play is off",
  },
  {
    at: "POST /drops/{dropId}/registrations",
    task: "B20c",
    change: "no limit checks while safer play is off",
  },
  {
    at: "POST /live/ticket",
    task: "B21",
    change:
      "a session is needed: no spectator tickets (401 without one); security becomes bearer only",
  },
  {
    at: "POST /me/break",
    task: "B20c",
    change: "409 FLAG_OFF while safer play is off",
  },
  {
    at: "PUT /me/limits",
    task: "B20c",
    change: "409 FLAG_OFF while safer play is off",
  },
  {
    at: "Preferences",
    task: "B22",
    change:
      "smsReminders on by default for accounts not made by sign-up (sign-up sets it from its switch)",
  },
  {
    at: "Winner.deliveryPhotoUrl",
    task: "B23c",
    change: "set while the winner consents (PUT /awards/{dropId}/photo-consent)",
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
