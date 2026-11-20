import { describe, expect, it } from "vitest";
import { MOCK_BASE_URL } from "../constants";
import { createMockApi } from "./index";
import {
  SCENARIO_STORAGE_KEY,
  USER_STORAGE_KEY,
  isApiRequest,
  parseScenarioList,
  parseUserPreset,
  placeholderImageResponse,
} from "./browser-support";

describe("the mock user a Playwright test presets before the page loads (F02b)", () => {
  it(`reads consent and preferences from sessionStorage["${USER_STORAGE_KEY}"]`, () => {
    expect(USER_STORAGE_KEY).toBe("drop.mocks.user");
    expect(parseUserPreset(null)).toBeUndefined();
    expect(parseUserPreset("")).toBeUndefined();
    expect(parseUserPreset('{"consentVersion":null,"preferences":{"locale":"en"}}')).toEqual({
      consentVersion: null,
      preferences: { locale: "en" },
    });
  });

  it("refuses JSON it can't read and fields the user's record doesn't have", () => {
    expect(() => parseUserPreset("{")).toThrow(/drop\.mocks\.user/);
    expect(() => parseUserPreset('{"wallet":{"balanceSantim":1}}')).toThrow(/wallet/);
    expect(() => parseUserPreset('{"preferences":{"locale":"fr"}}')).toThrow(/locale/);
    expect(() => parseUserPreset('{"preferences":{"smsReminders":"yes"}}')).toThrow(/smsReminders/);
  });
});

describe("scenarios a Playwright test sets before the page loads", () => {
  it(`reads names, or [name, options] pairs, from sessionStorage["${SCENARIO_STORAGE_KEY}"]`, () => {
    expect(SCENARIO_STORAGE_KEY).toBe("drop.mocks");
    expect(parseScenarioList(null)).toEqual([]);
    expect(parseScenarioList("[]")).toEqual([]);
    expect(
      parseScenarioList(
        JSON.stringify(["drop:NOT_FOUND", ["join:INSUFFICIENT_FUNDS", { shortfallSantim: 900 }]]),
      ),
    ).toEqual([
      ["drop:NOT_FOUND", {}],
      ["join:INSUFFICIENT_FUNDS", { shortfallSantim: 900 }],
    ]);
  });

  it("refuses a list that isn't JSON, an unknown name, or anything else", () => {
    expect(() => parseScenarioList("drop:NOT_FOUND")).toThrow(/drop\.mocks/);
    expect(() => parseScenarioList('["drop:GONE"]')).toThrow(/drop:GONE/);
    expect(() => parseScenarioList('{"drop:NOT_FOUND": true}')).toThrow(/array/);
    expect(() => parseScenarioList("[42]")).toThrow(/42/);
  });
});

describe("which requests the worker must answer", () => {
  it("the API's own URLs only — not a look-alike host or path", () => {
    expect(isApiRequest(`${MOCK_BASE_URL}/me`, MOCK_BASE_URL)).toBe(true);
    expect(isApiRequest(`${MOCK_BASE_URL}/drops?status=live`, MOCK_BASE_URL)).toBe(true);
    expect(isApiRequest(MOCK_BASE_URL, MOCK_BASE_URL)).toBe(true);
    expect(isApiRequest("https://api.drop.test/v1evil/me", MOCK_BASE_URL)).toBe(false);
    expect(isApiRequest("http://127.0.0.1:4173/_next/static/chunks/a.js", MOCK_BASE_URL)).toBe(
      false,
    );
  });
});

describe("product placeholder images", () => {
  it("answers a product's image URL with an SVG naming the product, and nothing else", async () => {
    const { db } = createMockApi();
    const galaxy = Object.values(db.drops).find((drop) => drop.product.name === "Galaxy A17")!;
    const response = placeholderImageResponse(galaxy.product.image, db);
    expect(response?.status).toBe(200);
    expect(response?.headers.get("content-type")).toBe("image/svg+xml");
    expect(await response?.text()).toContain(">Galaxy A17<");
    expect(placeholderImageResponse("https://cdn.drop.test/products/unknown.svg", db)).toBeNull();
  });
});
