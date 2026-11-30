// The claim on the mock (F32b plan D12, contract 0.13.16): a phone account types the recipient's name on its first
// call, a telebirr KYC name is read-only, and the checks run in the contract's order: the body's rules (422 VALIDATION),
// then the state (409 INVALID_STATE), then the name (422 NAME_REQUIRED / NAME_LOCKED).
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createApiClient } from "../../../client";
import { idempotencyHeader, newIdempotencyKey } from "../../../idempotency";
import { toProblem, unwrap } from "../../../problem";
import { FIXTURE_IDS, MOCK_BASE_URL } from "../../index";
import { setupMockServer } from "../../node";

const mock = setupMockServer({ now: () => new Date("2026-11-20T11:45:30.000Z") });
beforeAll(() => mock.listen());
afterEach(() => mock.reset());
afterAll(() => mock.close());

const api = createApiClient({
  baseUrl: MOCK_BASE_URL,
  getToken: () => "mock-access-token-for-tests",
});
const { won } = FIXTURE_IDS;
const PHONE = "+251912345142";

const claim = (body: Record<string, unknown>) =>
  unwrap(
    api.POST("/awards/{dropId}/claim", {
      params: { path: { dropId: won }, header: idempotencyHeader(newIdempotencyKey()) },
      body: body as { contactPhone: string },
    }),
  );
const refused = (body: Record<string, unknown>) =>
  claim(body).then(
    () => null,
    (error: unknown) => toProblem(error).code,
  );
const read = () => unwrap(api.GET("/awards/{dropId}", { params: { path: { dropId: won } } }));

/**
 * The sample's user is a phone account (phase 1, since F30e): no KYC name, so the claim's name is typed (0.13.16). A
 * telebirr account (phase 2's login) has telebirr's KYC name on Me and on the claim, read-only.
 */
function telebirrAccount() {
  mock.db.me.displayName = "Selam Tesfaye";
  mock.db.me.verification = "TELEBIRR_KYC";
  mock.db.claims[won]!.recipientName = "Selam Tesfaye";
}

describe("POST /awards/{dropId}/claim with a typed name (mock, F32b)", () => {
  it("a phone account's claim is nameless and its name editable until it is confirmed", async () => {
    expect(await read()).toMatchObject({
      recipientName: null,
      nameEditable: true,
      detailsEditable: true,
    });
  });

  it("its first call needs the name (NAME_REQUIRED); with it, the claim is confirmed under that name", async () => {
    expect(await refused({ contactPhone: PHONE })).toBe("NAME_REQUIRED");
    const answer = await claim({ contactPhone: PHONE, recipientName: "Selam Bekele" });
    expect(answer).toMatchObject({
      status: "DETAILS_CONFIRMED",
      recipientName: "Selam Bekele",
      nameEditable: true,
    });
    expect(answer.confirmedAt).not.toBeNull();
  });

  it("a later call may leave the name out (kept) or send a new one (replaces it)", async () => {
    await claim({ contactPhone: PHONE, recipientName: "Selam Bekele" });
    expect((await claim({ contactPhone: "+251911000001" })).recipientName).toBe("Selam Bekele");
    expect((await claim({ contactPhone: PHONE, recipientName: "ሰላም በቀለ" })).recipientName).toBe(
      "ሰላም በቀለ",
    );
  });

  it("a name outside config.claimName, or null, is VALIDATION, before the state and the name", async () => {
    for (const recipientName of ["Se", "1Selam", "Selam_42", "S".repeat(61), null, 42]) {
      expect(await refused({ contactPhone: PHONE, recipientName })).toBe("VALIDATION");
    }
    expect(await refused({ contactPhone: PHONE, recipientName: "Selam Bekele", extra: 1 })).toBe(
      "VALIDATION",
    );
    // The body's rules before the state: a bad name on a delivered claim is still VALIDATION.
    mock.db.claims[won]!.status = "DELIVERY_AGREED";
    expect(await refused({ contactPhone: PHONE, recipientName: "1" })).toBe("VALIDATION");
    expect(await refused({ contactPhone: PHONE })).toBe("INVALID_STATE");
  });

  it("a KYC name is read-only: sending any name is NAME_LOCKED, after the state", async () => {
    telebirrAccount();
    expect(await read()).toMatchObject({ recipientName: "Selam Tesfaye", nameEditable: false });
    expect(await refused({ contactPhone: PHONE, recipientName: "Selam Tesfaye" })).toBe(
      "NAME_LOCKED",
    );
    expect((await claim({ contactPhone: PHONE })).recipientName).toBe("Selam Tesfaye");
    mock.db.claims[won]!.status = "DELIVERY_AGREED";
    expect(await refused({ contactPhone: PHONE, recipientName: "Selam Tesfaye" })).toBe(
      "INVALID_STATE",
    );
  });

  it("the typed name never reaches the mock's request log", async () => {
    await claim({ contactPhone: PHONE, recipientName: "Selam Bekele" });
    expect(JSON.stringify(mock.log)).not.toContain("Selam Bekele");
  });
});

describe("PUT /awards/{dropId}/photo-consent (mock, B23c)", () => {
  const put = (body: unknown) =>
    unwrap(
      api.PUT("/awards/{dropId}/photo-consent", {
        params: { path: { dropId: won }, header: idempotencyHeader(newIdempotencyKey()) },
        body: body as { show: boolean },
      }),
    );

  it("stores the winner's choice and answers the claim with it", async () => {
    expect((await put({ show: true })).showDeliveryPhoto).toBe(true);
    expect((await put({ show: false })).showDeliveryPhoto).toBe(false);
  });

  it("a body that isn't exactly {show: boolean} is VALIDATION, and nothing changes (review C3)", async () => {
    for (const body of [{}, { show: "yes" }, { show: true, extra: 1 }, null]) {
      const refusedWith = await put(body).then(
        () => null,
        (error: unknown) => toProblem(error).code,
      );
      expect(refusedWith, JSON.stringify(body)).toBe("VALIDATION");
    }
    expect((await read()).showDeliveryPhoto).toBe(false);
  });

  // 0.13.30 (B23c): the server's order ahead of the key: the body, then the consent for `show: true` only.
  const refusal = (body: unknown) =>
    put(body).then(
      () => null,
      (error: unknown) => toProblem(error).code,
    );

  it("show: true while the rules wait is 403 CONSENT_REQUIRED, and nothing changes (0.13.30)", async () => {
    mock.db.me.consentVersion = null;
    expect(await refusal({ show: true })).toBe("CONSENT_REQUIRED");
    expect((await read()).showDeliveryPhoto).toBe(false);
  });

  it("show: false is never gated behind the consent: the withdrawal goes through (0.13.30)", async () => {
    expect((await put({ show: true })).showDeliveryPhoto).toBe(true);
    mock.db.me.consentVersion = null;
    expect((await put({ show: false })).showDeliveryPhoto).toBe(false);
  });

  it("a bad body is 422 before the consent: the body first, as the server orders them (0.13.30)", async () => {
    mock.db.me.consentVersion = null;
    expect(await refusal({ show: "yes" })).toBe("VALIDATION");
  });
});
