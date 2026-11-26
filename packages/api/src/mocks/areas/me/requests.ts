import { key, type Send } from "../request-kit";
import type { OPERATIONS } from "./operations";

export const REQUESTS = {
  "GET /me": (c) => c.GET("/me"),
  "POST /me/consent": (c) =>
    c.POST("/me/consent", {
      params: { header: key() },
      body: { version: "2026-11-19", isAdult: true },
    }),
  "PATCH /me/preferences": (c) =>
    c.PATCH("/me/preferences", { params: { header: key() }, body: { smsReminders: true } }),
  "PUT /me/limits": (c) =>
    c.PUT("/me/limits", { params: { header: key() }, body: { dailyLimitSantim: 20000 } }),
  "POST /me/break": (c) =>
    c.POST("/me/break", { params: { header: key() }, body: { duration: "24h" } }),
} satisfies Record<keyof typeof OPERATIONS, Send>;
