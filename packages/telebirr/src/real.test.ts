import { describe, expect, it, vi } from "vitest";
import { TelebirrError } from "./bridge";
import { createTelebirrBridge, findNativeBridge, type TelebirrNative } from "./real";

function fakeNative(overrides: Partial<TelebirrNative> = {}): TelebirrNative {
  return {
    getAuthCode: vi.fn(async () => "code-from-telebirr"),
    pay: vi.fn(async () => "success" as const),
    close: vi.fn(),
    ...overrides,
  };
}

describe("the real telebirr bridge", () => {
  it("is in telebirr only when the native bridge exists", () => {
    expect(createTelebirrBridge(fakeNative()).isInTelebirr()).toBe(true);
    expect(createTelebirrBridge(undefined).isInTelebirr()).toBe(false);
  });

  it("returns the native auth code, asking the bridge on every call (a code is used once)", async () => {
    const native = fakeNative();
    const bridge = createTelebirrBridge(native);
    await expect(bridge.getAuthCode()).resolves.toBe("code-from-telebirr");
    await bridge.getAuthCode();
    expect(native.getAuthCode).toHaveBeenCalledTimes(2);
  });

  it("outside telebirr getAuthCode fails as unavailable, and nothing falls back to a mock", async () => {
    const error = await createTelebirrBridge(undefined)
      .getAuthCode()
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(TelebirrError);
    expect((error as TelebirrError).reason).toBe("unavailable");
  });

  it("an empty code or a failing bridge is a failed sign-in; the code never appears in the error", async () => {
    const empty = createTelebirrBridge(fakeNative({ getAuthCode: async () => "" }));
    await expect(empty.getAuthCode()).rejects.toMatchObject({ reason: "failed" });

    // A native error that quotes the code (or the user's details) must not travel on in the cause.
    const throwing = createTelebirrBridge(
      fakeNative({
        getAuthCode: async () => {
          throw new Error("rejected auth code code-from-telebirr for +251912345142");
        },
      }),
    );
    const error = await throwing.getAuthCode().catch((e: unknown) => e);
    expect(error).toMatchObject({ name: "TelebirrError", reason: "failed" });
    expect((error as Error).cause).toBeUndefined();
    expect(`${String(error)} ${(error as Error).message}`).not.toMatch(/code-from|\+251/);
  });

  it("a user who declines is cancelled, not failed", async () => {
    const declined = createTelebirrBridge(
      fakeNative({
        getAuthCode: async () => {
          throw new TelebirrError("cancelled");
        },
      }),
    );
    await expect(declined.getAuthCode()).rejects.toMatchObject({ reason: "cancelled" });
  });

  it("pay passes the server's payload through unchanged and returns only the sheet's outcome", async () => {
    const native = fakeNative({ pay: vi.fn(async () => "cancelled" as const) });
    const payload = Object.freeze({ rawRequest: "signed-by-drop-backend", nested: { a: 1 } });
    await expect(createTelebirrBridge(native).pay(payload)).resolves.toBe("cancelled");
    expect(native.pay).toHaveBeenCalledWith(payload);
    expect(vi.mocked(native.pay).mock.calls[0]?.[0]).toBe(payload);
  });

  it("pay reads an unknown answer or a thrown error as failed", async () => {
    const odd = createTelebirrBridge(fakeNative({ pay: async () => "PAID" as never }));
    await expect(odd.pay({})).resolves.toBe("failed");
    const throwing = createTelebirrBridge(
      fakeNative({
        pay: async () => {
          throw new Error("sheet crashed");
        },
      }),
    );
    await expect(throwing.pay({})).resolves.toBe("failed");
  });

  it("pay outside telebirr fails as unavailable", async () => {
    await expect(createTelebirrBridge(undefined).pay({})).rejects.toMatchObject({
      reason: "unavailable",
    });
  });

  it("close asks the native bridge, and is a no-op outside telebirr", () => {
    const native = fakeNative();
    createTelebirrBridge(native).close();
    expect(native.close).toHaveBeenCalledTimes(1);
    expect(() => createTelebirrBridge(undefined).close()).not.toThrow();
  });

  it("finds no native bridge until Ethio Telecom confirms its names (docs/telebirr.md Q1/Q2)", () => {
    expect(findNativeBridge({})).toBeUndefined();
  });
});
