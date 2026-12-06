import { key, type Send } from "../request-kit";
import { POLL_IDS } from "./fixtures";
import type { OPERATIONS } from "./operations";

export const REQUESTS = {
  // Token-less, as the app reads it (the contract: send this read without the Authorization header).
  "GET /polls/current": (c) => c.GET("/polls/current"),
  "POST /polls/{pollId}/votes": (c) =>
    c.POST("/polls/{pollId}/votes", {
      params: { path: { pollId: POLL_IDS.poll }, header: key() },
      body: { optionId: POLL_IDS.iphone },
    }),
} satisfies Record<keyof typeof OPERATIONS, Send>;
