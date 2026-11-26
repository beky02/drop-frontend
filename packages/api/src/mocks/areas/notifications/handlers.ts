import type { HttpHandler } from "msw";
import type { OPERATIONS } from "./operations";

export function createHandlers() {
  return {} satisfies Record<keyof typeof OPERATIONS, HttpHandler>;
}
