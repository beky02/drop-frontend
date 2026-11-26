import { drop, type Send } from "../request-kit";
import { FIXTURE_IDS } from "../sample";
import type { OPERATIONS } from "./operations";

export const REQUESTS = {
  "GET /public/drops/{dropId}/log.csv": (c) =>
    c.GET("/public/drops/{dropId}/log.csv", { ...drop(FIXTURE_IDS.galaxy), parseAs: "text" }),
  "GET /public/hash/daily/{date}": (c) =>
    c.GET("/public/hash/daily/{date}", { params: { path: { date: "2026-11-17" } } }),
} satisfies Record<keyof typeof OPERATIONS, Send>;
