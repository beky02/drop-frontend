// The real bridge: a thin, defensive adapter over telebirr's JS bridge inside the telebirr app.
import {
  PAY_OUTCOMES,
  TelebirrError,
  type PayOutcome,
  type TelebirrBridge,
  type TelebirrPayload,
} from "./bridge";

/**
 * What the adapter needs from telebirr's JS bridge. The real method names, arguments and callback style are not
 * known yet (drop-backend `docs/telebirr.md`, questions 1 and 2): `findNativeBridge` will wrap them in this shape
 * once Ethio Telecom confirms them.
 */
export interface TelebirrNative {
  getAuthCode(): Promise<string>;
  pay(payload: TelebirrPayload): Promise<PayOutcome>;
  close(): void;
}

/**
 * telebirr's JS bridge in this page, or undefined outside the telebirr app.
 *
 * TODO(telebirr, F02b follow-up "telebirr bridge names"): look up the bridge object telebirr injects into the WebView
 * and adapt its auth-code and payment methods to TelebirrNative (drop-backend `docs/telebirr.md` Q1, Q2). `scope` is
 * where to look (the WebView's window). Until then this finds none, so
 * `isInTelebirr()` is false and a live build has no session — it never falls back to the mock.
 */
export function findNativeBridge(scope: object = globalThis): TelebirrNative | undefined {
  void scope;
  return undefined;
}

const isTelebirrError = (error: unknown): error is TelebirrError => error instanceof TelebirrError;

/** The bridge for the mini-app's live build: `createTelebirrBridge(findNativeBridge())`. */
export function createTelebirrBridge(native: TelebirrNative | undefined): TelebirrBridge {
  return {
    isInTelebirr: () => native !== undefined,

    async getAuthCode() {
      if (!native) throw new TelebirrError("unavailable");
      let code: unknown;
      try {
        code = await native.getAuthCode();
      } catch (error) {
        // The cause is dropped on purpose: a native error may quote the code or the user's details.
        throw isTelebirrError(error)
          ? new TelebirrError(error.reason)
          : new TelebirrError("failed");
      }
      if (typeof code !== "string" || code === "") throw new TelebirrError("failed");
      return code;
    },

    async pay(payload) {
      if (!native) throw new TelebirrError("unavailable");
      try {
        const outcome: unknown = await native.pay(payload);
        return PAY_OUTCOMES.includes(outcome as PayOutcome) ? (outcome as PayOutcome) : "failed";
      } catch {
        return "failed";
      }
    },

    close() {
      native?.close();
    },
  };
}
