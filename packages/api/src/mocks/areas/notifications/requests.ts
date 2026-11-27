import { key, type Send } from "../request-kit";
import type { OPERATIONS } from "./operations";

export const REQUESTS = {
  "GET /me/notifications": (c) => c.GET("/me/notifications"),
  "POST /me/notifications/read": (c) =>
    c.POST("/me/notifications/read", {
      params: { header: key() },
      body: { all: true, upTo: "2026-11-26T12:00:00.000Z" },
    }),
} satisfies Record<keyof typeof OPERATIONS, Send>;
