// Generated from contracts/openapi.yaml and contracts/ws-events.schema.json (contract VERSION 0.13.22) by `pnpm contract:sync`.
// Do not edit: change the contract in drop-backend, then sync (contracts/SYNC.md).

/**
 * What the real server hasn't built yet, from the contract's `x-implemented: false` + `x-task` and
 * `x-unimplemented-values` marks (drop-backend's tools/contract_marks.py): key → the task that builds it.
 * A key that isn't listed is built. One table per kind, so a WS message and a WS property never collide.
 */
export const NOT_IMPLEMENTED = {
  /** An operation: `GET /drops/{dropId}/bids`. */
  operations: {
    "GET /me/drops": "B22b",
    "POST /admin/drops/{dropId}/postpone": "B25",
    "PUT /awards/{dropId}/photo-consent": "B23c",
  },
  /** A response: `GET /drops/{dropId}/bids 401`, or a component one: `#/components/responses/Name`. */
  responses: {
    "POST /me/break 409": "B20c",
    "PUT /me/limits 409": "B20c",
  },
  /** A request body: `POST /drops/{dropId}/registrations body`. */
  requestBodies: {},
  /**
   * A parameter: `GET /drops/{dropId}/bids?order` (query), `… path:dropId`, `… header:Name`, `… cookie:name`;
   * a path-level one under each operation of its path that isn't marked and doesn't declare its own.
   */
  parameters: {},
  /** A whole schema: `ProductCategory` (an OpenAPI `$defs` entry: `Schema/$defs/Name`). */
  schemas: {
    MyBidReceipt: "B23b",
    MyDropRow: "B22b",
  },
  /**
   * A property, at any depth: `DropSummary.code`, `DropSummary.product.imageSmall`, `Schema.list[].field`,
   * `POST /awards/{dropId}/claim body.recipientName`, `GET /path 200.field`.
   */
  properties: {
    "AdminApproval.startAt": "B25",
    "AdminDropRow.postponedFromStartAt": "B25",
    "Claim.showDeliveryPhoto": "B23c",
    "DropSummary.postponedFromStartAt": "B25",
    "Me.handleChangeableAt": "B22b",
    "Me.onboarding": "B22b",
    "Me.pendingClaim": "B22b",
    "Me.phoneMaskedOwn": "B22b",
    "Me.stats": "B22b",
    "Me.verification": "B22b",
    "MyDropState.bids": "B23b",
    "PATCH /admin/claims/{dropId} body.publicPhotoUrl": "B23c",
    "Phase.kind": "B26b",
    "Preferences.homeChecklistHidden": "B22b",
    "PreferencesPatch.homeChecklistHidden": "B22b",
  },
  /**
   * An enum value (`x-unimplemented-values`): `ErrorCode.ENTRY_FEE_ACK_REQUIRED`, `Problem.reason.TOO_SHORT`,
   * `GET /wallet/ledger?group.VALUE`.
   */
  values: {
    "AdminApproval.action.postpone": "B25",
    "Notification.type.CLAIM_UPDATE": "B22b",
    "Notification.type.DEMO_CREDIT": "B22b",
    "Notification.type.DROP_POSTPONED": "B25",
  },
  /** A WS message, by its `type`: `ws:lobby`, `ws:lobby.tick`. */
  wsMessages: {},
  /** A WS `$defs` entry that isn't a message: `ws:lobbyFields`. */
  wsDefs: {},
  /** A WS property: `ws:snapshot.maxBids`, `ws:snapshot.phase.kind`. */
  wsProperties: {
    "ws:lobbyFields.phase.kind": "B26b",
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
    at: "PATCH /me/preferences",
    task: "B22b",
    change: "a patch that only turns these off works without the current consent",
  },
  {
    at: "POST /admin/drops/{dropId}/{action}",
    task: "B25",
    change:
      "publish no longer waits for a funding gate (start at least 30 minutes away stays B25's call)",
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
    task: "B22b",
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
    task: "B21h",
    change:
      "a repeat while its key's first request runs answers 503 at once on the leave and the top-up too",
  },
  {
    at: "openapi.yaml",
    task: "B22b",
    change:
      "a preferences patch that only turns notices and the mask off works without the current consent",
  },
  {
    at: "ws:postponed",
    task: "B25",
    change: "no longer ends the drop: a new start, entries carried over",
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
