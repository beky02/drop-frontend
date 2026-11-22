// F04c: a money action belongs to the identity and the screen that were tapped. The real Detail screen, hooks, session
// and QueryClient against the shared mock API, as Selam_42. The mock has one account: "the next identity" is the next
// sign-in's token. Amounts are literals: ETB 85 → 8500, the entry 1000, ETB 6 → 600, the top-up 5000.
import { FIXTURE_IDS } from "@drop/api/mocks";
import { setupMockServer } from "@drop/api/mocks/node";
import { createMockTelebirr, type MockTelebirr } from "@drop/telebirr/mock";
import { TAP_LATCH_MS } from "@drop/ui";
import { focusManager } from "@tanstack/react-query";
import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { memoryStorage, problem, refuseNextRefresh, revocableSession } from "../../test/app";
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
// next/link needs Next's router; a plain anchor keeps the href the app built (and drops `prefetch`).
vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: ReactNode;
    prefetch?: boolean;
  }) => {
    const attributes: Record<string, unknown> = { ...rest };
    delete attributes.prefetch;
    return (
      <a href={href} {...attributes}>
        {children}
      </a>
    );
  },
}));

const mock = setupMockServer();
beforeAll(() => mock.listen());
afterEach(() => mock.reset());
afterAll(() => mock.close());

const { lgTv } = FIXTURE_IDS;
const JOIN = `/drops/${lgTv}/registrations`;
const CREATE = "/wallet/topups";
const FIRST = "Bearer mock-access-1";
const PAY = "Pay ETB 10 & join";
const TOP_UP = "Top up ETB 50 & join";
const NOT_CONFIRMED = /We couldn't confirm that you joined/;
const REFUSED = "We couldn't add you to this drop. Please try again later.";

type App = Awaited<ReturnType<typeof renderDetail>>;

const sleep = (ms: number) => act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)));
const pastLatch = () => sleep(TAP_LATCH_MS + 50);
const sent = (app: App, path: string) => app.sent.filter((request) => request.path === path);
const bearers = (app: App, path: string) => sent(app, path).map((r) => r.authorization);
const keysSent = (app: App, path: string) =>
  sent(app, path).map((r) => /^idempotency-key: (.+)$/im.exec(r.headers)?.[1]);
const polls = (app: App) => app.sent.filter((r) => r.path.startsWith(`${CREATE}/`)).length;
const sheets = (app: App) => (app.bridge as MockTelebirr).calls.pay.length;
const creates = () => mock.log.filter((entry) => entry.op === "POST /wallet/topups").length;

/** A hand-over the test starts, and requests it holds on the way (a path, or a prefix ending in "/"). */
function world() {
  const revocable = revocableSession(mock);
  const held = new Map<string, Promise<void>>();
  const boot = {
    answer: revocable.answer,
    delay: (path: string) =>
      [...held].find(([p]) => path === p || (p.endsWith("/") && path.startsWith(p)))?.[1],
  };
  function hold(path: string) {
    let release!: () => void;
    held.set(path, new Promise<void>((resolve) => (release = resolve)));
    return () => {
      held.delete(path);
      release();
    };
  }
  async function handOver(app: App) {
    await act(() => revocable.handOver(app));
    await waitFor(() =>
      expect(app.session.getSnapshot()).toMatchObject({ status: "signed-in", identity: 1 }),
    );
  }
  return { boot, hold, handOver };
}

async function openDetail(
  boot: Parameters<typeof renderDetail>[0] = {},
  options: Parameters<typeof renderDetail>[1] = {},
) {
  mock.db.me.preferences.locale = "en";
  navigation.setUrl(`/drop/?id=${lgTv}`);
  const app = await renderDetail(boot, options);
  await screen.findByRole("heading", { level: 1, name: 'LG 55" TV' });
  return app;
}

/** The bar's join, then A4's price on the button. */
async function tapPay() {
  fireEvent.click(await screen.findByRole("button", { name: "Join drop · ETB 10" }));
  const a4 = await screen.findByRole("dialog", { name: "Pay the entry fee to join" });
  await pastLatch();
  fireEvent.click(await within(a4).findByRole("button", { name: PAY }));
}

