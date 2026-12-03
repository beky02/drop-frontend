// F05e AC 6: one order and one charge when a spent refresh token's sign-in hands over. A cancelled sheet's order is
// released only while the identity holds (F04d), so the hand-over must begin with the sign-in: the review's money
// blocker. The real Detail screen, session and QueryClient against the shared mock API. From the probe of F05d's merge. Amounts are literals: ETB 85 → 8500, the entry 1000, ETB 6 →
// 600, a top-up 5000.
import { FIXTURE_IDS } from "@drop/api/mocks";
import { setupMockServer } from "@drop/api/mocks/node";
import type { PayOutcome } from "@drop/telebirr";
import { createMockTelebirr } from "@drop/telebirr/mock";
import { TAP_LATCH_MS } from "@drop/ui";
import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { expireSessions, problem } from "../../test/app";
import { renderDetail } from "../../test/detail";

const navigation = vi.hoisted(() => {
  let search = new URLSearchParams();
  return {
    push: vi.fn(),
    replace: vi.fn(),
    search: () => search,
    setUrl(href: string) {
      search = new URL(href, "https://app.test").searchParams;
    },
  };
});
vi.mock("next/navigation", () => ({
  usePathname: () => "/drop/",
  useRouter: () => ({ push: navigation.push, replace: navigation.replace }),
  useSearchParams: () => navigation.search(),
}));
vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

// Real time: each step waits out the sheet's 500 ms tap latch.
vi.setConfig({ testTimeout: 20_000 });

const { lgTv } = FIXTURE_IDS;
const JOIN = `/drops/${lgTv}/registrations`;
const CREATE = "/wallet/topups";
const PAY = "Pay ETB 10 & join";
const TOP_UP = "Top up ETB 50 & join";
const CHECK = "Check again";
const A4 = "Pay the entry fee to join";
const A4B = "Top up to join";
const OLD_TOKEN = "Bearer mock-access-1";

type App = Awaited<ReturnType<typeof renderDetail>>;
type Boot = NonNullable<Parameters<typeof renderDetail>[0]>;

const mock = setupMockServer();
const booted: App[] = [];
beforeAll(() => mock.listen());
afterEach(async () => {
  cleanup();
  // A top-up outlives its screen and its test: with no identity current any more, each one stops.
  for (const { session } of booted.splice(0)) {
    const gone = { ...session.getSnapshot(), identity: -1 };
    session.getSnapshot = () => gone;
  }
  await new Promise((resolve) => setTimeout(resolve, 30));
  mock.reset();
});
afterAll(() => mock.close());

const sleep = (ms: number) => act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)));
const pastLatch = () => sleep(TAP_LATCH_MS + 50);
function deferred() {
  let release!: () => void;
  const wait = new Promise<void>((resolve) => (release = resolve));
  return { wait, release };
}

const sent = (app: App, path: string) => app.sent.filter((request) => request.path === path);
const bearers = (app: App, path: string) => sent(app, path).map((r) => r.authorization);
const keys = (app: App, path: string) =>
  new Set(sent(app, path).map((r) => /^idempotency-key: (.+)$/im.exec(r.headers)?.[1]));
const creates = (app: App) =>
  sent(app, CREATE).map((r) => (JSON.parse(r.body) as { amountSantim: number }).amountSantim);

/** A mock telebirr whose sign-in code and pay sheets the test answers. */
function phone() {
  const bridge = createMockTelebirr();
  const sheets: ((outcome: PayOutcome) => void)[] = [];
  bridge.pay = (payload) => {
    bridge.calls.pay.push(payload);
    return new Promise((resolve) => sheets.push(resolve));
  };
  let code: ReturnType<typeof deferred> | null = null;
  let asked = 0;
  const getAuthCode = bridge.getAuthCode.bind(bridge);
  bridge.getAuthCode = async () => {
    asked += 1;
    await code?.wait;
    return getAuthCode();
  };
  return {
    bridge,
    sheets,
    asked: () => asked,
    holdCode: () => (code = deferred()),
  };
}

/** The first access token stops working on `/me` only: an answer already on its way still succeeds. */
function revocable() {
  let revoked = false;
  return {
    revoke: () => (revoked = true),
    answer: (path: string, request: Request) =>
      revoked && path === "/me" && request.headers.get("Authorization") === OLD_TOKEN
        ? problem(401, "UNAUTHENTICATED")
        : undefined,
  };
}

async function openDetail(boot: Boot, pollLimit = 100_000) {
  mock.db.me.preferences.locale = "en";
  navigation.setUrl(`/drop/?id=${lgTv}`);
  const app = await renderDetail(boot, { pollLimit });
  booted.push(app);
  await screen.findByRole("heading", { level: 1, name: 'LG 55" TV' });
  return app;
}

