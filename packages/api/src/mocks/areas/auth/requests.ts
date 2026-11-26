import type { Send } from "../request-kit";
import type { OPERATIONS } from "./operations";

export const REQUESTS = {
  "POST /auth/telebirr": (c) => c.POST("/auth/telebirr", { body: { authCode: "test-auth-code" } }),
  // Only a refresh token the mock issued works (F02b): sign in first, then refresh with its token.
  "POST /auth/refresh": async (c) => {
    const { data } = await c.POST("/auth/telebirr", { body: { authCode: "test-auth-code" } });
    return c.POST("/auth/refresh", { body: { refreshToken: data!.refreshToken } });
  },
} satisfies Record<keyof typeof OPERATIONS, Send>;
