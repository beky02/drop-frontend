// The drops: Home's lists, a drop's detail, its result and its share link.
import type { AreaOperations } from "../../operations";

export const OPERATIONS = {
  "GET /drops": {
    alias: "drops",
    errors: { 401: ["UNAUTHENTICATED"], 403: ["FORBIDDEN"], 422: ["VALIDATION"] },
  },
  "GET /drops/{dropId}": {
    alias: "drop",
    errors: {
      401: ["UNAUTHENTICATED"],
      403: ["FORBIDDEN"],
      404: ["NOT_FOUND"],
      422: ["VALIDATION"],
    },
  },
  "GET /drops/{dropId}/result": {
    alias: "result",
    errors: {
      401: ["UNAUTHENTICATED"],
      403: ["FORBIDDEN"],
      404: ["NOT_FOUND"],
      409: ["INVALID_STATE"],
      422: ["VALIDATION"],
    },
  },
  "GET /drops/{dropId}/share": {
    alias: "share",
    errors: {
      401: ["UNAUTHENTICATED"],
      403: ["FORBIDDEN"],
      404: ["NOT_FOUND"],
      422: ["VALIDATION"],
    },
  },
  // 0.13.0 (B19): a drop by its code (`DR-` + 5 Crockford characters), what every V2 link carries.
  "GET /drops/by-code/{code}": {
    alias: "dropByCode",
    errors: { 401: ["UNAUTHENTICATED"], 403: ["FORBIDDEN"], 404: ["NOT_FOUND"] },
  },
} as const satisfies AreaOperations;
