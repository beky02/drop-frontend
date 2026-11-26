import { key, type Send } from "../request-kit";
import type { OPERATIONS } from "./operations";

export const REQUESTS = {
  "POST /auth/telebirr": (c) => c.POST("/auth/telebirr", { body: { authCode: "test-auth-code" } }),
  // Only a refresh token the mock issued works (F02b): sign in first, then refresh with its token.
  "POST /auth/refresh": async (c) => {
    const { data } = await c.POST("/auth/telebirr", { body: { authCode: "test-auth-code" } });
    return c.POST("/auth/refresh", { body: { refreshToken: data!.refreshToken } });
  },
  "POST /auth/otp/request": (c) =>
    c.POST("/auth/otp/request", {
      body: { phone: "+251911234567", channel: "sms", locale: "en" },
    }),
  "POST /auth/otp/verify": (c) =>
    c.POST("/auth/otp/verify", {
      params: { header: key() },
      body: { phone: "+251911234567", code: "123456" },
    }),
  "POST /auth/signup": (c) =>
    c.POST("/auth/signup", {
      params: { header: key() },
      body: {
        signupToken: "mock-signup-token",
        handle: "Abebe_7",
        locale: "en",
        smsReminders: true,
        isAdult: true,
        consentVersion: "2026-11-19",
      },
    }),
  "POST /auth/logout": async (c) => {
    const { data } = await c.POST("/auth/telebirr", { body: { authCode: "test-auth-code" } });
    return c.POST("/auth/logout", { body: { refreshToken: data!.refreshToken } });
  },
  "GET /handles/check": (c) =>
    c.GET("/handles/check", { params: { query: { handle: "Abebe_7" } } }),
  "GET /handles/suggest": (c) => c.GET("/handles/suggest"),
} satisfies Record<keyof typeof OPERATIONS, Send>;
