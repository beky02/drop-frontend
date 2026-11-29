import { expect, type Page } from "@playwright/test";
import type {} from "../packages/api/src/mocks/browser";
import { FIRST_TIME_USER, MESSAGES, presetLocale, type Locale } from "./routes";

// The consent view at /welcome (F33a; F02c's A1 before it) in a mock build: how e2e/welcome.spec.ts's state and flow
// tests reach each state. `holdRequests` is every area's.

declare global {
  interface Window {
    /** e2e only: requests held on their way out of the page (holdRequests). */
    __e2eHold?: {
      held: number;
      release(answer?: { status: number; code: string; headers?: Record<string, string> }): void;
    };
  }
}

/**
 * Holds every request whose path ends with `path` on its way out of the page until `release()`, which passes it on —
 * or answers it with a problem+json of its own (a status the contract doesn't declare). A fetch wrapper, because the
 * MSW worker answers inside the service worker, where `page.route()` doesn't see the requests. **One-shot and sticky:**
 * `release()` decides for every request to that path for the rest of the page load (later ones get the same answer at
 * once), and `held()` counts from the start — enough for a state screenshot, not for a retry that must succeed.
 */
export async function holdRequests(page: Page, path: string) {
  await page.addInitScript((path) => {
    const send = window.fetch.bind(window);
    let open!: (answer?: {
      status: number;
      code: string;
      headers?: Record<string, string>;
    }) => void;
    const gate = new Promise<
      { status: number; code: string; headers?: Record<string, string> } | undefined
    >((resolve) => (open = resolve));
    const hold = {
      held: 0,
      release: (answer?: { status: number; code: string; headers?: Record<string, string> }) =>
        open(answer),
    };
    window.__e2eHold = hold;
    window.fetch = async (input, init) => {
      const request = new Request(input, init);
      if (!new URL(request.url).pathname.endsWith(path)) return send(request);
      hold.held += 1;
      const answer = await gate;
      if (!answer) return send(request);
      const body = {
        type: "about:blank",
        title: answer.code,
        status: answer.status,
        code: answer.code,
      };
      return new Response(JSON.stringify(body), {
        status: answer.status,
        headers: { "Content-Type": "application/problem+json", ...answer.headers },
      });
    };
  }, path);
  return {
    held: () => page.waitForFunction(() => (window.__e2eHold?.held ?? 0) > 0),
    release: (answer?: { status: number; code: string; headers?: Record<string, string> }) =>
      page.evaluate((answer) => window.__e2eHold!.release(answer), answer),
  };
}

/** Signed in as a first-time user: the session is up and `/me` has answered (LocaleSync asks after sign-in). */
export async function openConsent(page: Page, locale: Locale, scenarios: string[] = []) {
  await presetLocale(page, locale, FIRST_TIME_USER);
  if (scenarios.length > 0) {
    await page.addInitScript(
      (value) => window.sessionStorage.setItem("drop.mocks", JSON.stringify(value)),
      scenarios,
    );
  }
  await page.goto("/welcome/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(MESSAGES[locale].welcome.title);
  await page.waitForFunction(() =>
    window.__dropMocks?.log.some((entry) => entry.op === "GET /me" && entry.status === 200),
  );
}

export const CONSENT_STATES = ["unchecked", "checked", "sending", "error", "offline"] as const;
export type ConsentState = (typeof CONSENT_STATES)[number];

/** Ticks the 18+ card (its checkbox is visually hidden inside the card, which is the hit area). */
export async function tickAdult(page: Page, locale: Locale) {
  const copy = MESSAGES[locale].welcome;
  await page.getByText(copy.adult).click();
  await expect(page.getByRole("checkbox", { name: copy.adult })).toBeChecked();
}

/**
 * The action is on screen without scrolling: the 18+ box, what the tap means and "Get started" lie inside the 360 × 800
 * viewport (plan decision 10, review D4) — by fitting, or by the pinned action area when a longer text needs a scroll.
 */
async function expectActionInView(page: Page, locale: Locale) {
  const copy = MESSAGES[locale].welcome;
  const height = page.viewportSize()!.height;
  // As the screen opens: Playwright's check() and click() scroll their target into view first.
  await page.evaluate(() => window.scrollTo(0, 0));
  for (const target of [
    page.getByRole("checkbox", { name: copy.adult }),
    page.getByText(copy.accept),
    page.getByRole("button", { name: copy.cta }),
  ]) {
    const box = (await target.boundingBox())!;
    expect(box.y, "above the screen").toBeGreaterThanOrEqual(0);
    expect(box.y + box.height, "below the screen").toBeLessThanOrEqual(height);
  }
}

/** Opens the consent view as a first-time user and brings it to `state`, with the action on screen. */
export async function reachConsentState(page: Page, locale: Locale, state: ConsentState) {
  await reachState(page, locale, state);
  await expectActionInView(page, locale);
}

async function reachState(page: Page, locale: Locale, state: ConsentState) {
  const copy = MESSAGES[locale].welcome;
  const hold =
    state === "sending" || state === "error" ? await holdRequests(page, "/me/consent") : null;
  await openConsent(page, locale, state === "offline" ? ["consent:NETWORK"] : []);
  const start = page.getByRole("button", { name: copy.cta });
  if (state === "unchecked") {
    await expect(start).toHaveAttribute("aria-disabled", "true");
    return;
  }
  await tickAdult(page, locale);
  await expect(start).not.toHaveAttribute("aria-disabled");
  if (state === "checked") return;

  await start.click();
  if (state === "offline") {
    await expect(page.getByRole("main").getByRole("alert")).toHaveText(copy.errorOffline);
    return;
  }
  await hold!.held();
  await expect(start).toHaveAttribute("aria-busy", "true");
  if (state === "sending") return;
  await hold!.release({ status: 500, code: "INTERNAL" });
  await expect(page.getByRole("main").getByRole("alert")).toHaveText(copy.error);
  await expect(start).not.toHaveAttribute("aria-busy");
}
