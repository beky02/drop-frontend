// The parts of the browser entry that don't need a browser, so Node tests can import them (msw/browser can't).
import { HttpResponse } from "msw";
import { placeholderImageSvg } from "./fixtures";
import { isScenarioName, type ScenarioName, type ScenarioOptions } from "./scenarios";
import { checkMockUser, type MockDb, type MockUser } from "./store";

/** Where a Playwright test puts the scenarios a page starts with: `addInitScript(() => sessionStorage.setItem(…))`. */
export const SCENARIO_STORAGE_KEY = "drop.mocks";

export type ScenarioEntry = [name: ScenarioName, options: ScenarioOptions];

/**
 * The mock user's consent and preferences (F02b): a test presets them before load (`{"consentVersion": null}` for a
 * first-time user), and the browser mock writes them back after every change, so they survive a reload like a
 * server's. Everything else starts from the sample data on each load. `.v2` since the sample user reads English
 * (ADR-F08): users saved under the old key would keep the tab in Amharic.
 */
export const USER_STORAGE_KEY = "drop.mocks.user.v2";

/** `{"consentVersion":null}` → a checked MockUser; nothing stored → undefined; anything else throws. */
export function parseUserPreset(raw: string | null): MockUser | undefined {
  if (raw === null || raw === "") return undefined;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    throw new Error(
      `sessionStorage["${USER_STORAGE_KEY}"] must be JSON, e.g. {"consentVersion": null}.`,
    );
  }
  return checkMockUser(value);
}

/** `["drop:NOT_FOUND", ["join:INSUFFICIENT_FUNDS", { shortfallSantim: 900 }]]` → entries; anything else throws. */
export function parseScenarioList(raw: string | null): ScenarioEntry[] {
  if (raw === null || raw === "") return [];
  let list: unknown;
  try {
    list = JSON.parse(raw);
  } catch {
    throw new Error(
      `sessionStorage["${SCENARIO_STORAGE_KEY}"] must be JSON, e.g. ["drop:NOT_FOUND"].`,
    );
  }
  if (!Array.isArray(list)) {
    throw new Error(
      `sessionStorage["${SCENARIO_STORAGE_KEY}"] must be an array of scenario names.`,
    );
  }
  return list.map((item): ScenarioEntry => {
    const [name, options] = Array.isArray(item) ? item : [item, {}];
    if (!isScenarioName(name)) throw new Error(`Unknown mock scenario ${JSON.stringify(name)}.`);
    return [name, (options ?? {}) as ScenarioOptions];
  });
}

/**
 * The fake live server's scope a Playwright test picked (F05b): one server serves parallel tests, and each scope has
 * its own sockets, scripts and network faults. `addInitScript(() => sessionStorage.setItem("drop.mocks.live", id))`.
 */
export const LIVE_SCOPE_STORAGE_KEY = "drop.mocks.live";

const LIVE_SCOPE = /^[A-Za-z0-9_-]{1,64}$/;

/** The `url` mock tickets carry: the fake server's, in the stored scope (none stored → its default scope). */
export function liveTicketUrl(liveUrl: string, rawScope: string | null): string {
  if (rawScope === null || rawScope === "") return liveUrl;
  if (!LIVE_SCOPE.test(rawScope)) {
    throw new Error(
      `sessionStorage["${LIVE_SCOPE_STORAGE_KEY}"] must be 1–64 letters, digits, - or _; got ${JSON.stringify(rawScope)}.`,
    );
  }
  const url = new URL(liveUrl);
  url.searchParams.set("scope", rawScope);
  return url.toString();
}

/** True for the API's own URLs (the base itself, a path below it, or its query) — not a look-alike prefix. */
export function isApiRequest(url: string, baseUrl: string): boolean {
  const base = baseUrl.replace(/\/+$/, "");
  return url === base || url.startsWith(`${base}/`) || url.startsWith(`${base}?`);
}

/** The placeholder SVG for a product image URL from the sample data, or null for any other URL. */
export function placeholderImageResponse(url: string, db: MockDb): Response | null {
  const product = Object.values(db.drops)
    .map((drop) => drop.product)
    // Every photo the API sends for a product: `image`, `images`, and the card and row sizes (B19, F25's fixtures);
    // B36 (0.13.45, F90b): every photo's thumbnail (`imagesSmall`) and a kit row's own picture.
    .find(
      (p) =>
        p.image === url ||
        p.images.includes(url) ||
        p.imageSmall === url ||
        p.imageMedium === url ||
        (p.imagesSmall ?? []).includes(url) ||
        p.items.some((item) => item.imageSmall === url),
    );
  if (!product) return null;
  return new HttpResponse(placeholderImageSvg(product.name), {
    headers: { "Content-Type": "image/svg+xml" },
  });
}
