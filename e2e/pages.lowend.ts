// F12e: Home's and Detail's TTI under the low-end profile (e2e/lowend.ts), on the live build served the way production
// serves it (deploy/nginx's rendered conf in nginx 1.27: its gzip, headers and CSP; playwright.budgets.config.ts)
// against drop-backend running locally: `pnpm budgets:pages`, after `make seed-drop`. A new phone account (a fresh
// number), signed in as the app keeps a session; each run a cold browser context. Out of `pnpm verify`.
import { randomInt, randomUUID } from "node:crypto";
import { devices, expect, test, type APIRequestContext, type Page } from "@playwright/test";
import {
  BUDGET_PROFILE,
  PROFILES,
  RUNS,
  TTI_BUDGET_MS,
  observe,
  record,
  throttle,
  type Profile,
} from "./lowend";
import { isLocalBackend } from "./local-backend";
import { SESSION_STORAGE_KEY } from "../apps/miniapp/src/lib/session-keys";

const API = (process.env.SMOKE_API_BASE_URL ?? "http://localhost:8000/v1").replace(/\/+$/, "");
const SMS_SINK = (process.env.SMOKE_SMS_SINK_URL ?? "http://127.0.0.1:9091").replace(/\/+$/, "");
const PHONE = `+2519${String(randomInt(0, 100_000_000)).padStart(8, "0")}`;

// Not serial: a page over its budget mustn't stop the others' numbers (a new worker signs up again).
let session: { accessToken: string; refreshToken: string } | undefined;
let detail: { code: string; name: string } | undefined;

/** A new phone account through drop-backend's own sign-up (its SMS sink's code), as F33's screens make one. */
async function signUp(request: APIRequestContext) {
  const messages = async () =>
    (await (await request.get(`${SMS_SINK}/messages`)).json()) as { to: string; text: string }[];
  const since = (await messages()).length;
  const asked = await request.post(`${API}/auth/otp/request`, {
    data: { phone: PHONE, channel: "sms", locale: "en" },
  });
  expect(asked.status(), await asked.text()).toBe(202);
  let code: string | undefined;
  await expect
    .poll(async () => {
      code = (await messages())
        .slice(since)
        .filter((m) => m.to.replace(/\D/g, "").endsWith(PHONE.slice(-9)))
        .at(-1)
        ?.text.match(/\b(\d{6})\b/)?.[1];
      return code;
    })
    .toMatch(/^\d{6}$/);
  const verified = await request.post(`${API}/auth/otp/verify`, {
    headers: { "Idempotency-Key": randomUUID() },
    data: { phone: PHONE, code },
  });
  expect(verified.status(), await verified.text()).toBe(200);
  const config = await (await request.get(`${API}/config`)).json();
  const signedUp = await request.post(`${API}/auth/signup`, {
    headers: { "Idempotency-Key": randomUUID() },
    data: {
      signupToken: (await verified.json()).signupToken,
      handle: `Lowend${String(randomInt(0, 100_000)).padStart(5, "0")}`,
      locale: "en",
      smsReminders: false,
      isAdult: true,
      consentVersion: config.consent.currentVersion,
    },
  });
  expect(signedUp.status(), await signedUp.text()).toBe(201);
  return (await signedUp.json()) as { accessToken: string; refreshToken: string };
}

/** The session's next pair (POST /auth/refresh): its access token good for the next 15 minutes. */
async function refreshed(request: APIRequestContext, from: { refreshToken: string }) {
  const answer = await request.post(`${API}/auth/refresh`, {
    data: { refreshToken: from.refreshToken },
  });
  expect(answer.status(), await answer.text()).toBe(200);
  return (await answer.json()) as { accessToken: string; refreshToken: string };
}

test.beforeAll(async ({ request }) => {
  // It signs up a random +2519… number: only ever against a drop-backend on this machine (F12e SEC3; F12f).
  expect(isLocalBackend(API), `SMOKE_API_BASE_URL must be this machine's: ${API}`).toBe(true);
  const health = await request.get(`${API.replace(/\/v1$/, "")}/healthz`).catch(() => null);
  expect(health?.ok(), `drop-backend isn't answering at ${API}`).toBe(true);
  session = await signUp(request);
  const upcoming = await request.get(`${API}/drops?status=upcoming`, {
    headers: { Authorization: `Bearer ${session.accessToken}` },
  });
  const drop = (
    (await upcoming.json()).items as { code: string; status: string; product: { name: string } }[]
  ).find((item) => item.status === "SCHEDULED");
  expect(drop, "no upcoming drop: `make seed-drop` first").toBeTruthy();
  detail = { code: drop!.code, name: drop!.product.name };
});

/** Each page, and what proves the run measured it (review Q1): not a sign-in, an error or another page. */
const PAGES = [
  {
    name: "Home",
    path: () => "/",
    loaded: async (page: Page) => {
      await expect(page).toHaveURL(/\/$/);
      await expect(page.locator('a[href*="/drop/?code="]').first()).toBeVisible();
    },
  },
  {
    name: "Detail",
    path: () => `/drop/?code=${detail!.code}`,
    loaded: async (page: Page) => {
      await expect(page).toHaveURL(new RegExp(`/drop/\\?code=${detail!.code}`));
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(detail!.name);
    },
  },
];

for (const profile of Object.keys(PROFILES) as Profile[]) {
  for (const target of PAGES) {
    test(`${target.name} · ${PROFILES[profile].label} · 4× CPU: TTI over ${RUNS} cold loads`, async ({
      browser,
      request,
    }, testInfo) => {
      test.setTimeout(RUNS * 90_000);
      const runs = [];
      for (let i = 0; i < RUNS; i += 1) {
        // A fresh pair per cold run: an access token that expired in an earlier run's app would make that app rotate the
        // refresh token, and the next run, seeded with the old one, would be signed out (another screen measured).
        session = await refreshed(request, session!);
        const context = await browser.newContext({
          ...devices["Pixel 5"],
          viewport: { width: 360, height: 800 },
          baseURL: testInfo.project.use.baseURL,
        });
        const page = await context.newPage();
        await page.addInitScript(
          ({ key, value }) => {
            if (!window.sessionStorage.getItem(key)) window.sessionStorage.setItem(key, value);
          },
          {
            key: SESSION_STORAGE_KEY,
            value: JSON.stringify({ ...session, consentRequired: false }),
          },
        );
        const measure = await observe(page);
        await throttle(page, profile);
        await page.goto(target.path(), { waitUntil: "commit" });
        runs.push(await measure());
        await target.loaded(page);
        await context.close();
      }
      const tti = record(testInfo, target.name, profile, runs);
      if (profile === BUDGET_PROFILE) {
        expect
          .soft(tti, `${target.name}: TTI under ${TTI_BUDGET_MS} ms on ${PROFILES[profile].label}`)
          .not.toBeNull();
        if (tti !== null) expect.soft(tti).toBeLessThan(TTI_BUDGET_MS);
      }
    });
  }
}
