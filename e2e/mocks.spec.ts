import { expect, test, type Page } from "@playwright/test";
import { MOCK_BASE_URL } from "../packages/api/src/constants";
// Type only: brings the `window.__dropMocks` declaration (`MockControls`), nothing runs from it here.
import type {} from "../packages/api/src/mocks/browser";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";

// F01d AC 1: in a mock build (the static project serves one) the MSW worker answers the page's API requests from
// F01c's mocks, and the scenarios a test picks apply. `window.__dropMocks` exists only in mock builds.

const open = async (page: Page, path = "/") => {
  await page.goto(path);
  await page.waitForFunction(() => window.__dropMocks?.ready === true);
};

/** A request from the page, as the app's client would send it. */
const call = (page: Page, method: string, path: string, key = false) =>
  page.evaluate(
    async ({ url, method, key }) => {
      const headers: Record<string, string> = key ? { "Idempotency-Key": crypto.randomUUID() } : {};
      const response = await fetch(url, { method, headers });
      const type = response.headers.get("content-type") ?? "";
      return {
        status: response.status,
        type,
        body: type.includes("json") ? await response.json() : null,
      };
    },
    { url: `${MOCK_BASE_URL}${path}`, method, key },
  );

test.describe("mock mode", () => {
  test("in mock mode the MSW worker answers a request from the page", async ({ page }) => {
    await open(page);
    const me = await call(page, "GET", "/me");
    expect(me.status).toBe(200);
    expect(me.body).toMatchObject({ handle: "Selam_42", phoneMasked: "+251 9•• ••• •42" });
  });

  test("a scenario set before the page loads applies", async ({ page }) => {
    await page.addInitScript(() =>
      window.sessionStorage.setItem("drop.mocks", JSON.stringify(["drop:NOT_FOUND"])),
    );
    await open(page, "/drop/?code=DR-ZZZZZ");
    const detail = await call(page, "GET", `/drops/${FIXTURE_IDS.galaxy}`);
    expect([detail.status, detail.type, detail.body?.code]).toEqual([
      404,
      "application/problem+json",
      "NOT_FOUND",
    ]);
  });

  test("a scenario applied at runtime applies, and reset() clears it", async ({ page }) => {
    await open(page);
    await page.evaluate(() => window.__dropMocks!.use("join:JOIN_CLOSED"));
    const refused = await call(page, "POST", `/drops/${FIXTURE_IDS.lgTv}/registrations`, true);
    expect([refused.status, refused.body?.code]).toEqual([409, "JOIN_CLOSED"]);

    await page.evaluate(() => window.__dropMocks!.reset());
    const joined = await call(page, "POST", `/drops/${FIXTURE_IDS.lgTv}/registrations`, true);
    expect(joined.status).toBe(201);
  });

  test("reset() keeps the scenarios the page started with", async ({ page }) => {
    await page.addInitScript(() =>
      window.sessionStorage.setItem("drop.mocks", JSON.stringify(["drop:NOT_FOUND"])),
    );
    await open(page);
    await page.evaluate(() => window.__dropMocks!.use("me:NETWORK"));
    await page.evaluate(() => window.__dropMocks!.reset());
    expect((await call(page, "GET", "/me")).status).toBe(200);
    expect((await call(page, "GET", `/drops/${FIXTURE_IDS.galaxy}`)).status).toBe(404);
  });

  test("an unmocked API request is refused by the worker (500) without reaching a network, and is recorded", async ({
    page,
  }) => {
    // A request the service worker sends out itself is a passthrough to the network.
    const leaked: string[] = [];
    page.context().on("request", (request) => {
      if (request.serviceWorker() && request.url().startsWith(MOCK_BASE_URL)) {
        leaked.push(request.url());
      }
    });
    await open(page);
    const refused = await call(page, "GET", "/no-such-operation");
    expect(refused.status).toBe(500);
    expect(refused.body).toMatchObject({
      message: `No mock answers GET ${MOCK_BASE_URL}/no-such-operation`,
    });
    expect(await page.evaluate(() => window.__dropMocks!.unhandled)).toEqual([
      `GET ${MOCK_BASE_URL}/no-such-operation`,
    ]);
    expect(leaked).toEqual([]);
  });

  test("a bad scenario list stops the mocks before any worker is registered, and says why", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    await page.addInitScript(() => window.sessionStorage.setItem("drop.mocks", '["drop:GONE"]'));
    await page.goto("/");
    await expect.poll(() => errors.join("\n")).toContain("drop:GONE");
    expect(await page.evaluate(() => window.__dropMocks)).toBeUndefined();
    const registrations = await page.evaluate(
      async () => (await navigator.serviceWorker.getRegistrations()).length,
    );
    expect(registrations).toBe(0);
  });

  test("product images are served by the worker", async ({ page }) => {
    await open(page);
    const detail = await call(page, "GET", `/drops/${FIXTURE_IDS.galaxy}`);
    const url = (detail.body as { product: { image: string } }).product.image;
    const svg = await page.evaluate(async (src) => {
      const response = await fetch(src);
      return {
        status: response.status,
        type: response.headers.get("content-type"),
        text: await response.text(),
      };
    }, url);
    expect(svg).toMatchObject({ status: 200, type: "image/svg+xml" });
    expect(svg.text).toContain(">Galaxy A17<");
  });
});
