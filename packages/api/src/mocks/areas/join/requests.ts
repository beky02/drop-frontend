import { drop, key, type Send } from "../request-kit";
import { FIXTURE_IDS } from "../sample";
import type { OPERATIONS } from "./operations";

const { galaxy, lgTv } = FIXTURE_IDS;

export const REQUESTS = {
  "POST /drops/{dropId}/registrations": (c) =>
    c.POST("/drops/{dropId}/registrations", { params: { path: { dropId: lgTv }, header: key() } }),
  "DELETE /drops/{dropId}/registrations": (c) =>
    c.DELETE("/drops/{dropId}/registrations", {
      params: { path: { dropId: lgTv }, header: key() },
    }),
  "GET /drops/{dropId}/me": (c) => c.GET("/drops/{dropId}/me", drop(galaxy)),
} satisfies Record<keyof typeof OPERATIONS, Send>;
