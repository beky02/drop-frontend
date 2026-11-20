import { describe, expect, it } from "vitest";
import { MOCK_AUTH_CODE, TELEBIRR_MOCK_MARKER, createMockTelebirr } from "./mock";

describe("the mock telebirr bridge (mock builds and tests only)", () => {
  it("is in telebirr and returns drop-backend B04's test code for the sample user", async () => {
    const bridge = createMockTelebirr();
    expect(bridge.isInTelebirr()).toBe(true);
    await expect(bridge.getAuthCode()).resolves.toBe("test-+251912345142");
    expect(MOCK_AUTH_CODE).toBe("test-+251912345142");
    expect(bridge.calls.getAuthCode).toBe(1);
  });

  it("returns test-<msisdn> for another number", async () => {
    await expect(createMockTelebirr({ msisdn: "+251911000042" }).getAuthCode()).resolves.toBe(
      "test-+251911000042",
    );
  });

  it("simulates each pay outcome and records the payload as given, without touching any balance", async () => {
    const bridge = createMockTelebirr();
    const payload = { rawRequest: "x" };
    await expect(bridge.pay(payload)).resolves.toBe("success");
    bridge.payOutcome = "failed";
    await expect(bridge.pay(payload)).resolves.toBe("failed");
    bridge.payOutcome = "cancelled";
    await expect(bridge.pay(payload)).resolves.toBe("cancelled");
    expect(bridge.calls.pay).toEqual([payload, payload, payload]);
    expect(bridge.calls.pay[0]).toBe(payload);
  });

  it("can start with an outcome, can fail sign-in, and records close()", async () => {
    const bridge = createMockTelebirr({ payOutcome: "cancelled", authOutcome: "cancelled" });
    await expect(bridge.pay({})).resolves.toBe("cancelled");
    await expect(bridge.getAuthCode()).rejects.toMatchObject({ reason: "cancelled" });
    bridge.close();
    expect(bridge.calls.close).toBe(1);
  });

  it("carries the marker the live-build check looks for", () => {
    expect(createMockTelebirr().marker).toBe(TELEBIRR_MOCK_MARKER);
    expect(TELEBIRR_MOCK_MARKER).toContain("__dropTelebirr");
  });
});
