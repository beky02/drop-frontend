import { describe, expect, it, vi } from "vitest";
import { MOCK_BASE_URL } from "../constants";
import { createMockApi } from "./index";
import { LOCAL_LIVE_PORT, LOCAL_LIVE_URL } from "./index";
import {
  LIVE_SCOPE_STORAGE_KEY,
  SCENARIO_STORAGE_KEY,
  USER_STORAGE_KEY,
  isApiRequest,
  liveTicketUrl,
  parseScenarioList,
  parseUserPreset,
  placeholderImageResponse,
} from "./browser-support";

describe("the mock user a Playwright test presets before the page loads (F02b)", () => {
  it(`reads consent and preferences from sessionStorage["${USER_STORAGE_KEY}"]`, () => {
    // Not "drop.mocks.user": tabs still hold users saved there with the old Amharic default (ADR-F08).
    expect(USER_STORAGE_KEY).toBe("drop.mocks.user.v2");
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

  it("answers B36's pictures too: every thumbnail (imagesSmall) and a kit row's own (items[].imageSmall), F90b", async () => {
    const { db } = createMockApi();
    const tv = Object.values(db.drops).find((drop) => drop.product.name === 'LG 55" TV')!;
    const row = "https://cdn.drop.test/products/smart-tv-row.svg";
    tv.product.items = [{ qty: 2, name: "Smart TV", imageSmall: row }];
    expect(tv.product.imagesSmall).toHaveLength(2);
    for (const url of [...tv.product.imagesSmall, row]) {
      const response = placeholderImageResponse(url, db);
      expect(response?.status, url).toBe(200);
      expect(await response?.text()).toContain(">LG 55 TV<");
    }
  });

  it("answers the card and row sizes too (imageMedium, imageSmall: the cards show them, F26a)", async () => {
    const { db } = createMockApi();
    const galaxy = Object.values(db.drops).find((drop) => drop.product.name === "Galaxy A17")!;
    for (const url of [galaxy.product.imageMedium, galaxy.product.imageSmall]) {
      expect(url).toBeTruthy();
      const response = placeholderImageResponse(url!, db);
      expect(response?.status).toBe(200);
      expect(await response?.text()).toContain(">Galaxy A17<");
    }
  });
});

describe("where mock tickets point (F05b)", () => {
  it("at the local fake live server, in the scope a Playwright test picked", () => {
    expect(LOCAL_LIVE_URL).toBe(`ws://127.0.0.1:${LOCAL_LIVE_PORT}/v1/live`);
    expect(new URL(LOCAL_LIVE_URL).port).toBe(String(LOCAL_LIVE_PORT));
    expect(LIVE_SCOPE_STORAGE_KEY).toBe("drop.mocks.live");
    expect(liveTicketUrl(LOCAL_LIVE_URL, null)).toBe(LOCAL_LIVE_URL);
    expect(liveTicketUrl(LOCAL_LIVE_URL, "")).toBe(LOCAL_LIVE_URL);
    expect(liveTicketUrl(LOCAL_LIVE_URL, "socket-3_a")).toBe(`${LOCAL_LIVE_URL}?scope=socket-3_a`);
  });

  it("on this checkout's port: NEXT_PUBLIC_FAKE_LIVE_PORT, which the build inlines, else the main checkout's 4175 (F20a)", async () => {
    try {
      vi.stubEnv("NEXT_PUBLIC_FAKE_LIVE_PORT", "29841");
      vi.resetModules();
      const lane = await import("./live-url");
      expect([lane.LOCAL_LIVE_PORT, lane.LOCAL_LIVE_URL]).toEqual([
        29841,
        "ws://127.0.0.1:29841/v1/live",
      ]);
      vi.stubEnv("NEXT_PUBLIC_FAKE_LIVE_PORT", "");
      vi.resetModules();
      const main = await import("./live-url");
      expect([main.LOCAL_LIVE_PORT, main.LOCAL_LIVE_URL]).toEqual([
        4175,
        "ws://127.0.0.1:4175/v1/live",
      ]);
    } finally {
      vi.unstubAllEnvs();
      vi.resetModules();
    }
  });

  it("refuses a scope that isn't 1–64 letters, digits, - or _ (nothing else reaches the URL)", () => {
    for (const raw of ["a b", "x&ticket=1", "../x", "é", "a".repeat(65)]) {
      expect(() => liveTicketUrl(LOCAL_LIVE_URL, raw)).toThrow(/drop\.mocks\.live/);
    }
  });

  it("a mock answers a request without intercepting the network (fetch), so a Node test can open real sockets too", async () => {
    const api = createMockApi({ liveUrl: `${LOCAL_LIVE_URL}?scope=t1` });
    // 0.13.0 (B21): a ticket needs a session.
    const post = () =>
      api.fetch(
        new Request(`${MOCK_BASE_URL}/live/ticket`, {
          method: "POST",
          headers: { Authorization: "Bearer mock-access-1" },
        }),
      );
    const first = await (await post()).json();
    const second = await (await post()).json();
    expect(first).toMatchObject({ ticket: "mock-ticket-1", url: `${LOCAL_LIVE_URL}?scope=t1` });
    expect(second.ticket).toBe("mock-ticket-2");
    expect(api.log.map((entry) => entry.op)).toEqual(["POST /live/ticket", "POST /live/ticket"]);
    // An unhandled request says so loudly (review C4): a wrong URL must not read as a refused answer quietly.
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const missing = await api.fetch(new Request(`${MOCK_BASE_URL}/no-such-operation`));
    expect([missing.status, await missing.text()]).toEqual([
      500,
      `No mock answers GET ${MOCK_BASE_URL}/no-such-operation`,
    ]);
    expect(errors.mock.calls).toEqual([
      [`[mock] No mock answers GET ${MOCK_BASE_URL}/no-such-operation`],
    ]);
  });
});
