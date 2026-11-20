// @drop/telebirr — the telebirr mini-app bridge (F02b). The mock is the separate `@drop/telebirr/mock` entry, never
// imported from here, so the live build can't reach it. See README.md.
export {
  PAY_OUTCOMES,
  TelebirrError,
  type PayOutcome,
  type TelebirrBridge,
  type TelebirrErrorReason,
  type TelebirrPayload,
} from "./bridge";
export { createTelebirrBridge, findNativeBridge, type TelebirrNative } from "./real";
