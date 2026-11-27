import { randomInt, randomUUID } from "node:crypto";
import { expect, test, type APIRequestContext } from "@playwright/test";
import { SMOKE_ORIGIN } from "../playwright.smoke.config";

// F25's real-backend smoke (`pnpm smoke`, README § "Real-backend smoke"): the mini-app's live build against
// drop-backend running locally (contract 0.13.5, seeded with `make seed`). It proves the wiring the mocks can't: the
// app reads drop-backend's `/config` across CORS and lists its drops, a new phone account signs up with a code from
// drop-backend's SMS sink and gets its ETB 1,000 of demo money (B16a), logs in again, and joins a drop with it. The
// phone-login and join screens of V2 are F33 and F27, so those steps go through the API here; each later screen task
// moves its own step into the app. The bid is skipped (see the last test): no fake balance, drop or bid.

const API = (process.env.SMOKE_API_BASE_URL ?? "http://localhost:8000/v1").replace(/\/+$/, "");
const SMS_SINK = (process.env.SMOKE_SMS_SINK_URL ?? "http://127.0.0.1:9091").replace(/\/+$/, "");

/** A fresh number per run (`+2519` and eight digits): drop-backend caps codes per number, so runs never share one. */
const PHONE = `+2519${String(randomInt(0, 100_000_000)).padStart(8, "0")}`;
/** Letters, then at most five digits (0.13.4's handle rule). */
const HANDLE = `Smoke${String(randomInt(0, 100_000)).padStart(5, "0")}`;

/** What the earlier steps learned, for the later ones (the steps run in order, `workers: 1`). */
const run: { consentVersion?: string; accessToken?: string } = {};
const auth = () => ({ Authorization: `Bearer ${run.accessToken}` });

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
  const { items } = (await answer.json()) as { items: { product: { name: string } }[] };
  console.log(`GET ${new URL(answer.url()).search}: ${items.length} drop(s)`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(items.length, "no drops: seed drop-backend first (`make seed`, README)").toBeGreaterThan(
    0,
  );
  // The app shows what the server listed.
  await expect(page.getByText(items[0]!.product.name).first()).toBeVisible();
});

test("F26a: V2 Home on drop-backend — each card priced from the server's fee; Your drops and winners wait for B22/B23", async ({
  page,
}) => {
  const answers = new Map<string, { items: { entryFeeSantim: number; status: string }[] }>();
  page.on("response", async (response) => {
    const url = new URL(response.url());
    if (response.url().startsWith(`${API}/drops?`) && response.ok()) {
      answers.set(url.searchParams.get("status") ?? "", await response.json());
    }
  });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Home" })).toBeAttached();
  await expect.poll(() => answers.size, { timeout: 15_000 }).toBeGreaterThanOrEqual(2);
  const live = answers.get("live")?.items ?? [];
  const upcoming = answers.get("upcoming")?.items ?? [];
  console.log(`Home: ${live.length} live, ${upcoming.length} upcoming from drop-backend`);
  if (upcoming.length > 0) {
    const soon = page.getByRole("region", { name: /^Starting soon/ });
    await expect(soon).toBeVisible();
    // Every Join on Home names its own drop's fee, from the server (rule 7).
    const fees = new Set(upcoming.map((drop) => `ETB ${drop.entryFeeSantim / 100}`));
    const ctas = await soon.getByRole("link", { name: /^Join · ETB/ }).allTextContents();
    for (const cta of ctas)
      expect([...fees].some((fee) => cta.replace(/\s/g, " ").endsWith(fee))).toBe(true);
    console.log(`Starting soon CTAs: ${ctas.join(" | ")}`);
  }
  // Not built yet on the server (live mode never sends them): the sections stay hidden, no error on screen.
  await expect(page.getByRole("region", { name: "Your drops" })).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Recent winners" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Try again" })).toHaveCount(0);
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
  // 0.13.5 (B16a): a new account gets ETB 1,000 of demo money (the server's default, the balance cap) in one
  // TEST_CREDIT entry, where `/config` says demo money.
  expect(await wallet.json()).toMatchObject({ balanceSantim: 100_000 });
  const ledger = await request.get(`${API}/wallet/ledger`, {
    headers: { Authorization: `Bearer ${session.accessToken}` },
  });
  expect(ledger.status()).toBe(200);
  const { items } = (await ledger.json()) as { items: { type: string; amountSantim: number }[] };
  expect(items.map(({ type, amountSantim }) => ({ type, amountSantim }))).toEqual([
    { type: "TEST_CREDIT", amountSantim: 100_000 },
  ]);
  console.log(
    `signed up ${HANDLE} (${profile.phoneMasked}): ETB 1,000 of demo money, one TEST_CREDIT entry`,
  );
});

test("the same number logs in again with a new code", async ({ request }) => {
  const verified = await verifyByPhone(request);
  expect(verified.result).toBe("SIGNED_IN");
  run.accessToken = verified.session.accessToken;
  const me = await request.get(`${API}/me`, { headers: auth() });
  expect(me.status()).toBe(200);
  expect((await me.json()).handle).toBe(HANDLE);
});

type Listed = {
  id: string;
  status: string;
  registrationOpensAt: string;
  entryFeeSantim: number;
  isRegistered?: boolean;
  product: { name: string };
};

test("the new account joins a drop with its demo money: charged once, a replay with the same key charges nothing", async ({
  request,
}) => {
  const upcoming = await request.get(`${API}/drops?status=upcoming`, { headers: auth() });
  expect(upcoming.status()).toBe(200);
  const open = ((await upcoming.json()).items as Listed[]).find(
    (drop) =>
      drop.status === "SCHEDULED" &&
      Date.parse(drop.registrationOpensAt) <= Date.now() &&
      drop.isRegistered === false,
  );
  expect(
    open,
    "no upcoming drop open for joining: seed drop-backend first (`make seed`, README)",
  ).toBeTruthy();
  const key = randomUUID(); // one key per user action (rule 5)
  const join = () =>
    request.post(`${API}/drops/${open!.id}/registrations`, {
      headers: { ...auth(), "Idempotency-Key": key },
    });
  const joined = await join();
  expect(joined.status(), await joined.text()).toBe(201);
  const result = await joined.json();
  expect(result).toMatchObject({
    dropId: open!.id,
    entryFeeSantim: open!.entryFeeSantim,
    balanceAfterSantim: 100_000 - open!.entryFeeSantim,
  });
  // A retry of the same tap (same key) is the stored answer, and nothing more is charged.
  const replay = await join();
  expect(replay.status()).toBe(201);
  expect(await replay.json()).toEqual(result);
  const wallet = await (await request.get(`${API}/wallet`, { headers: auth() })).json();
  expect(wallet.balanceSantim).toBe(100_000 - open!.entryFeeSantim);
  const detail = await (await request.get(`${API}/drops/${open!.id}`, { headers: auth() })).json();
  expect(detail.isRegistered).toBe(true);
  console.log(
    `joined ${open!.product.name} for ${open!.entryFeeSantim} santim; balance ${wallet.balanceSantim} santim`,
  );
});

// No drop a new account can bid in during a run: until B20 joining closes at the start (so the seed's LIVE drop
// can't be joined), and an admin-made drop must start at least 30 minutes ahead (the create guardrail). Written once
// B20 serves joining a live drop. The smoke never fakes a bid or a drop.
test.skip("the new account bids in a live drop it joined (B20: joining a live drop)", async () => {});
