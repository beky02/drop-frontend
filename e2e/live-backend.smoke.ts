import { randomInt, randomUUID } from "node:crypto";
import { expect, test, type APIRequestContext } from "@playwright/test";
import { SMOKE_ORIGIN } from "../playwright.smoke.config";

// F25's real-backend smoke (`pnpm smoke`, README § "Real-backend smoke"): the mini-app's live build against
// drop-backend running locally on contract 0.13.4. It proves the wiring the mocks can't: the app reads drop-backend's
// `/config` across CORS, a phone account signs up and logs in with a code from drop-backend's SMS sink, and the drop
// list answers. The phone-login screens are F33, so sign-up and login go through the API here; each later screen
// task moves its own step into the app. Join and bid wait for B16a (the sign-up's demo credit; no faked balance).

const API = (process.env.SMOKE_API_BASE_URL ?? "http://localhost:8000/v1").replace(/\/+$/, "");
const SMS_SINK = (process.env.SMOKE_SMS_SINK_URL ?? "http://127.0.0.1:9091").replace(/\/+$/, "");

/** A fresh number per run (`+2519` and eight digits): drop-backend caps codes per number, so runs never share one. */
const PHONE = `+2519${String(randomInt(0, 100_000_000)).padStart(8, "0")}`;
/** Letters, then at most five digits (0.13.4's handle rule). */
const HANDLE = `Smoke${String(randomInt(0, 100_000)).padStart(5, "0")}`;

/** What the earlier steps learned, for the later ones (the steps run in order, `workers: 1`). */
const run: { consentVersion?: string; accessToken?: string } = {};

test.describe.configure({ mode: "serial" });

test.beforeAll(async ({ request }) => {
  const health = await request.get(`${API.replace(/\/v1$/, "")}/healthz`).catch(() => null);
  expect(
    health?.ok(),
    `drop-backend isn't answering at ${API}. Start it with \`CORS_ORIGINS=http://localhost:3000,http://localhost:3001,${SMOKE_ORIGIN} make dev\` in ../drop-backend.`,
  ).toBe(true);
  const sink = await request.get(`${SMS_SINK}/healthz`).catch(() => null);
  expect(
    sink?.ok(),
    `drop-backend's SMS sink isn't answering at ${SMS_SINK} (make dev starts it).`,
  ).toBe(true);
});

/** The code drop-backend's dev SMS sink got for `phone` after `since` messages (never a real SMS until B16b). */
async function codeFor(request: APIRequestContext, phone: string, since: number): Promise<string> {
  let code: string | undefined;
  await expect
    .poll(
      async () => {
        const messages = (await (await request.get(`${SMS_SINK}/messages`)).json()) as {
          to: string;
          text: string;
        }[];
        const mine = messages
          .slice(since)
          .filter((m) => m.to.replace(/\D/g, "").endsWith(phone.slice(-9)));
        code = mine.at(-1)?.text.match(/\b(\d{6})\b/)?.[1];
        return code;
      },
      {
        message: `no code reached the SMS sink for the number ending ${phone.slice(-3)}`,
        timeout: 10_000,
      },
    )
    .toMatch(/^\d{6}$/);
  return code!;
}

const sinkCount = async (request: APIRequestContext) =>
  ((await (await request.get(`${SMS_SINK}/messages`)).json()) as unknown[]).length;

/** Asks for a code and verifies it, as F33's screens will: one v4 key per verify. */
async function verifyByPhone(request: APIRequestContext) {
  const since = await sinkCount(request);
  const asked = await request.post(`${API}/auth/otp/request`, {
    data: { phone: PHONE, channel: "sms", locale: "en" },
  });
  expect(asked.status(), await asked.text()).toBe(202);
  const code = await codeFor(request, PHONE, since);
  const verified = await request.post(`${API}/auth/otp/verify`, {
    headers: { "Idempotency-Key": randomUUID() },
    data: { phone: PHONE, code },
  });
  expect(verified.status(), await verified.text()).toBe(200);
  return verified.json();
}

test("the live app reads drop-backend's /config at boot: phone login on, demo money", async ({
  page,
}) => {
  const config = page.waitForResponse((response) => response.url() === `${API}/config`);
  await page.goto("/");
  const answer = await config;
  expect(answer.status()).toBe(200);
  // The request left without a token (public) and came back across CORS to this origin.
  expect(answer.request().headers().authorization).toBeUndefined();
  expect(answer.headers()["access-control-allow-origin"]).toBe(SMOKE_ORIGIN);
  const body = await answer.json();
  expect(body.flags.otpLogin).toBe(true);
  console.log(
    `/config: flags ${JSON.stringify(body.flags)}, money ${JSON.stringify(body.money)}, minAppBuild ${body.minAppBuild}`,
  );
  run.consentVersion = body.consent.currentVersion;
});

test("the live app's Home lists drop-backend's drops", async ({ page }) => {
  const lists = page.waitForResponse((response) => response.url().startsWith(`${API}/drops?`));
  await page.goto("/");
  const answer = await lists;
  expect(answer.status()).toBe(200);
  const { items } = await answer.json();
  expect(Array.isArray(items)).toBe(true);
  console.log(`GET ${new URL(answer.url()).search}: ${items.length} drop(s)`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("a new phone account signs up with the SMS code", async ({ request }) => {
  const verified = await verifyByPhone(request);
  expect(verified.result).toBe("PROFILE_REQUIRED");
  const signup = await request.post(`${API}/auth/signup`, {
    headers: { "Idempotency-Key": randomUUID() },
    data: {
      signupToken: verified.signupToken,
      handle: HANDLE,
      locale: "en",
      smsReminders: false,
      isAdult: true,
      consentVersion: run.consentVersion,
    },
  });
  expect(signup.status(), await signup.text()).toBe(201);
  const session = await signup.json();
  const me = await request.get(`${API}/me`, {
    headers: { Authorization: `Bearer ${session.accessToken}` },
  });
  expect(me.status()).toBe(200);
  const profile = await me.json();
  expect(profile.handle).toBe(HANDLE);
  // Only the masked number comes back (rule 9).
  expect(JSON.stringify(profile)).not.toContain(PHONE.slice(4));
  const wallet = await request.get(`${API}/wallet`, {
    headers: { Authorization: `Bearer ${session.accessToken}` },
  });
  expect(wallet.status()).toBe(200);
  const { balanceSantim } = await wallet.json();
  expect(Number.isInteger(balanceSantim)).toBe(true);
  // 0.13.4 says ETB 0 until B16a; a backend with B16a gives ETB 1,000 of demo money. Either is logged, never assumed.
  console.log(`signed up ${HANDLE} (${profile.phoneMasked}); balance ${balanceSantim} santim`);
});

test("the same number logs in again with a new code", async ({ request }) => {
  const verified = await verifyByPhone(request);
  expect(verified.result).toBe("SIGNED_IN");
  run.accessToken = verified.session.accessToken;
  const me = await request.get(`${API}/me`, {
    headers: { Authorization: `Bearer ${run.accessToken}` },
  });
  expect(me.status()).toBe(200);
  expect((await me.json()).handle).toBe(HANDLE);
});

// Join and bid wait for B16a in our contract (0.13.4 marks the sign-up credit pending; a new account may start at
// ETB 0) and for a drop on the dev backend to join. The smoke never fakes a balance or a drop.
test.skip("join a drop and bid (B16a: the sign-up's demo credit)", async () => {});
