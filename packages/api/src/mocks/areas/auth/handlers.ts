import type { HttpHandler } from "msw";
import type { components } from "../../../schema";
import { PROBLEM_INIT, problemBody, serve } from "../../respond";
import type { HandlerKit } from "../kit";
import { consentRequiredOf } from "../me/fixtures";
import type { OPERATIONS } from "./operations";

type S = components["schemas"];

export function createHandlers({ ctx, http, db }: HandlerKit) {
  const session = (): S["Session"] => {
    const n = ++db().counters.session;
    return {
      accessToken: `mock-access-${n}`,
      refreshToken: `mock-refresh-${n}`,
      expiresIn: 900,
      consentRequired: consentRequiredOf(db().me),
    };
  };

  return {
    "POST /auth/telebirr": http.post("/auth/telebirr", (info) =>
      serve(ctx, "POST /auth/telebirr", info, () => info.response(200).json(session())),
    ),

    // Rotation with reuse detection (drop-backend B04 AC 5): only a refresh token this mock issued works, once. Reusing
    // one means it was stolen, so every refresh and access token issued so far stops working.
    "POST /auth/refresh": http.post("/auth/refresh", (info) =>
      serve(ctx, "POST /auth/refresh", info, async () => {
        const { refreshToken } = await info.request.json();
        const { auth, counters } = db();
        const issued = /^mock-refresh-(\d+)$/.exec(refreshToken);
        if (!issued || Number(issued[1]) < 1 || Number(issued[1]) > counters.session) {
          return info
            .response(401)
            .json(
              problemBody(401, "UNAUTHENTICATED", { detail: "Unknown refresh token." }),
              PROBLEM_INIT,
            );
        }
        if (auth.usedRefreshTokens.includes(refreshToken)) {
          for (let n = 1; n <= counters.session; n += 1) {
            if (!auth.usedRefreshTokens.includes(`mock-refresh-${n}`)) {
              auth.usedRefreshTokens.push(`mock-refresh-${n}`);
            }
          }
          auth.accessTokensValidFrom = counters.session + 1;
          return info
            .response(401)
            .json(
              problemBody(401, "UNAUTHENTICATED", { detail: "Refresh token reused: signed out." }),
              PROBLEM_INIT,
            );
        }
        auth.usedRefreshTokens.push(refreshToken);
        return info.response(200).json(session());
      }),
    ),
  } satisfies Record<keyof typeof OPERATIONS, HttpHandler>;
}
