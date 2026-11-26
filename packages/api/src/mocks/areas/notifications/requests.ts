import type { Send } from "../request-kit";
import type { OPERATIONS } from "./operations";

export const REQUESTS = {} satisfies Record<keyof typeof OPERATIONS, Send>;
