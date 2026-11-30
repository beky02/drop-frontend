import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { isLocalBackend } from "./local-backend";

describe("the backends a test may sign up random numbers on (F12e SEC3, F12f)", () => {
  it("this machine only", () => {
    expect(isLocalBackend("http://localhost:8000/v1")).toBe(true);
    expect(isLocalBackend("http://127.0.0.1:8000/v1")).toBe(true);
    for (const base of [
      "https://api.drop.et/v1",
      "http://localhost.evil.example/v1",
      "http://192.168.1.10:8000/v1",
      "not a url",
      "",
    ]) {
      expect(isLocalBackend(base), base).toBe(false);
    }
  });

  it.each(["e2e/live-backend.smoke.ts", "e2e/pages.lowend.ts"])(
    "%s checks the backend before it signs anyone up",
    (file) => {
      const text = readFileSync(file, "utf8");
      const guard = text.indexOf("isLocalBackend(API)");
      const signUp = text.search(/otp\/request|signUp\(request\)/);
      expect(guard, "the guard").toBeGreaterThan(-1);
      expect(signUp, "a sign-up").toBeGreaterThan(-1);
      // In the file's beforeAll, ahead of its first sign-up call there.
      const beforeAll = text.indexOf("test.beforeAll(");
      expect(guard).toBeGreaterThan(beforeAll);
      const firstSignUpInBeforeAll = text
        .slice(beforeAll)
        .search(/signUp\(request\)|otp\/request|signUpInApp|signIn/);
      expect(guard).toBeLessThan(beforeAll + firstSignUpInBeforeAll);
    },
  );
});
