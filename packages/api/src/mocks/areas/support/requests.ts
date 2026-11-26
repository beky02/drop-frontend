import { key, type Send } from "../request-kit";
import { FIXTURE_IDS } from "../sample";
import type { OPERATIONS } from "./operations";

export const REQUESTS = {
  "POST /support/cases": (c) =>
    c.POST("/support/cases", {
      params: { header: key() },
      body: { category: "BID", dropId: FIXTURE_IDS.galaxy, message: "My bid didn't show up." },
    }),
} satisfies Record<keyof typeof OPERATIONS, Send>;
