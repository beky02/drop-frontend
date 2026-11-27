import { drop, type Send } from "../request-kit";
import { FIXTURE_IDS } from "../sample";
import { dropCode } from "./handlers";
import type { OPERATIONS } from "./operations";

const { galaxy, won } = FIXTURE_IDS;

export const REQUESTS = {
  "GET /drops": (c) => c.GET("/drops", { params: { query: { status: "live" } } }),
  "GET /drops/{dropId}": (c) => c.GET("/drops/{dropId}", drop(galaxy)),
  "GET /drops/{dropId}/result": (c) => c.GET("/drops/{dropId}/result", drop(won)),
  "GET /drops/{dropId}/share": (c) => c.GET("/drops/{dropId}/share", drop(galaxy)),
  "GET /drops/by-code/{code}": (c) =>
    c.GET("/drops/by-code/{code}", { params: { path: { code: dropCode(galaxy) } } }),
} satisfies Record<keyof typeof OPERATIONS, Send>;