/** A tap on join with too little balance: A4b. */
async function tapToLowBalance() {
  await tapPay();
  const a4b = await screen.findByRole("dialog", { name: "Top up to join" });
  await pastLatch();
  return a4b;
}

async function openShort(
  boot: Parameters<typeof renderDetail>[0] = {},
  options: Parameters<typeof renderDetail>[1] = {},
) {
  mock.db.wallet.balanceSantim = 600;
  mock.db.wallet.refundableSantim = 600;
  const app = await openDetail(boot, options);
  const a4b = await tapToLowBalance();
  return { app, a4b };
}

/** A top-up left PENDING after its polls: A4b's "Check again". */
async function openPending(boot: Parameters<typeof renderDetail>[0]) {
  mock.db.topupPendingPolls = 1000;
  const { app, a4b } = await openShort(boot, { pollLimit: 2 });
  fireEvent.click(within(a4b).getByRole("button", { name: TOP_UP }));
  const check = await within(a4b).findByRole("button", { name: "Check again" });
  await waitFor(() => expect(check).not.toHaveAttribute("aria-busy", "true"));
  await pastLatch();
  mock.db.topupPendingPolls = 0; // the next look says PAID
  return { app, check };
}

const settled = (app: App) =>
  waitFor(() => expect(app.client.isMutating()).toBe(0), { timeout: 4000 });

