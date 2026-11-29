import { unwrap } from "../../../problem";
import { drop, key, type Send } from "../request-kit";
import { FIXTURE_IDS } from "../sample";
import type { OPERATIONS } from "./operations";

const { won } = FIXTURE_IDS;

// The sample's user is a phone account (phase 1: no telebirr KYC name), so a claim types the recipient's name (0.13.16).

export const REQUESTS = {
  "GET /awards/{dropId}": (c) => c.GET("/awards/{dropId}", drop(won)),
  "POST /awards/{dropId}/claim": (c) =>
    c.POST("/awards/{dropId}/claim", {
      params: { path: { dropId: won }, header: key() },
      body: { contactPhone: "+251912345142", recipientName: "Selam Tesfaye" },
    }),
  // 0.11.0: "call me again" is 409 until the details are confirmed, so confirm them first.
  "POST /awards/{dropId}/callback": async (c) => {
    await unwrap(
      c.POST("/awards/{dropId}/claim", {
        params: { path: { dropId: won }, header: key() },
        body: { contactPhone: "+251912345142", recipientName: "Selam Tesfaye" },
      }),
    );
    return c.POST("/awards/{dropId}/callback", {
      params: { path: { dropId: won }, header: key() },
    });
  },
  "PUT /awards/{dropId}/photo-consent": (c) =>
    c.PUT("/awards/{dropId}/photo-consent", {
      params: { path: { dropId: won }, header: key() },
      body: { show: false },
    }),
} satisfies Record<keyof typeof OPERATIONS, Send>;