async function tapPay() {
  fireEvent.click(await screen.findByRole("button", { name: "Join drop · ETB 10" }));
  const a4 = await screen.findByRole("dialog", { name: A4 });
  await pastLatch();
  fireEvent.click(await within(a4).findByRole("button", { name: PAY }));
}

async function toA4b() {
  await tapPay();
  const a4b = await screen.findByRole("dialog", { name: A4B });
  await pastLatch();
  return a4b;
}

async function openShort(boot: Boot) {
  mock.db.wallet.balanceSantim = 600;
  const app = await openDetail(boot);
  return { app, a4b: await toA4b() };
}

/** A refresh that gets no answer, nor its one retry (0.13.37, F68): the token is spent. */
async function spend(app: App, expire: () => void = () => expireSessions(mock)) {
  expire();
  mock.use("refresh:NETWORK", { once: true });
  mock.use("refresh:NETWORK", { once: true });
  await act(async () => void (await app.api.GET("/me").catch(() => undefined)));
}

/** The spent token's sign-in starts and waits for telebirr. `finish()` answers it: the hand-over. */
async function startSignIn(app: App, tel: ReturnType<typeof phone>) {
  const code = tel.holdCode();
  const asked = tel.asked();
  const me = app.api.GET("/me").catch(() => undefined);
  await waitFor(() => expect(tel.asked()).toBe(asked + 1));
  return async function finish() {
    code.release();
    await act(async () => void (await me));
    await waitFor(() =>
      expect(app.session.getSnapshot()).toMatchObject({ status: "signed-in", identity: 1 }),
    );
  };
}

/** A spent token and its sign-in, answered at once. */
async function blip(app: App) {
  await spend(app);
  await act(async () => void (await app.api.GET("/me").catch(() => undefined)));
  await waitFor(() =>
    expect(app.session.getSnapshot()).toMatchObject({ status: "signed-in", identity: 1 }),
  );
}

