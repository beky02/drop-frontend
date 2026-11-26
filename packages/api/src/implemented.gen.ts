// Generated from contracts/openapi.yaml and contracts/ws-events.schema.json (contract VERSION 0.12.1) by `pnpm contract:sync`.
// Do not edit: change the contract in drop-backend, then sync (contracts/SYNC.md).

/**
 * What the real server hasn't built yet, from the contract's `x-implemented: false` + `x-task` and
 * `x-unimplemented-values` marks (drop-backend's tools/contract_marks.py): key → the task that builds it.
 * A key that isn't listed is built. One table per kind, so a WS message and a WS property never collide.
 */
export const NOT_IMPLEMENTED = {
  /** An operation: `GET /drops/{dropId}/bids`. */
  operations: {},
  /** A response: `GET /drops/{dropId}/bids 401`, or a component one: `#/components/responses/Name`. */
  responses: {},
  /** A request body: `POST /drops/{dropId}/registrations body`. */
  requestBodies: {},
  /**
   * A parameter: `GET /drops/{dropId}/bids?order` (query), `… path:dropId`, `… header:Name`, `… cookie:name`;
   * a path-level one under each operation of its path that isn't marked and doesn't declare its own.
   */
  parameters: {},
  /** A whole schema: `ProductCategory` (an OpenAPI `$defs` entry: `Schema/$defs/Name`). */
  schemas: {},
  /**
   * A property, at any depth: `DropSummary.code`, `DropSummary.product.imageSmall`, `Schema.list[].field`,
   * `POST /awards/{dropId}/claim body.recipientName`, `GET /path 200.field`.
   */
  properties: {},
  /**
   * An enum value (`x-unimplemented-values`): `ErrorCode.ENTRY_FEE_ACK_REQUIRED`, `Problem.reason.TOO_SHORT`,
   * `GET /wallet/ledger?group.VALUE`.
   */
  values: {},
  /** A WS message, by its `type`: `ws:lobby`, `ws:lobby.tick`. */
  wsMessages: {},
  /** A WS `$defs` entry that isn't a message: `ws:lobbyFields`. */
  wsDefs: {},
  /** A WS property: `ws:snapshot.maxBids`, `ws:snapshot.phase.kind`. */
  wsProperties: {},
  /** A WS enum value: `ws:phase.kind.VALUE`. */
  wsValues: {},
} as const;

/** `x-pending`: served today, changing later (`at` is the key of where it sits). For docs only; never gate on it. */
export const PENDING = [] as const;
