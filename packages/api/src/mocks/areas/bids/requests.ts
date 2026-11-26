import { drop, key, type Send } from "../request-kit";
import { FIXTURE_IDS } from "../sample";
import type { OPERATIONS } from "./operations";

const { galaxy } = FIXTURE_IDS;

export const REQUESTS = {
  "POST /drops/{dropId}/bids": (c) =>
    c.POST("/drops/{dropId}/bids", {
      params: { path: { dropId: galaxy }, header: key() },
      body: { expectedBidNumber: 5, useFreeToken: false },
    }),
  "GET /drops/{dropId}/bids": (c) => c.GET("/drops/{dropId}/bids", drop(galaxy)),
} satisfies Record<keyof typeof OPERATIONS, Send>;
