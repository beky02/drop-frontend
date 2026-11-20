// @drop/telebirr/mock — the browser mock of telebirr's bridge, for mock builds and tests. The mini-app reaches it only
// through src/lib/mocks.ts, which a live build never loads (lint, and scripts/api-mode.mjs checks the output for
// TELEBIRR_MOCK_MARKER and MOCK_AUTH_CODE).
import {
  TelebirrError,
  type PayOutcome,
  type TelebirrBridge,
  type TelebirrErrorReason,
  type TelebirrPayload,
} from "./bridge";

/** In every mock bridge, so a build that bundles it carries this string (scripts/api-mode.mjs MOCK_MARKERS). */
export const TELEBIRR_MOCK_MARKER = "__dropTelebirrMock__";

/** The sample user's number (`+251 9•• ••• •42`). */
export const MOCK_MSISDN = "+251912345142";

/**
 * drop-backend B04's mock auth code is `test-<msisdn>`; with `TELEBIRR_MODE=mock` it signs that number in. Written
 * out in full so a build that contains the mock contains this exact string.
 */
export const MOCK_AUTH_CODE = "test-+251912345142";

export interface MockTelebirrOptions {
  /** Default MOCK_MSISDN. */
  msisdn?: string;
  /** What the payment sheet answers. Default "success". */
  payOutcome?: PayOutcome;
  /** Make getAuthCode fail ("cancelled" or "failed"). Default: it succeeds. */
  authOutcome?: Exclude<TelebirrErrorReason, "unavailable">;
}

export interface MockTelebirr extends TelebirrBridge {
  readonly marker: typeof TELEBIRR_MOCK_MARKER;
  /** What the next `pay()` answers; change it at any time. */
  payOutcome: PayOutcome;
  /** Make the next sign-ins fail, or `null` to succeed. */
  authOutcome: Exclude<TelebirrErrorReason, "unavailable"> | null;
  /** How often each method was called, and every payload `pay()` got (as given). */
  readonly calls: { getAuthCode: number; pay: TelebirrPayload[]; close: number };
}

/**
 * A bridge "inside telebirr": `getAuthCode()` returns `test-<msisdn>`; `pay()` answers `payOutcome` and does
 * nothing else — the mock API's top-up order decides the balance, as the real server does (TDD §2.2).
 */
export function createMockTelebirr(options: MockTelebirrOptions = {}): MockTelebirr {
  const code = options.msisdn ? `test-${options.msisdn}` : MOCK_AUTH_CODE;
  const bridge: MockTelebirr = {
    marker: TELEBIRR_MOCK_MARKER,
    payOutcome: options.payOutcome ?? "success",
    authOutcome: options.authOutcome ?? null,
    calls: { getAuthCode: 0, pay: [], close: 0 },
    isInTelebirr: () => true,
    async getAuthCode() {
      bridge.calls.getAuthCode += 1;
      if (bridge.authOutcome) throw new TelebirrError(bridge.authOutcome);
      return code;
    },
    async pay(payload) {
      bridge.calls.pay.push(payload);
      return bridge.payOutcome;
    },
    close() {
      bridge.calls.close += 1;
    },
  };
  return bridge;
}
