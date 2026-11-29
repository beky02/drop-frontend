import { key, type Send } from "../request-kit";
import type { OPERATIONS } from "./operations";
import { MOCK_OTP_CODE } from "./store";

/** A number the sample has no account for. */
const NEW_NUMBER = "+251911234567";

/** A sign-up token for NEW_NUMBER: a code asked for and verified. */
async function signupToken(c: Parameters<Send>[0]): Promise<string> {
  await c.POST("/auth/otp/request", { body: { phone: NEW_NUMBER, channel: "sms", locale: "en" } });
  const { data } = await c.POST("/auth/otp/verify", {
    params: { header: key() },
    body: { phone: NEW_NUMBER, code: MOCK_OTP_CODE },
  });
  return data && "signupToken" in data ? data.signupToken : "none";
}

export const REQUESTS = {
  "POST /auth/telebirr": (c) => c.POST("/auth/telebirr", { body: { authCode: "test-auth-code" } }),
  // Only a refresh token the mock issued works (F02b): sign in first, then refresh with its token.
  "POST /auth/refresh": async (c) => {
    const { data } = await c.POST("/auth/telebirr", { body: { authCode: "test-auth-code" } });
    return c.POST("/auth/refresh", { body: { refreshToken: data!.refreshToken } });
  },
  "POST /auth/otp/request": (c) =>
    c.POST("/auth/otp/request", {
      body: { phone: NEW_NUMBER, channel: "sms", locale: "en" },
    }),
  // The mock is stateful (F33): a code is asked for first; a number without an account gets a sign-up token.
  "POST /auth/otp/verify": async (c) => {
    await c.POST("/auth/otp/request", {
      body: { phone: NEW_NUMBER, channel: "sms", locale: "en" },
    });
    return c.POST("/auth/otp/verify", {
      params: { header: key() },
      body: { phone: NEW_NUMBER, code: MOCK_OTP_CODE },
    });
  },
  "POST /auth/signup": async (c) => {
    await c.POST("/auth/otp/request", {
      body: { phone: NEW_NUMBER, channel: "sms", locale: "en" },
    });
    const { data } = await c.POST("/auth/otp/verify", {
      params: { header: key() },
      body: { phone: NEW_NUMBER, code: MOCK_OTP_CODE },
    });
    const signupToken = data && "signupToken" in data ? data.signupToken : "none";
    return c.POST("/auth/signup", {
      params: { header: key() },
      body: {
        signupToken,
        handle: "Abebe_7",
        locale: "en",
        smsReminders: true,
        isAdult: true,
        consentVersion: "2026-11-19",
      },
    });
  },
  "POST /auth/logout": async (c) => {
    const { data } = await c.POST("/auth/telebirr", { body: { authCode: "test-auth-code" } });
    return c.POST("/auth/logout", { body: { refreshToken: data!.refreshToken } });
  },
  // During sign-up (F33): with the sign-up token a new number's verify gave.
  "GET /handles/check": async (c) =>
    c.GET("/handles/check", {
      params: { query: { handle: "Abebe_7" } },
      headers: { "Signup-Token": await signupToken(c) },
    }),
  "GET /handles/suggest": async (c) =>
    c.GET("/handles/suggest", { headers: { "Signup-Token": await signupToken(c) } }),
} satisfies Record<keyof typeof OPERATIONS, Send>;
