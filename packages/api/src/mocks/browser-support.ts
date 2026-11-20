// The parts of the browser entry that don't need a browser, so Node tests can import them (msw/browser can't).
import { HttpResponse } from "msw";
import { placeholderImageSvg } from "./fixtures";
import { isScenarioName, type ScenarioName, type ScenarioOptions } from "./scenarios";
import type { MockDb } from "./store";

/** Where a Playwright test puts the scenarios a page starts with: `addInitScript(() => sessionStorage.setItem(…))`. */
export const SCENARIO_STORAGE_KEY = "drop.mocks";

export type ScenarioEntry = [name: ScenarioName, options: ScenarioOptions];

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

/** True for the API's own URLs (the base itself, a path below it, or its query) — not a look-alike prefix. */
export function isApiRequest(url: string, baseUrl: string): boolean {
  const base = baseUrl.replace(/\/+$/, "");
  return url === base || url.startsWith(`${base}/`) || url.startsWith(`${base}?`);
}

/** The placeholder SVG for a product image URL from the sample data, or null for any other URL. */
export function placeholderImageResponse(url: string, db: MockDb): Response | null {
  const product = Object.values(db.drops)
    .map((drop) => drop.product)
    .find((p) => p.image === url || p.images.includes(url));
  if (!product) return null;
  return new HttpResponse(placeholderImageSvg(product.name), {
    headers: { "Content-Type": "image/svg+xml" },
  });
}
