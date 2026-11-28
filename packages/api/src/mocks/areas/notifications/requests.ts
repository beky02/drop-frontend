import { key, type Send } from "../request-kit";
import type { OPERATIONS } from "./operations";

export const REQUESTS = {
  "GET /me/notifications": (c) => c.GET("/me/notifications"),
  "POST /me/notifications/read": (c) =>
    c.POST("/me/notifications/read", {
      params: { header: key() },
      // The newest of the sample's notices (fixtures.ts): `upTo` is a notice's id.
      body: { all: true, upTo: "e0000000-0000-4000-8000-000000000001" },
    }),
} satisfies Record<keyof typeof OPERATIONS, Send>;
