import { unwrap } from "../../../problem";
import { drop, key, type Send } from "../request-kit";
import { FIXTURE_IDS } from "../sample";
import type { OPERATIONS } from "./operations";

const { won } = FIXTURE_IDS;

export const REQUESTS = {
  "GET /awards/{dropId}": (c) => c.GET("/awards/{dropId}", drop(won)),
  "POST /awards/{dropId}/claim": (c) =>
    c.POST("/awards/{dropId}/claim", {
      params: { path: { dropId: won }, header: key() },
      body: { contactPhone: "+251912345142" },
    }),
  // 0.11.0: "call me again" is 409 until the details are confirmed, so confirm them first.
  "POST /awards/{dropId}/callback": async (c) => {
    await unwrap(
      c.POST("/awards/{dropId}/claim", {
        params: { path: { dropId: won }, header: key() },
        body: { contactPhone: "+251912345142" },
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