describe("one order and one charge through a spent token's hand-over (F05e AC 6)", () => {
  it.each(["the sheet", "the polling"])(
    "a top-up, a blip during %s: one order, one sheet",
    async (during) => {
      mock.db.topupPendingPolls = 100_000;
      const tel = phone();
      const { app, a4b } = await openShort({ bridge: tel.bridge });
      fireEvent.click(within(a4b).getByRole("button", { name: TOP_UP }));
      await waitFor(() => expect(tel.sheets).toHaveLength(1));
      if (during === "the polling") {
        tel.sheets[0]!("success");
        await waitFor(() =>
          expect(app.sent.some((r) => r.path.startsWith(`${CREATE}/`))).toBe(true),
        );
      }
      await blip(app);

      const again = await toA4b();
      const check = await within(again).findByRole("button", { name: CHECK });
      fireEvent.click(check);
      await sleep(400);
      expect(creates(app)).toEqual([5000]);
      expect(tel.bridge.calls.pay).toHaveLength(1);
    },
  );

  it("a join waiting out a 429 isn't resent for the next identity", async () => {
    mock.use("join:RATE_LIMITED", { once: true, retryAfterS: 1 });
    const app = await openDetail({});
    await tapPay();
    await waitFor(() => expect(sent(app, JOIN)).toHaveLength(1));
    await blip(app);
    await sleep(1200); // past the resend's time
    await waitFor(() => expect(app.client.isMutating()).toBe(0));
    expect(bearers(app, JOIN)).toEqual([OLD_TOKEN]);
    expect(mock.db.wallet.balanceSantim).toBe(8500);

    await tapPay(); // whoever is signed in now taps
    await waitFor(() => expect(mock.db.wallet.balanceSantim).toBe(7500));
    expect(keys(app, JOIN).size).toBe(1);
  });

  it("a committed join whose answer was lost: one key, one charge", async () => {
    mock.use("join:LOST", { once: true });
    let first = true;
    const app: App = await openDetail({
      delay: (path) => {
        if (first && path === JOIN) first = false;
        else if (path === JOIN && sent(app, JOIN).length === 2) {
          expireSessions(mock);
          mock.use("refresh:NETWORK", { once: true }); // the refresh and its one retry (F68)
          mock.use("refresh:NETWORK", { once: true });
        }
        return undefined;
      },
    });
    await tapPay();
    await waitFor(() => expect(app.client.isMutating()).toBe(0), { timeout: 4000 });
    await act(async () => void (await app.api.GET("/me").catch(() => undefined)));
    await waitFor(() => expect(app.session.getSnapshot().identity).toBe(1));
    await sleep(200);
    expect(sent(app, JOIN)).toHaveLength(2);
    expect(keys(app, JOIN).size).toBe(1);
    expect(bearers(app, JOIN)).toEqual([OLD_TOKEN, OLD_TOKEN]);
    expect(mock.db.wallet.balanceSantim).toBe(7500);
  });

  /** A create, and its sheet still open. */
  async function sheetOpen(boot: Boot = {}) {
    mock.db.topupPendingPolls = 100_000;
    const tel = phone();
    const { app, a4b } = await openShort({ bridge: tel.bridge, ...boot });
    fireEvent.click(within(a4b).getByRole("button", { name: TOP_UP }));
    await waitFor(() => expect(tel.sheets).toHaveLength(1));
    return { app, tel };
  }
  /** The order is kept: after the hand-over the button only checks. */
  async function stillOneOrder(app: App, tel: ReturnType<typeof phone>) {
    expect(app.topups.get()).not.toBeNull();
    fireEvent.click(await within(await toA4b()).findByRole("button", { name: CHECK }));
    await sleep(400);
    expect(creates(app)).toEqual([5000]);
    expect(tel.bridge.calls.pay).toHaveLength(1);
  }

  it("a cancelled sheet's poll refused after the refresh failed keeps the order", async () => {
    const poll = deferred();
    let hold = true;
    const { app, tel } = await sheetOpen({
      delay: (path) => (hold && path.startsWith(`${CREATE}/`) ? poll.wait : undefined),
    });
    tel.sheets[0]!("cancelled");
    await waitFor(() => expect(app.sent.some((r) => r.path.startsWith(`${CREATE}/`))).toBe(true));
    await spend(app);
    hold = false;
    poll.release(); // its 401 starts the sign-in: the hand-over
    await waitFor(() => expect(app.client.isMutating()).toBe(0));
    await waitFor(() => expect(app.session.getSnapshot().identity).toBe(1));
    await stillOneOrder(app, tel);
  });

  it("a cancelled sheet's poll answered PENDING during the sign-in keeps the order", async () => {
    const token = revocable();
    const poll = deferred();
    const { app, tel } = await sheetOpen({
      answer: token.answer,
      delay: (path) => (path.startsWith(`${CREATE}/`) ? poll.wait : undefined),
    });
    tel.sheets[0]!("cancelled");
    await waitFor(() => expect(app.sent.some((r) => r.path.startsWith(`${CREATE}/`))).toBe(true));
    await spend(app, token.revoke);
    const finish = await startSignIn(app, tel);
    poll.release();
    await waitFor(() => expect(app.client.isMutating()).toBe(0));
    await finish();
    await stillOneOrder(app, tel);
  });

  it("a sheet cancelled while the exchange gets no answer keeps the order", async () => {
    let down = false;
    const { app, tel } = await sheetOpen({
      answer: (path) => {
        if (down && path === "/auth/telebirr") throw new TypeError("no answer");
        return undefined;
      },
    });
    await spend(app);
    down = true;
    tel.sheets[0]!("cancelled");
    await waitFor(() => expect(app.client.isMutating()).toBe(0));
    expect(app.topups.get()).not.toBeNull();
  });

  it("a sheet cancelled inside a refresh's Retry-After, whose next refresh is refused, keeps the order", async () => {
    const { app, tel } = await sheetOpen();
    expireSessions(mock);
    mock.use("refresh:RATE_LIMITED", { once: true, retryAfterS: 5 });
    await act(async () => void (await app.api.GET("/me").catch(() => undefined)));
    mock.use("refresh:UNAUTHENTICATED", { once: true });
    tel.sheets[0]!("cancelled");
    await waitFor(() => expect(app.client.isMutating()).toBe(0));
    expect(app.topups.get()).not.toBeNull();
  });

  it("a create answered during the sign-in opens no sheet", async () => {
    const tel = phone();
    const token = revocable();
    const create = deferred();
    const { app, a4b } = await openShort({
      bridge: tel.bridge,
      answer: token.answer,
      delay: (path) => (path === CREATE ? create.wait : undefined),
    });
    fireEvent.click(within(a4b).getByRole("button", { name: TOP_UP }));
    await waitFor(() => expect(sent(app, CREATE)).toHaveLength(1));
    await spend(app, token.revoke);
    const finish = await startSignIn(app, tel);
    create.release();
    await waitFor(() => expect(app.client.isMutating()).toBe(0));
    expect(tel.sheets).toHaveLength(0);
    await finish();
  });
});