describe("a join belongs to the identity that tapped it (F04c AC 1, AC 4)", () => {
  it("J1 a join waiting out a 429 is never sent for the next identity", async () => {
    mock.use("join:RATE_LIMITED", { once: true, retryAfterS: 1 });
    const { boot, handOver } = world();
    const app = await openDetail(boot);
    await tapPay();
    await waitFor(() => expect(sent(app, JOIN)).toHaveLength(1));
    await sleep(50);
    await handOver(app);
    await sleep(1400);
    expect(bearers(app, JOIN)).toEqual([FIRST]);
    expect(mock.db.wallet.balanceSantim).toBe(8500);
  });

  it("J2 a join resend paused while hidden is never sent for the next identity", async () => {
    mock.use("join:NETWORK", { once: true });
    const { boot, handOver } = world();
    const app = await openDetail(boot);
    try {
      act(() => focusManager.setFocused(false));
      await tapPay();
      await waitFor(() => expect(sent(app, JOIN)).toHaveLength(1));
      await sleep(50);
      await handOver(app);
      act(() => focusManager.setFocused(true));
      await sleep(200);
    } finally {
      focusManager.setFocused(undefined);
    }
    expect(bearers(app, JOIN)).toEqual([FIRST]);
    expect(mock.db.wallet.balanceSantim).toBe(8500);
  });

  it("J3 a re-join that 401s after the top-up keeps its key: nothing joins by itself, the next tap sends it", async () => {
    let armed = false;
    const { app, a4b } = await openShort({
      delay: (path) => {
        if (armed && path === JOIN) {
          armed = false;
          refuseNextRefresh(mock);
        }
        return undefined;
      },
    });
    const [key] = keysSent(app, JOIN);
    armed = true;
    fireEvent.click(within(a4b).getByRole("button", { name: TOP_UP }));
    await waitFor(() =>
      expect(app.session.getSnapshot()).toMatchObject({ status: "signed-in", identity: 1 }),
    );
    await sleep(100);
    expect(bearers(app, JOIN)).toEqual([FIRST, FIRST]);
    expect(app.keys.get(lgTv)).toBe(key);
    expect(mock.db.wallet.balanceSantim).toBe(5600);

    await tapPay();
    await waitFor(() => expect(mock.db.wallet.balanceSantim).toBe(4600));
    expect(keysSent(app, JOIN)).toEqual([key, key, key]);
    expect(creates()).toBe(1);
  });

  it.each([
    ["401 UNAUTHENTICATED", 401, "UNAUTHENTICATED"],
    ["403 FORBIDDEN", 403, "FORBIDDEN"],
  ] as const)(
    "J4 a join that was charged and whose resend gets %s: couldn't confirm, the same key, one charge",
    async (_, status, code) => {
      mock.use("join:LOST", { once: true });
      let sends = 0;
      const app = await openDetail({
        answer: (path) => {
          if (path === JOIN && ++sends === 2) return problem(status, code);
          if (path === "/auth/refresh") return problem(429, "RATE_LIMITED");
          return undefined;
        },
      });
      await tapPay();
      expect(await screen.findByText(NOT_CONFIRMED)).toBeInTheDocument();
      expect(screen.queryByText(REFUSED)).toBeNull();
      expect(mock.db.wallet.balanceSantim).toBe(7500);
      const [key] = keysSent(app, JOIN);
      expect(app.keys.get(lgTv)).toBe(key);

      await pastLatch();
      fireEvent.click(screen.getByRole("button", { name: "Try again · ETB 10" }));
      await waitFor(() => expect(sent(app, JOIN)).toHaveLength(3));
      await settled(app);
      expect(keysSent(app, JOIN)).toEqual([key, key, key]);
      expect(mock.db.wallet.balanceSantim).toBe(7500);
    },
  );

  it("J5 a first answer of 401 says couldn't confirm, with the price, and keeps the key", async () => {
    const app = await openDetail({
      answer: (path) => {
        if (path === JOIN) return problem(401, "UNAUTHENTICATED");
        if (path === "/auth/refresh") return problem(429, "RATE_LIMITED");
        return undefined;
      },
    });
    await tapPay();
    expect(await screen.findByText(NOT_CONFIRMED)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again · ETB 10" })).toBeInTheDocument();
    expect(app.keys.get(lgTv)).toBe(keysSent(app, JOIN)[0]);
  });

  it("J6 a first answer of 403 FORBIDDEN is still a refusal, and keeps the key", async () => {
    const app = await openDetail({
      answer: (path) => (path === JOIN ? problem(403, "FORBIDDEN") : undefined),
    });
    await tapPay();
    expect(await screen.findByText(REFUSED)).toBeInTheDocument();
    expect(app.keys.get(lgTv)).toBe(keysSent(app, JOIN)[0]);
  });

  it("J7 403 CONSENT_REQUIRED after a lost answer goes to A1 and keeps the key", async () => {
    mock.use("join:LOST", { once: true });
    let sends = 0;
    const app = await openDetail({
      answer: (path) =>
        path === JOIN && ++sends === 2 ? problem(403, "CONSENT_REQUIRED") : undefined,
    });
    await tapPay();
    await waitFor(() => expect(app.session.getSnapshot().consentRequired).toBe(true));
    await settled(app);
    expect(app.keys.get(lgTv)).toBe(keysSent(app, JOIN)[0]);
  });

  it("J8 403 on Try again after an answer without a code: still couldn't confirm", async () => {
    let sends = 0;
    const app = await openDetail({
      answer: (path) => {
        if (path !== JOIN) return undefined;
        sends += 1;
        return sends === 1 ? new Response("", { status: 502 }) : problem(403, "FORBIDDEN");
      },
    });
    await tapPay();
    expect(await screen.findByText(NOT_CONFIRMED)).toBeInTheDocument();
    await pastLatch();
    fireEvent.click(screen.getByRole("button", { name: "Try again · ETB 10" }));
    await waitFor(() => expect(sent(app, JOIN)).toHaveLength(2));
    await settled(app);
    expect(await screen.findByText(NOT_CONFIRMED)).toBeInTheDocument();
    expect(screen.queryByText(REFUSED)).toBeNull();
  });
});

describe("a top-up is one order that telebirr may pay (F04c AC 1, AC 2)", () => {
  it("T1 a hand-over while polling keeps the order, stops polling, and the next tap only checks it", async () => {
    mock.db.topupPendingPolls = 1000;
    const { boot, handOver } = world();
    const { app, a4b } = await openShort(boot, { pollLimit: 200 });
    fireEvent.click(within(a4b).getByRole("button", { name: TOP_UP }));
    await waitFor(() => expect(polls(app)).toBeGreaterThan(0));
    await handOver(app);
    await sleep(50);
    const polled = polls(app);
    await sleep(100);
    expect(polls(app)).toBe(polled);
    for (const request of app.sent.filter((r) => r.path.startsWith(`${CREATE}/`))) {
      expect(request.authorization).toBe(FIRST);
    }
    expect(app.topups.get()).toMatchObject({ amountSantim: 5000 });

    const again = await tapToLowBalance();
    fireEvent.click(within(again).getByRole("button", { name: "Check again" }));
    await waitFor(() => expect(polls(app)).toBe(polled + 1));
    await settled(app);
    expect(creates()).toBe(1);
    expect(sheets(app)).toBe(1);
  });

  it("T2 Back while polling: the order is kept, the button busy, then Pay joins with the first key", async () => {
    mock.db.topupPendingPolls = 1000;
    const { app, a4b } = await openShort({}, { pollLimit: 500 });
    const [key] = keysSent(app, JOIN);
    fireEvent.click(within(a4b).getByRole("button", { name: TOP_UP }));
    await waitFor(() => expect(polls(app)).toBeGreaterThan(0));
    app.leave();
    expect(app.topups.get()).toMatchObject({ amountSantim: 5000 });
    app.back();
    const again = await tapToLowBalance();
    const check = within(again).getByRole("button", { name: /^Check again/ });
    expect(check).toHaveAttribute("aria-busy", "true");
    fireEvent.click(check);

    mock.db.topupPendingPolls = 0; // PAID
    await settled(app);
    const a4 = await screen.findByRole("dialog", { name: "Pay the entry fee to join" });
    expect(sent(app, JOIN)).toHaveLength(2); // only the two taps so far
    expect(app.topups.get()).toBeNull();
    await pastLatch();
    fireEvent.click(within(a4).getByRole("button", { name: PAY }));
    await waitFor(() => expect(mock.db.wallet.balanceSantim).toBe(4600));
    expect(keysSent(app, JOIN)).toEqual([key, key, key]);
    expect(creates()).toBe(1);
    expect(sheets(app)).toBe(1);
  });

  it("T3 Back while the order is being created: the button stays busy, one create, one sheet", async () => {
    const { boot, hold } = world();
    const { app, a4b } = await openShort(boot);
    const release = hold(CREATE);
    fireEvent.click(within(a4b).getByRole("button", { name: TOP_UP }));
    await waitFor(() => expect(sent(app, CREATE)).toHaveLength(1));
    app.leave();
    app.back();
    const again = await tapToLowBalance();
    // a busy button's name goes on with "Please wait…"
    const button = within(again).getByRole("button", { name: new RegExp(`^${TOP_UP}`) });
    expect(button).toHaveAttribute("aria-busy", "true");
    fireEvent.click(button);
    await sleep(50);
    expect(sent(app, CREATE)).toHaveLength(1);
    release();
    await waitFor(() => expect(sheets(app)).toBe(1));
    await settled(app);
    expect(creates()).toBe(1);
  });

  it("T4 a reload while telebirr's sheet is open: Check again, one order, no second sheet", async () => {
    mock.db.topupPendingPolls = 1000;
    const storage = memoryStorage();
    const bridge = createMockTelebirr();
    let opened = 0;
    bridge.pay = () => {
      opened += 1;
      return new Promise(() => {});
    };
    const { app, a4b } = await openShort({ storage, bridge });
    fireEvent.click(within(a4b).getByRole("button", { name: TOP_UP }));
    await waitFor(() => expect(opened).toBe(1));
    expect(app.topups.get()).toMatchObject({ amountSantim: 5000 }); // before the sheet answers
    cleanup();

    const { app: reloaded, a4b: after } = await openShort({ storage });
    fireEvent.click(within(after).getByRole("button", { name: "Check again" }));
    await waitFor(() => expect(polls(reloaded)).toBe(1));
    expect(creates()).toBe(1);
    expect(sheets(reloaded)).toBe(0);
  });

  it("T5 an order answered after a hand-over opens no sheet and isn't kept", async () => {
    const { boot, hold, handOver } = world();
    const { app, a4b } = await openShort(boot);
    const release = hold(CREATE);
    fireEvent.click(within(a4b).getByRole("button", { name: TOP_UP }));
    await waitFor(() => expect(sent(app, CREATE)).toHaveLength(1));
    await handOver(app);
    release();
    await waitFor(() => expect(creates()).toBe(1));
    await settled(app);
    expect(sheets(app)).toBe(0);
    expect(app.topups.get()).toBeNull();
  });

  it("T10 a hand-over while telebirr's sheet is open: the order is kept and never polled for the next identity", async () => {
    mock.db.topupPendingPolls = 1000;
    const { boot, handOver } = world();
    const bridge = createMockTelebirr();
    let close = () => {};
    let opened = false;
    bridge.pay = () => {
      opened = true;
      return new Promise((resolve) => (close = () => resolve("success")));
    };
    const { app, a4b } = await openShort({ ...boot, bridge }, { pollLimit: 20 });
    fireEvent.click(within(a4b).getByRole("button", { name: TOP_UP }));
    await waitFor(() => expect(opened).toBe(true));
    await handOver(app);
    close();
    await settled(app);
    expect(polls(app)).toBe(0);
    expect(app.topups.get()).toMatchObject({ amountSantim: 5000 });
  });

  it("T11 Check again that still says PENDING keeps the order, for every tap after it", async () => {
    const { app, check } = await openPending(world().boot);
    mock.db.topupPendingPolls = 1000;
    for (let tap = 0; tap < 2; tap += 1) {
      const before = polls(app);
      fireEvent.click(check);
      await waitFor(() => expect(check).not.toHaveAttribute("aria-busy", "true"));
      await pastLatch();
      expect(app.topups.get()).toMatchObject({ amountSantim: 5000 });
      expect(polls(app)).toBe(before + 1);
    }
    expect(creates()).toBe(1);
    expect(sheets(app)).toBe(1);
  });

  it.each([
    ["401 UNAUTHENTICATED", 401, "UNAUTHENTICATED"],
    ["403 FORBIDDEN", 403, "FORBIDDEN"],
    ["403 CONSENT_REQUIRED", 403, "CONSENT_REQUIRED"],
    ["429 RATE_LIMITED", 429, "RATE_LIMITED"],
    ["500 INTERNAL", 500, "INTERNAL"],
  ] as const)("T13 Check again answered %s keeps the order", async (_, status, code) => {
    let armed = false;
    const { app, check } = await openPending({
      answer: (path) => {
        if (!armed) return undefined;
        if (path.startsWith(`${CREATE}/`)) return problem(status, code);
        if (path === "/auth/refresh") return problem(429, "RATE_LIMITED");
        return undefined;
      },
    });
    const kept = app.topups.get();
    const before = polls(app);
    armed = true;
    fireEvent.click(check);
    await waitFor(() => expect(polls(app)).toBeGreaterThan(before));
    await sleep(100);
    expect(kept).not.toBeNull();
    expect(app.topups.get()).toEqual(kept);
    expect(creates()).toBe(1);
    expect(sheets(app)).toBe(1);
  });

  it("T14 Check again without an answer keeps the order", async () => {
    const { app, check } = await openPending(world().boot);
    const kept = app.topups.get();
    mock.use("topupStatus:NETWORK");
    fireEvent.click(check);
    await sleep(100);
    expect(kept).not.toBeNull();
    expect(app.topups.get()).toEqual(kept);
    expect(creates()).toBe(1);
  });

  it.each(["FAILED", "EXPIRED"] as const)(
    "T15 Check again that answers %s releases the order",
    async (outcome) => {
      mock.db.topupOutcome = outcome;
      const { app, check } = await openPending(world().boot);
      expect(app.topups.get()).not.toBeNull();
      fireEvent.click(check);
      await waitFor(() => expect(app.topups.get()).toBeNull());
      expect(creates()).toBe(1);
    },
  );

  it("T16 a 404 releases the order, also when its screen is gone", async () => {
    let armed = false;
    const { boot, hold } = world();
    const { app, check } = await openPending({
      ...boot,
      answer: (path) =>
        armed && path.startsWith(`${CREATE}/`) ? problem(404, "NOT_FOUND") : undefined,
    });
    armed = true;
    const release = hold(`${CREATE}/`);
    fireEvent.click(check);
    await sleep(50);
    app.leave();
    release();
    await waitFor(() => expect(app.topups.get()).toBeNull());
    expect(creates()).toBe(1);
  });

  it("T17 under StrictMode's double mount the top-up still runs and joins", async () => {
    const { app, a4b } = await openShort({}, { strict: true });
    fireEvent.click(within(a4b).getByRole("button", { name: TOP_UP }));
    await waitFor(() => expect(mock.db.wallet.balanceSantim).toBe(4600));
    expect(creates()).toBe(1);
    expect(sheets(app)).toBe(1);
  });

  it("T12 a tap that beats the render showing another top-up running starts none", async () => {
    const { app, a4b } = await openShort();
    const button = within(a4b).getByRole("button", { name: TOP_UP });
    const other = app.client.getMutationCache().build(app.client, {
      mutationKey: ["topup"],
      mutationFn: () => new Promise<never>(() => {}),
    });
    act(() => {
      void other.execute(undefined);
      fireEvent.click(button);
    });
    await sleep(100);
    expect(creates()).toBe(0);
    expect(sheets(app)).toBe(0);
  });
});

describe("a screen that is gone starts nothing new (F04c AC 3)", () => {
  it("T6 Check again that answers PAID after a hand-over doesn't join", async () => {
    const { boot, hold, handOver } = world();
    const { app, check } = await openPending(boot);
    const release = hold(`${CREATE}/`);
    fireEvent.click(check);
    await sleep(50);
    await handOver(app);
    release();
    await sleep(150);
    expect(bearers(app, JOIN)).toEqual([FIRST]);
    expect(mock.db.wallet.balanceSantim).toBe(5600);
    expect(app.topups.get()).toBeNull(); // PAID: it no longer holds the button
  });

  it("T7 Check again that answers PAID after Back doesn't join by itself", async () => {
    const { boot, hold } = world();
    const { app, check } = await openPending(boot);
    const release = hold(`${CREATE}/`);
    fireEvent.click(check);
    await sleep(50);
    app.leave();
    release();
    await sleep(150);
    expect(sent(app, JOIN)).toHaveLength(1);
    expect(mock.db.wallet.balanceSantim).toBe(5600);
    expect(app.topups.get()).toBeNull();
  });

  it.each(["Back", "a hand-over"])(
    "T8 %s during the wallet check opens no order or sheet later",
    async (how) => {
      const { boot, hold, handOver } = world();
      const { app, a4b } = await openShort(boot);
      await sleep(50);
      const release = hold("/wallet");
      fireEvent.click(within(a4b).getByRole("button", { name: TOP_UP }));
      await sleep(50);
      if (how === "Back") app.leave();
      else await handOver(app);
      release();
      await sleep(150);
      expect(sent(app, CREATE)).toEqual([]);
      expect(sheets(app)).toBe(0);
    },
  );

  it("T9 Check again that answers PAID before a hand-over is rendered doesn't start the join", async () => {
    const { boot, hold } = world();
    const { app, check } = await openPending(boot);
    const release = hold(`${CREATE}/`);
    fireEvent.click(check);
    await sleep(50);
    const started = app.client.getMutationCache().getAll().length;
    // The identity has moved and React hasn't committed that yet: the screen is still mounted.
    const now = app.session.getSnapshot();
    const moved = { ...now, identity: now.identity + 1 };
    const snapshot = vi.spyOn(app.session, "getSnapshot").mockReturnValue(moved);
    try {
      release();
      await sleep(100);
      expect(app.client.getMutationCache().getAll()).toHaveLength(started); // not even one that would be refused
      expect(bearers(app, JOIN)).toEqual([FIRST]);
    } finally {
      snapshot.mockRestore();
    }
  });
});
