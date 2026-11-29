import { drop, type Send } from "../request-kit";
import { FIXTURE_IDS } from "../sample";
import type { OPERATIONS } from "./operations";

export const REQUESTS = {
  "GET /public/drops/{dropId}/log.csv": (c) =>
    // An ended drop: a running one's log is its players' until the end (0.13.17: 409).
    c.GET("/public/drops/{dropId}/log.csv", { ...drop(FIXTURE_IDS.lost), parseAs: "text" }),
  "GET /public/hash/daily/{date}": (c) =>
    c.GET("/public/hash/daily/{date}", { params: { path: { date: "2026-11-17" } } }),
} satisfies Record<keyof typeof OPERATIONS, Send>;
