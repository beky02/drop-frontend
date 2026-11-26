import type { HttpHandler } from "msw";
import { serve } from "../../respond";
import { mockUuid, type HandlerKit } from "../kit";
import type { OPERATIONS } from "./operations";

export function createHandlers({ ctx, http, db, now }: HandlerKit) {
  return {
    "POST /support/cases": http.post("/support/cases", (info) =>
      serve(ctx, "POST /support/cases", info, async () => {
        const state = db();
        const caseId = mockUuid("5", ++state.counters.case);
        state.supportCases.push({ caseId, body: await info.request.json() });
        return info.response(201).json({ caseId, createdAt: now().toISOString() });
      }),
    ),
  } satisfies Record<keyof typeof OPERATIONS, HttpHandler>;
}
