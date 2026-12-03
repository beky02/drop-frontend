// F04d: one top-up that telebirr may pay, and a button that says what its tap does. The real Detail screen, hooks,
// session and QueryClient against the shared mock API. Amounts are literals: ETB 85 → 8500, the entry 1000, ETB 6 →
// 600, top-ups 5000 and 20000. `people()` adds a second user: the mock has one account.
import { FIXTURE_IDS } from "@drop/api/mocks";
import { setupMockServer } from "@drop/api/mocks/node";
import { createMockTelebirr, type MockTelebirr } from "@drop/telebirr/mock";
import type { PayOutcome } from "@drop/telebirr";
import { TAP_LATCH_MS } from "@drop/ui";
import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { memoryStorage, problem, revocableSession } from "../../test/app";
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

// A ceiling, not a wait: the cases that keep polling take ≈ 0.3 s alone but 1.7 s beside one `pnpm check` (F20d), and
// two lanes may run two checks at once.
vi.setConfig({ testTimeout: 15_000 });

const { lgTv, user: A_USER } = FIXTURE_IDS;
const B_USER = "b0000000-0000-4000-8000-00000000000b";
const JOIN = `/drops/${lgTv}/registrations`;
const CREATE = "/wallet/topups";
const PAY = "Pay ETB 10 & join";
const TOP_UP = "Top up ETB 50 & join";
const TOP_UP_200 = "Top up ETB 200 & join";
const CHECK = "Check again";
const A4 = "Pay the entry fee to join";
const A4B = "Top up to join";
const JOINED = "You're in!";
const NOT_STARTED = "We couldn't start the top-up. Please try again.";
const NOT_CONFIRMED = /We couldn't confirm that you joined/;
const REFUSED = "We couldn't add you to this drop. Please try again later.";
/** The deadline's tests wait this long instead of the app's minute. */
const SHORT_WAIT_MS = 400;

type App = Awaited<ReturnType<typeof renderDetail>>;
type Boot = NonNullable<Parameters<typeof renderDetail>[0]>;
type Options = Parameters<typeof renderDetail>[1];

const mock = setupMockServer();
const booted: App[] = [];
beforeAll(() => mock.listen());
// Fake timers (F20d): the latch, the limits and the waits below are jumps of the fake clock. It also follows real
// time, a millisecond at a time, so Testing Library's `waitFor` still polls, TanStack's `setTimeout(0)` still
// delivers, and the mock's answers (real I/O, no timers) land as they do on real timers.
beforeEach(() => void vi.useFakeTimers({ shouldAdvanceTime: true, advanceTimeDelta: 1 }));
afterEach(async () => {
  cleanup();
  // A top-up outlives its screen and its test. End it here: the mock reuses order ids, so its polls would credit the
  // next test's order. No identity is current any more, so every one of them stops.
  for (const { session } of booted.splice(0)) {
    const gone = { ...session.getSnapshot(), identity: -1 };
    session.getSnapshot = () => gone;
  }
  // About 30 ms of real time too (the clock follows it), so a request already on its way lands before the reset.
  await new Promise((resolve) => setTimeout(resolve, 30));
  vi.useRealTimers(); // a poll still asleep on the fake clock never wakes
  mock.reset();
});
afterAll(() => mock.close());

/** A step of {@link pass}: the most fake time that goes by without a turn for the mock's answers. */
const STEP_MS = 10;
/**
 * Lets `ms` of the app's time go by in steps of {@link STEP_MS}, each with a turn of real I/O: an answer the mock gives
 * at once lands within a step, as it does in real time, so a jump never crosses a limit while one is on its way.
 */
async function pass(ms: number) {
  for (let left = ms; left > 0; left -= STEP_MS) {
    await act(() => vi.advanceTimersByTimeAsync(Math.min(left, STEP_MS)));
  }
}
const pastLatch = () => pass(TAP_LATCH_MS + 50);
const never = new Promise<void>(() => {});
function deferred() {
  let release!: () => void;
  const wait = new Promise<void>((resolve) => (release = resolve));
  return { wait, release };
}

const sent = (app: App, path: string) => app.sent.filter((request) => request.path === path);
const polled = (app: App) =>
  app.sent.filter((request) => request.path.startsWith(`${CREATE}/`)).map((r) => r.path);
const keysSent = (app: App, path: string) =>
  sent(app, path).map((r) => /^idempotency-key: (.+)$/im.exec(r.headers)?.[1]);
const amountsSent = (app: App) =>
  sent(app, CREATE).map((r) => (JSON.parse(r.body) as { amountSantim: number }).amountSantim);
const paysOf = (bridge: unknown) =>
  (bridge as MockTelebirr).calls.pay as unknown as readonly {
    orderId: string;
    amountSantim: string;
  }[];
/** The orders telebirr may take: PENDING, and their payload reached the sheet. */
const payable = (bridge: unknown) =>
  new Set(
    paysOf(bridge)
      .map((pay) => pay.orderId)
      .filter((id) => mock.db.topups[id]?.order.status === "PENDING"),
  ).size;

const button = (sheet: HTMLElement) =>
  within(sheet)
    .getAllByRole("button")
    .find((b) => /^(Top up ETB|Check again|Pay ETB|Try again)/.test(b.textContent ?? ""))!;
/** The main button's words, without what a busy one adds for screen readers. */
const label = (sheet: HTMLElement) => button(sheet).textContent?.replace(/\s*Please wait.*$/, "");
const picked = (sheet: HTMLElement) =>
  within(sheet)
    .getAllByRole("button", { pressed: true })
    .map((chip) => chip.textContent?.replace(/\s/g, " "));
const isBusy = (sheet: HTMLElement) => button(sheet).getAttribute("aria-busy") === "true";
async function idle(sheet: HTMLElement, timeout = 3000) {
  await waitFor(() => expect(isBusy(sheet)).toBe(false), { timeout });
}
/** A tap on the main button once it is idle and past the latch, and then its work is over. */
async function tap(sheet: HTMLElement) {
  await idle(sheet);
  await pastLatch();
  fireEvent.click(button(sheet));
}
const settled = (app: App) =>
  waitFor(() => expect(app.client.isMutating()).toBe(0), { timeout: 4000 });

/** A bridge whose sheets the test closes. */
function manualBridge() {
  const bridge = createMockTelebirr();
  const sheets: ((outcome: PayOutcome) => void)[] = [];
  bridge.pay = (payload) => {
    bridge.calls.pay.push(payload);
    return new Promise((resolve) => sheets.push(resolve));
  };
  return { bridge, sheets };
}

/** Requests the test holds, by path (or a prefix ending in "/"). */
function holds() {
  const held = new Map<string, Promise<void>>();
  return {
    delay: (path: string) =>
      [...held].find(([p]) => path === p || (p.endsWith("/") && path.startsWith(p)))?.[1],
    hold(path: string, until?: Promise<void>) {
      const { wait, release } = deferred();
      held.set(path, until ?? wait);
      return () => {
        held.delete(path);
        release();
      };
    },
  };
}

/** One phone, two users: A (the fixture's) and B, by whose sign-in each token is. */
function people(more?: (path: string, who: "A" | "B") => Response | undefined) {
  const revocable = revocableSession(mock);
  const signIns: { from: number; who: "A" | "B" }[] = [];
  function answer(path: string, request: Request) {
    const revoked = revocable.answer(path);
    if (revoked) return revoked;
    const token = /mock-access-(\d+)/.exec(request.headers.get("Authorization") ?? "");
    let who: "A" | "B" = "A";
    for (const change of signIns) if (token && Number(token[1]) >= change.from) who = change.who;
    const custom = more?.(path, who);
    if (custom) return custom;
    if (who === "B" && path === "/me") {
      return Response.json({
        ...mock.db.me,
        userId: B_USER,
        handle: "Meron_19",
        consentRequired: false,
      });
    }
    return undefined;
  }
  async function handTo(app: App, who: "A" | "B") {
    signIns.push({ from: mock.db.counters.session + 1, who });
    const next = app.session.getSnapshot().identity + 1;
    await act(() => revocable.handOver(app));
    await waitFor(() =>
      expect(app.session.getSnapshot()).toMatchObject({ status: "signed-in", identity: next }),
    );
  }
  return { answer, handTo };
}

async function openDetail(boot: Boot = {}, options: Options = {}) {
  mock.db.me.preferences.locale = "en";
  navigation.setUrl(`/drop/?id=${lgTv}`);
  const app = await renderDetail(boot, options);
  booted.push(app);
  await screen.findByRole("heading", { level: 1, name: 'LG 55" TV' });
  return app;
}

/** The bar's join, then A4's price on the button. */
async function tapPay() {
  fireEvent.click(await screen.findByRole("button", { name: "Join drop · ETB 10" }));
  const a4 = await screen.findByRole("dialog", { name: A4 });
  await pastLatch();
  fireEvent.click(await within(a4).findByRole("button", { name: PAY }));
}

/** A tap on join with too little balance: A4b. */
async function toA4b() {
  await tapPay();
  const a4b = await screen.findByRole("dialog", { name: A4B });
  await pastLatch();
  return a4b;
}

async function openShort(boot: Boot = {}, options: Options = {}) {
  mock.db.wallet.balanceSantim = 600;
  const app = await openDetail(boot, options);
  return { app, a4b: await toA4b() };
}

async function pick200(a4b: HTMLElement) {
  fireEvent.click(within(a4b).getByRole("button", { name: "ETB 200" }));
  return within(a4b).findByRole("button", { name: TOP_UP_200 });
}

/** A top-up left PENDING after its polls: "Check again". */
async function openPending(boot: Boot = {}, amount: "50" | "200" = "50") {
  mock.db.topupPendingPolls = 100_000;
  const { app, a4b } = await openShort(boot, { pollLimit: 2 });
  const topUp = amount === "200" ? await pick200(a4b) : button(a4b);
  fireEvent.click(topUp);
  const check = await within(a4b).findByRole("button", { name: CHECK });
  await idle(a4b);
  await pastLatch();
  return { app, a4b, check, orderId: paysOf(app.bridge)[0]!.orderId };
}

describe("at most one order telebirr may pay (F04d AC 1)", () => {
  /** A top-up that got as far as `during`. */
  async function inFlight(during: string, boot: Boot = {}) {
    mock.db.topupPendingPolls = 100_000;
    const { bridge, sheets } = manualBridge();
    const { app, a4b } = await openShort({ ...boot, bridge }, { pollLimit: 100_000 });
    fireEvent.click(button(a4b));
    await waitFor(() => expect(sheets).toHaveLength(1));
    if (during === "the polling") {
      sheets[0]!("success");
      await waitFor(() => expect(polled(app).length).toBeGreaterThan(0));
    }
    return { app, bridge };
  }

  it.each(["the sheet", "the polling"])(
    "1a Back during %s: one order, one sheet",
    async (during) => {
      const { app, bridge } = await inFlight(during);
      app.leave();
      app.back();
      const again = await toA4b();
      expect(label(again)).toBe(CHECK);
      await tap(again);
      await pass(100);
      await idle(again);
      expect({ payable: payable(bridge), sheets: paysOf(bridge).length }).toEqual({
        payable: 1,
        sheets: 1,
      });
      expect(amountsSent(app)).toEqual([5000]);
    },
  );

  it.each(["the sheet", "the polling"])(
    "1b a hand-over to the same person during %s: one order, one sheet",
    async (during) => {
      const { answer, handTo } = people();
      const { app, bridge } = await inFlight(during, { answer });
      await handTo(app, "A");
      const again = await toA4b();
      expect(label(again)).toBe(CHECK);
      await tap(again);
      await pass(100);
      await idle(again);
      expect({ payable: payable(bridge), sheets: paysOf(bridge).length }).toEqual({
        payable: 1,
        sheets: 1,
      });
      expect(amountsSent(app)).toEqual([5000]);
    },
  );

  it.each(["the sheet", "the polling"])(
    "1c a reload during %s: one order, one sheet",
    async (during) => {
      const storage = memoryStorage();
      const { bridge } = await inFlight(during, { storage });
      cleanup();
      const { app: reloaded, a4b } = await openShort({ storage, bridge }, { pollLimit: 3 });
      expect(label(a4b)).toBe(CHECK);
      await tap(a4b);
      await waitFor(() => expect(polled(reloaded)).toHaveLength(1));
      await idle(a4b);
      expect({ payable: payable(bridge), sheets: paysOf(bridge).length }).toEqual({
        payable: 1,
        sheets: 1,
      });
      expect(amountsSent(reloaded)).toEqual([]);
    },
  );

  it("1d A, B, A: B doesn't see, ask about or forget A's order, and tops up beside it", async () => {
    const { answer, handTo } = people();
    const { app, orderId } = await openPending({ answer });
    await handTo(app, "B");
    const ofB = await toA4b();
    expect(label(ofB)).toBe(TOP_UP);
    const before = polled(app).length;
    await tap(ofB);
    await within(ofB).findByRole("button", { name: CHECK });
    await idle(ofB);
    expect(polled(app).slice(before)).not.toContain(`${CREATE}/${orderId}`);

    await handTo(app, "A");
    const ofA = await toA4b();
    expect(label(ofA)).toBe(CHECK);
    await tap(ofA);
    await waitFor(() => expect(polled(app).at(-1)).toBe(`${CREATE}/${orderId}`));
    await idle(ofA);
    expect(paysOf(app.bridge)).toHaveLength(2); // one each
  });

  it.each(["throws", "drops it silently", "can't be read"])(
    "1e storage %s: no create and no sheet, also after a reload (Q5)",
    async (how) => {
      mock.db.topupPendingPolls = 100_000;
      const storage = memoryStorage();
      const { getItem, setItem } = storage;
      const ours = (name: string) => name.startsWith("drop.topup.");
      storage.setItem = (name, value) => {
        if (!ours(name) || how === "can't be read") return setItem(name, value);
        if (how === "throws") throw new DOMException("full", "QuotaExceededError");
      };
      storage.getItem = (name) => {
        if (ours(name) && how === "can't be read")
          throw new DOMException("denied", "SecurityError");
        return getItem(name);
      };
      const bridge = createMockTelebirr();
      for (let load = 0; load < 2; load += 1) {
        const { app, a4b } = await openShort({ storage, bridge }, { pollLimit: 2 });
        fireEvent.click(button(a4b));
        expect(await within(a4b).findByText(NOT_STARTED)).toBeInTheDocument();
        expect(sent(app, CREATE)).toEqual([]);
        expect(paysOf(bridge)).toEqual([]);
        cleanup();
      }
    },
  );

  it("1e storage that refuses only the order: created, but no sheet opens (Q5)", async () => {
    const storage = memoryStorage();
    const { setItem } = storage;
    storage.setItem = (name, value) => {
      if (name.startsWith("drop.topup.") && value.includes("orderId")) {
        throw new DOMException("full", "QuotaExceededError");
      }
      setItem(name, value);
    };
    const { app, a4b } = await openShort({ storage });
    fireEvent.click(button(a4b));
    expect(await within(a4b).findByText(NOT_STARTED)).toBeInTheDocument();
    expect(sent(app, CREATE)).toHaveLength(1);
    expect(paysOf(app.bridge)).toEqual([]);
  });

  it("1f a second screen while the create is out: busy, and one create", async () => {
    const { delay, hold } = holds();
    const { app, a4b } = await openShort({ delay });
    const release = hold(CREATE);
    fireEvent.click(button(a4b));
    await waitFor(() => expect(sent(app, CREATE)).toHaveLength(1));
    app.leave();
    app.back();
    const again = await toA4b();
    expect(isBusy(again)).toBe(true);
    fireEvent.click(button(again));
    await pass(100);
    expect(sent(app, CREATE)).toHaveLength(1);
    release();
    await settled(app);
    expect(paysOf(app.bridge)).toEqual([]);
  });

  it("1g R19 a create without an answer is sent again with its key: one order", async () => {
    mock.use("topup:LOST", { once: true });
    const { app, a4b } = await openShort();
    fireEvent.click(button(a4b));
    expect(await within(a4b).findByText(NOT_STARTED)).toBeInTheDocument();
    await tap(a4b);
    expect(
      await screen.findByRole("dialog", { name: JOINED }, { timeout: 3000 }),
    ).toBeInTheDocument();
    const keys = keysSent(app, CREATE);
    expect(keys).toHaveLength(2);
    expect(keys[1]).toBe(keys[0]);
    expect(Object.keys(mock.db.topups)).toHaveLength(1);
    expect(paysOf(app.bridge)).toHaveLength(1);
  });

  it("1g another amount after a create without an answer is a new action: one sheet", async () => {
    mock.use("topup:LOST", { once: true });
    const { app, a4b } = await openShort();
    fireEvent.click(button(a4b));
    expect(await within(a4b).findByText(NOT_STARTED)).toBeInTheDocument();
    await pick200(a4b);
    await tap(a4b);
    expect(
      await screen.findByRole("dialog", { name: JOINED }, { timeout: 3000 }),
    ).toBeInTheDocument();
    const keys = keysSent(app, CREATE);
    expect(keys[1]).not.toBe(keys[0]);
    expect(amountsSent(app)).toEqual([5000, 20000]);
    expect(paysOf(app.bridge).map((pay) => pay.amountSantim)).toEqual(["20000"]);
  });

  it("1h a hand-over during the create, the same person taps again: the same key, one sheet", async () => {
    mock.db.topupPendingPolls = 100_000;
    const { answer, handTo } = people();
    const gate = deferred();
    let creates = 0;
    const { app, a4b } = await openShort(
      { answer, delay: (path) => (path === CREATE && ++creates === 1 ? gate.wait : undefined) },
      { pollLimit: 2 },
    );
    fireEvent.click(button(a4b));
    await waitFor(() => expect(creates).toBe(1));
    await handTo(app, "A");
    const again = await toA4b();
    await tap(again);
    await waitFor(() => expect(creates).toBe(2));
    gate.release();
    await settled(app);
    const keys = keysSent(app, CREATE);
    expect(keys[1]).toBe(keys[0]);
    expect(paysOf(app.bridge)).toHaveLength(1);
    expect(Object.keys(mock.db.topups)).toHaveLength(1);
  });

  it("1i a sheet that never answers doesn't lock the next create once its order is over", async () => {
    mock.db.topupOutcome = "EXPIRED";
    mock.db.topupPendingPolls = 0;
    const { bridge, sheets } = manualBridge();
    const { app, a4b } = await openShort({ bridge });
    fireEvent.click(button(a4b));
    await waitFor(() => expect(sheets).toHaveLength(1));
    app.leave();
    app.back();
    const again = await toA4b();
    await tap(again); // EXPIRED: G4
    const g4 = await screen.findByRole("dialog", { name: /Payment didn't go through/ });
    mock.use("topup:NETWORK", { once: true });
    await tap(g4);
    const after = await screen.findByRole("dialog", { name: A4B });
    expect(await within(after).findByText(NOT_STARTED)).toBeInTheDocument();
    expect(isBusy(after)).toBe(false);
  });
});

describe("a button without an amount never pays, and the amount shown is the amount ordered (F04d AC 2)", () => {
  it("2a a 404 on Check again: the priced button, nothing created (Q1)", async () => {
    const { app, a4b, check, orderId } = await openPending();
    delete mock.db.topups[orderId];
    fireEvent.click(check);
    expect(await within(a4b).findByRole("button", { name: TOP_UP })).toBeInTheDocument();
    await idle(a4b);
    expect(amountsSent(app)).toEqual([5000]);
    expect(paysOf(app.bridge)).toHaveLength(1);
    await tap(a4b);
    await waitFor(() => expect(amountsSent(app)).toEqual([5000, 5000]));
  });

  it("2a a 404 and a covered wallet: A4, nothing created", async () => {
    const { app, check, orderId } = await openPending();
    delete mock.db.topups[orderId];
    mock.db.wallet.balanceSantim = 5600;
    fireEvent.click(check);
    expect(await screen.findByRole("button", { name: PAY })).toBeInTheDocument();
    await settled(app);
    expect(sent(app, JOIN)).toHaveLength(1);
    expect(amountsSent(app)).toEqual([5000]);
  });

  it("2b PAID on Check again: A4 with the price; Pay joins with the first key (Q2)", async () => {
    const { app, check } = await openPending();
    mock.db.topupPendingPolls = 0;
    fireEvent.click(check);
    const a4 = await screen.findByRole("dialog", { name: A4 });
    await pass(150);
    expect(sent(app, JOIN)).toHaveLength(1);
    expect(mock.db.wallet.balanceSantim).toBe(5600);
    await tap(a4);
    expect(await screen.findByRole("dialog", { name: JOINED })).toBeInTheDocument();
    const keys = keysSent(app, JOIN);
    expect(keys[1]).toBe(keys[0]);
    expect(mock.db.wallet.balanceSantim).toBe(4600);
  });

  it("2b PAID, but the balance is still short: the priced A4b, no join", async () => {
    let spent = false;
    const { app, a4b, check } = await openPending({
      answer: (path) =>
        spent && path === "/wallet"
          ? Response.json({
              balanceSantim: 300,
              balanceCapSantim: 100000,
              freeTokens: 0,
              todaySpentSantim: 0,
              dailyLimitSantim: 30000,
              // 0.8.0's required fields: the cap minus the balance.
              waitingTopupSantim: 0,
              topupRoomSantim: 99700,
            })
          : undefined,
    });
    mock.db.topupPendingPolls = 0;
    spent = true;
    fireEvent.click(check);
    expect(await within(a4b).findByRole("button", { name: TOP_UP })).toBeInTheDocument();
    await idle(a4b);
    expect(sent(app, JOIN)).toHaveLength(1);
    expect(amountsSent(app)).toEqual([5000]);
  });

  it("2b PAID and the wallet can't be read: A4, whose Pay the server decides", async () => {
    let down = false;
    const { app, check } = await openPending({
      answer: (path) => (down && path === "/wallet" ? problem(403, "FORBIDDEN") : undefined),
    });
    mock.db.topupPendingPolls = 0;
    down = true;
    fireEvent.click(check);
    expect(await screen.findByRole("dialog", { name: A4 })).toBeInTheDocument();
    expect(sent(app, JOIN)).toHaveLength(1);
  });

  it.each(["and stays away", "and comes back"])(
    "2c Back during the create %s: no sheet (Q3)",
    async (then) => {
      const { delay, hold } = holds();
      const { app, a4b } = await openShort({ delay });
      const release = hold(CREATE);
      fireEvent.click(button(a4b));
      await waitFor(() => expect(sent(app, CREATE)).toHaveLength(1));
      app.leave();
      if (then === "and comes back") app.back();
      release();
      await settled(app);
      expect(paysOf(app.bridge)).toEqual([]);
      expect(sent(app, JOIN)).toHaveLength(1);
    },
  );

  it("2d ETB 200 ordered, Back during the create: busy with ETB 200, its chip picked", async () => {
    const { delay, hold } = holds();
    const { app, a4b } = await openShort({ delay });
    const topUp = await pick200(a4b);
    const release = hold(CREATE);
    fireEvent.click(topUp);
    await waitFor(() => expect(sent(app, CREATE)).toHaveLength(1));
    app.leave();
    app.back();
    const again = await toA4b();
    expect({ label: label(again), busy: isBusy(again), picked: picked(again) }).toEqual({
      label: TOP_UP_200,
      busy: true,
      picked: ["ETB 200"],
    });
    expect(amountsSent(app)).toEqual([20000]);
    release();
    await settled(app);
  });

  it("2e ETB 200 being polled, Back, it FAILS: the label turns into what the tap orders", async () => {
    mock.db.topupPendingPolls = 100_000;
    const { app, a4b } = await openShort({}, { pollLimit: 100_000 });
    fireEvent.click(await pick200(a4b));
    await waitFor(() => expect(polled(app).length).toBeGreaterThan(0));
    app.leave();
    app.back();
    const again = await toA4b();
    expect(label(again)).toBe(CHECK);
    expect(picked(again)).toEqual(["ETB 200"]);
    mock.db.topupOutcome = "FAILED";
    mock.db.topupPendingPolls = 0;
    await waitFor(() => expect(label(again)).toBe(TOP_UP));
    expect(picked(again)).toEqual(["ETB 50"]);
    await tap(again);
    await waitFor(() => expect(amountsSent(app)).toEqual([20000, 5000]));
  });

  it("2f M22: an auto-covered A4 stays A4 while its Pay is sending", async () => {
    const { delay, hold } = holds();
    const { app } = await openShort({ delay });
    mock.db.wallet.balanceSantim = 5600;
    await act(() => app.client.invalidateQueries({ queryKey: ["wallet"] }));
    const pay = await screen.findByRole("button", { name: PAY });
    await pastLatch();
    const release = hold(JOIN);
    fireEvent.click(pay);
    await waitFor(() => expect(sent(app, JOIN)).toHaveLength(2));
    await pass(50);
    expect(screen.queryByRole("dialog", { name: A4B })).toBeNull();
    release();
    await settled(app);
  });

  it("2g an order released just before the tap on Check again: that tap creates nothing", async () => {
    const { app, a4b, check, orderId } = await openPending();
    act(() => {
      app.topups.release(orderId); // another screen's check, not rendered yet
      fireEvent.click(check);
    });
    await pass(150);
    await idle(a4b);
    expect(amountsSent(app)).toEqual([5000]);
    expect(paysOf(app.bridge)).toHaveLength(1);
    expect(sent(app, JOIN)).toHaveLength(1);
  });

  it("2g an order kept just before the tap on a priced button: that tap only leaves Check again", async () => {
    const { app, a4b } = await openShort();
    const topUp = button(a4b);
    act(() => {
      const key = app.topups.begin(20000)!;
      app.topups.open(key, "f0000000-0000-4000-8000-00000000beef");
      fireEvent.click(topUp);
    });
    await waitFor(() => expect(label(a4b)).toBe(CHECK));
    await idle(a4b);
    expect(amountsSent(app)).toEqual([]);
    expect(paysOf(app.bridge)).toEqual([]);
    // That tap was no failed top-up: once the order is over the priced button comes back without that note.
    act(() => app.topups.release("f0000000-0000-4000-8000-00000000beef"));
    await waitFor(() => expect(label(a4b)).toBe(TOP_UP));
    expect(within(a4b).queryByText(NOT_STARTED)).toBeNull();
  });

  it("2h two taps in one batch: one top-up", async () => {
    const { app, a4b } = await openShort();
    const topUp = button(a4b);
    act(() => {
      topUp.click();
      topUp.click();
    });
    expect(
      await screen.findByRole("dialog", { name: JOINED }, { timeout: 3000 }),
    ).toBeInTheDocument();
    expect(amountsSent(app)).toEqual([5000]);
  });

  it.each([
    ["ETB 50", 5000],
    ["ETB 100", 10000],
    ["ETB 200", 20000],
  ] as const)(
    "2i the chip %s: that amount on the button, in the order and in telebirr's sheet",
    async (chip, santim) => {
      const { app, a4b } = await openShort();
      fireEvent.click(within(a4b).getByRole("button", { name: chip }));
      await waitFor(() => expect(label(a4b)).toBe(`Top up ${chip} & join`));
      await tap(a4b);
      await waitFor(() => expect(paysOf(app.bridge)).toHaveLength(1));
      expect(amountsSent(app)).toEqual([santim]);
      expect(paysOf(app.bridge)[0]!.amountSantim).toBe(String(santim)); // payload values are strings (0.9.0)
      await settled(app);
    },
  );

  it("2j a kept ETB 200 that FAILED: G4's priced retry orders ETB 200", async () => {
    const { app, check } = await openPending({}, "200");
    mock.db.topupPendingPolls = 0;
    mock.db.topupOutcome = "FAILED";
    fireEvent.click(check);
    const g4 = await screen.findByRole("dialog", { name: /Payment didn't go through/ });
    expect(label(g4)).toBe("Try again · ETB 200");
    expect(amountsSent(app)).toEqual([20000]);
    await tap(g4);
    await waitFor(() => expect(amountsSent(app)).toEqual([20000, 20000]));
  });
});

describe("no busy state outlives the limit while the server doesn't answer (F04d AC 3)", () => {
  it.each([
    ["the check", `${CREATE}/`],
    ["the check's wallet read", "/wallet"],
  ])(
    "3a %s never answers: Check again is usable again, and nothing is released",
    async (_, path) => {
      mock.db.topupPendingPolls = 100_000;
      const { delay, hold } = holds();
      const { app, a4b } = await openShort({ delay }, { pollLimit: 2, maxWaitMs: SHORT_WAIT_MS });
      fireEvent.click(button(a4b));
      await within(a4b).findByRole("button", { name: CHECK });
      await idle(a4b);
      const release = hold(path);
      await tap(a4b);
      await waitFor(() => expect(isBusy(a4b)).toBe(true));
      await pass(SHORT_WAIT_MS); // the limit, from the tap
      await idle(a4b, 1500);
      expect(label(a4b)).toBe(CHECK);
      expect(app.topups.get()).not.toBeNull();
      release();
    },
  );

  it.each([
    ["the wallet read", "/wallet"],
    ["the create", CREATE],
  ])(
    "3a %s before the sheet never answers: couldn't start, usable, and the next tap works",
    async (_, path) => {
      const { delay, hold } = holds();
      const { app, a4b } = await openShort({ delay }, { maxWaitMs: SHORT_WAIT_MS });
      await pass(50);
      const release = hold(path, never);
      fireEvent.click(button(a4b));
      await waitFor(() => expect(isBusy(a4b)).toBe(true));
      await pass(SHORT_WAIT_MS); // the limit, from the tap
      await idle(a4b, 1500);
      expect(await within(a4b).findByText(NOT_STARTED)).toBeInTheDocument();
      expect(paysOf(app.bridge)).toEqual([]);
      release();
      await tap(a4b);
      await waitFor(() => expect(paysOf(app.bridge)).toHaveLength(1));
    },
  );

  it("3a the balance never loaded and its read hangs: the next tap reads it afresh", async () => {
    let silent = true;
    const { app, a4b } = await openShort(
      { delay: (path) => (silent && path === "/wallet" ? never : undefined) },
      { maxWaitMs: SHORT_WAIT_MS },
    );
    fireEvent.click(button(a4b));
    await pass(SHORT_WAIT_MS); // the limit, from the tap
    expect(await within(a4b).findByText(NOT_STARTED, {}, { timeout: 1500 })).toBeInTheDocument();
    silent = false;
    await tap(a4b);
    await waitFor(() => expect(paysOf(app.bridge)).toHaveLength(1));
  });

  it("3a a poll never answers: Check again by the limit, the order kept", async () => {
    mock.db.topupPendingPolls = 100_000;
    const { delay, hold } = holds();
    const { app, a4b } = await openShort({ delay }, { pollLimit: 5, maxWaitMs: SHORT_WAIT_MS });
    const release = hold(`${CREATE}/`, never);
    fireEvent.click(button(a4b));
    await waitFor(() => expect(paysOf(app.bridge)).toHaveLength(1));
    await pass(SHORT_WAIT_MS); // the limit, from the sheet's close
    await idle(a4b, 1500);
    expect(label(a4b)).toBe(CHECK);
    expect(app.topups.get()).toMatchObject({ amountSantim: 5000 });
    release();
  });

  it("3a telebirr's bridge never loads: couldn't start, usable", async () => {
    const { a4b } = await openShort(
      {},
      { maxWaitMs: SHORT_WAIT_MS, loadBridge: () => new Promise(() => {}) },
    );
    fireEvent.click(button(a4b));
    await waitFor(() => expect(isBusy(a4b)).toBe(true));
    await pass(SHORT_WAIT_MS); // the limit, from the tap
    await idle(a4b, 1500);
    expect(await within(a4b).findByText(NOT_STARTED)).toBeInTheDocument();
  });

  it("3a /me never answers before a top-up: couldn't start, nothing sent", async () => {
    const { delay, hold } = holds();
    const { app, a4b } = await openShort({ delay }, { maxWaitMs: SHORT_WAIT_MS });
    hold("/me", never);
    app.client.removeQueries({ queryKey: ["me"] });
    fireEvent.click(button(a4b));
    await pass(SHORT_WAIT_MS); // the limit, from the tap
    await idle(a4b, 1500);
    expect(await within(a4b).findByText(NOT_STARTED)).toBeInTheDocument();
    expect(sent(app, CREATE)).toEqual([]);
  });

  it("3b a hung poll, then a hand-over: the next screen isn't locked", async () => {
    mock.db.topupPendingPolls = 100_000;
    const { answer, handTo } = people();
    const { delay, hold } = holds();
    const { app, a4b } = await openShort({ answer, delay }, { pollLimit: 3 });
    const release = hold(`${CREATE}/`);
    fireEvent.click(button(a4b));
    await waitFor(() => expect(polled(app)).toHaveLength(1));
    await handTo(app, "A");
    const again = await toA4b();
    expect(isBusy(again)).toBe(false);
    release();
    await settled(app);
  });
});

describe("a kept order's amount is its owner's (F04d AC 4)", () => {
  it("4a B sees the priced preset, never A's ETB 200, and orders that", async () => {
    const { answer, handTo } = people();
    const { app } = await openPending({ answer }, "200");
    await handTo(app, "B");
    const ofB = await toA4b();
    expect({ label: label(ofB), picked: picked(ofB) }).toEqual({
      label: TOP_UP,
      picked: ["ETB 50"],
    });
    await tap(ofB);
    await waitFor(() => expect(amountsSent(app)).toEqual([20000, 5000]));
  });

  it("4a B isn't busy with A's create, and doesn't see its amount", async () => {
    const { answer, handTo } = people();
    const { delay, hold } = holds();
    const { app, a4b } = await openShort({ answer, delay });
    const topUp = await pick200(a4b);
    const release = hold(CREATE);
    fireEvent.click(topUp);
    await waitFor(() => expect(sent(app, CREATE)).toHaveLength(1));
    await handTo(app, "B");
    const ofB = await toA4b();
    expect({ label: label(ofB), busy: isBusy(ofB) }).toEqual({ label: TOP_UP, busy: false });
    release();
    await settled(app);
  });

  it("4b SEC8 a released ETB 200 and a failed wallet read: the preset, not ETB 200", async () => {
    let down = false;
    const { app, orderId } = await openPending(
      { answer: (path) => (down && path === "/wallet" ? problem(403, "FORBIDDEN") : undefined) },
      "200",
    );
    app.leave();
    app.back();
    const again = await toA4b();
    delete mock.db.topups[orderId];
    down = true;
    await tap(again);
    await waitFor(() => expect(label(again)).toBe(TOP_UP));
    await idle(again);
    expect(picked(again)).toEqual(["ETB 50"]);
    expect(within(again).queryByText(NOT_STARTED)).toBeNull(); // that tap started no top-up (review A4)
  });
});

describe("join keys and open sends are their owner's (F04d D5)", () => {
  const gateway = () => new Response("", { status: 502 });

  it("5a SEC6: B's own first 403 is a refusal, and A's key and open send stay A's", async () => {
    const { answer, handTo } = people((path, who) => {
      if (path !== JOIN) return undefined;
      return who === "B" ? problem(403, "FORBIDDEN") : gateway();
    });
    const app = await openDetail({ answer });
    await tapPay();
    await screen.findByText(NOT_CONFIRMED);
    const [ofA] = keysSent(app, JOIN);
    await handTo(app, "B");
    await tapPay();
    expect(await screen.findByText(REFUSED)).toBeInTheDocument();
    expect(app.keys.get(lgTv)).toBe(ofA);
    expect(app.keys.openSends(lgTv)).toHaveLength(1);
  });

  it("5b SEC7: A's late 201 doesn't delete B's key", async () => {
    const gate = deferred();
    let sends = 0;
    const { answer, handTo } = people((path, who) =>
      path === JOIN && who === "B" ? problem(403, "FORBIDDEN") : undefined,
    );
    const app = await openDetail({
      answer,
      delay: (path) => (path === JOIN && ++sends === 1 ? gate.wait : undefined),
    });
    await tapPay();
    await waitFor(() => expect(sends).toBe(1));
    await handTo(app, "B");
    await tapPay();
    await screen.findByText(REFUSED);
    const [ofA, ofB] = keysSent(app, JOIN);
    expect(ofB).not.toBe(ofA);
    gate.release();
    await settled(app);
    expect(app.allKeys.of(B_USER).get(lgTv)).toBe(ofB);
    expect(app.keys.get(lgTv)).toBeNull(); // A joined
  });

  it("5b N8: A unknown, B joins as themself, A again and a 403: still couldn't confirm", async () => {
    let sendsOfA = 0;
    const { answer, handTo } = people((path, who) => {
      // Neither is shown in the drop by their own reads ("joined" comes from /me/drops since B31, F64): the mock's one
      // database would show B's join to A.
      if (path === "/me/drops") return Response.json({ items: [], nextCursor: null });
      if (path !== JOIN || who === "B") return undefined;
      sendsOfA += 1;
      return sendsOfA === 1 ? gateway() : problem(403, "FORBIDDEN");
    });
    const app = await openDetail({ answer });
    await tapPay();
    await screen.findByText(NOT_CONFIRMED);
    const [ofA] = keysSent(app, JOIN);
    await handTo(app, "B");
    await tapPay();
    await screen.findByRole("dialog", { name: JOINED });
    await handTo(app, "A");
    await tapPay();
    expect(await screen.findByText(NOT_CONFIRMED)).toBeInTheDocument();
    expect(keysSent(app, JOIN).at(-1)).toBe(ofA);
  });

  it.each([
    ["M19 the older's 201 lands, then the newer's 403", 403, "FORBIDDEN", "first"],
    ["N7 the newer's FLAG_OFF while the older is open", 409, "FLAG_OFF", "last"],
    ["N7 the newer's 404 while the older is open", 404, "NOT_FOUND", "last"],
  ] as const)("5c %s: couldn't confirm, never refused", async (_, status, code, older) => {
    const gates = [deferred(), deferred()] as const;
    let sends = 0;
    let newerAnswers = false;
    const app = await openDetail({
      delay: (path) => (path === JOIN ? gates[Math.min(sends++, 1)]!.wait : undefined),
      answer: (path) => {
        if (path === JOIN && newerAnswers) return problem(status, code);
        if (path === `/drops/${lgTv}` && sends === 2) {
          return Response.json({ ...mock.db.drops[lgTv], isRegistered: false });
        }
        return undefined;
      },
    });
    await tapPay();
    await waitFor(() => expect(sends).toBe(1));
    app.leave();
    app.back();
    await tapPay();
    await waitFor(() => expect(sends).toBe(2));
    if (older === "first") {
      gates[0].release();
      await waitFor(() => expect(mock.db.wallet.balanceSantim).toBe(7500));
      await pass(80);
    }
    newerAnswers = true;
    gates[1].release();
    expect(await screen.findByText(NOT_CONFIRMED)).toBeInTheDocument();
    expect(screen.queryByText(REFUSED)).toBeNull();
    newerAnswers = false;
    gates[0].release();
    await settled(app);
  });

  it("5d M16: a mark that can't be removed doesn't hide a later refusal", async () => {
    const storage = memoryStorage();
    storage.removeItem = () => {
      throw new DOMException("denied", "SecurityError");
    };
    let sends = 0;
    const app = await openDetail({
      storage,
      answer: (path) => {
        if (path !== JOIN) return undefined;
        sends += 1;
        return sends === 1 ? problem(409, "LIMIT_REACHED_DAILY") : problem(403, "FORBIDDEN");
      },
    });
    await tapPay();
    await screen.findByRole("button", { name: "See my limits" });
    app.leave();
    app.back();
    await tapPay();
    expect(await screen.findByText(REFUSED)).toBeInTheDocument();
  });

  it("5e R13: storage refuses the key, unknown, Back: the same key", async () => {
    const storage = memoryStorage();
    const { setItem } = storage;
    storage.setItem = (name, value) => {
      if (name.startsWith("drop.join.")) throw new DOMException("full", "QuotaExceededError");
      setItem(name, value);
    };
    let sends = 0;
    const app = await openDetail({
      storage,
      answer: (path) => (path === JOIN && ++sends === 1 ? gateway() : undefined),
    });
    await tapPay();
    await screen.findByText(NOT_CONFIRMED);
    app.leave();
    app.back();
    await tapPay();
    await waitFor(() => expect(sends).toBe(2));
    const [first, second] = keysSent(app, JOIN);
    expect(second).toBe(first);
  });

  it("5f a join tapped before /me answers waits, then sends the key this owner kept", async () => {
    const storage = memoryStorage();
    let unknown = true;
    const boot = {
      storage,
      answer: (path: string) => (unknown && path === JOIN ? gateway() : undefined),
    };
    const first = await openDetail(boot);
    await tapPay();
    await screen.findByText(NOT_CONFIRMED);
    const [kept] = keysSent(first, JOIN);
    cleanup();

    unknown = false;
    const gate = deferred();
    const app = await openDetail({
      ...boot,
      delay: (path) => (path === "/me" ? gate.wait : undefined),
    });
    await tapPay();
    await pass(100);
    expect(sent(app, JOIN)).toEqual([]);
    gate.release();
    expect(await screen.findByRole("dialog", { name: JOINED })).toBeInTheDocument();
    expect(keysSent(app, JOIN)).toEqual([kept]);
  });

  it("5f /me refused before a join: couldn't confirm with the price, nothing sent, Try again joins", async () => {
    let down = true;
    const app = await openDetail({
      answer: (path) => (down && path === "/me" ? problem(403, "FORBIDDEN") : undefined),
    });
    await tapPay();
    expect(await screen.findByText(NOT_CONFIRMED)).toBeInTheDocument();
    expect(screen.queryByText(REFUSED)).toBeNull();
    expect(sent(app, JOIN)).toEqual([]);
    down = false;
    await pastLatch();
    fireEvent.click(screen.getByRole("button", { name: "Try again · ETB 10" }));
    await waitFor(() => expect(sent(app, JOIN)).toHaveLength(1));
    await settled(app);
    expect(mock.db.wallet.balanceSantim).toBe(7500);
  });

  it("5f /me never answers before a join: G3 with the price by the limit, nothing sent", async () => {
    const app = await openDetail(
      { delay: (path) => (path === "/me" ? never : undefined) },
      { maxWaitMs: SHORT_WAIT_MS },
    );
    await tapPay();
    const reads = sent(app, "/me").length;
    await pass(SHORT_WAIT_MS); // the limit, from the tap
    expect(
      await screen.findByRole("heading", { name: "You're offline" }, { timeout: 1500 }),
    ).toBeInTheDocument();
    await pass(SHORT_WAIT_MS); // another limit
    expect(sent(app, "/me")).toHaveLength(reads); // one wait: not resent by itself for another limit
    expect(screen.getByRole("button", { name: "Try again · ETB 10" })).toBeInTheDocument();
    expect(sent(app, JOIN)).toEqual([]);
  });

  it("5f a hand-over while the join waits for /me: never sent for the next identity", async () => {
    const { answer, handTo } = people();
    const gate = deferred();
    let first = true;
    const app = await openDetail({
      answer,
      delay: (path) => {
        if (path !== "/me" || !first) return undefined;
        first = false;
        return gate.wait;
      },
    });
    await tapPay();
    await handTo(app, "B");
    gate.release();
    await settled(app);
    expect(sent(app, JOIN)).toEqual([]);
    expect(app.keys.get(lgTv)).toBeNull();
    expect(app.allKeys.of(B_USER).get(lgTv)).toBeNull();
  });

  it("5g names in storage carry their owner, and hold no token", async () => {
    mock.use("join:LOST");
    const app = await openDetail();
    await tapPay();
    await screen.findByRole("heading", { name: "You're offline" });
    expect(app.storage.getItem(`drop.join.${A_USER}.${lgTv}`)).toBe(keysSent(app, JOIN)[0]);
    for (let i = 0; i < app.storage.length; i += 1) {
      const name = app.storage.key(i)!;
      if (name !== "drop.session") expect(app.storage.getItem(name)).not.toMatch(/mock-|\+251/);
    }
  });
});

describe("what changes by itself is read out (F04d review A1, A3, A5)", () => {
  const said = (sheet: HTMLElement) => within(sheet).getByRole("status").textContent ?? "";

  it("A1 a kept order that ends behind Back: the new priced label is announced", async () => {
    mock.db.topupPendingPolls = 100_000;
    const { app, a4b } = await openShort({}, { pollLimit: 100_000 });
    fireEvent.click(await pick200(a4b));
    await waitFor(() => expect(polled(app).length).toBeGreaterThan(0));
    app.leave();
    app.back();
    const again = await toA4b();
    mock.db.topupOutcome = "FAILED";
    mock.db.topupPendingPolls = 0;
    await waitFor(() => expect(said(again)).toBe(TOP_UP));
  });

  it("A1 a 404 on Check again: the priced label is announced", async () => {
    const { a4b, check, orderId } = await openPending();
    delete mock.db.topups[orderId];
    fireEvent.click(check);
    await waitFor(() => expect(said(a4b)).toBe(TOP_UP));
  });

  it("A1 PAID but still short: the priced label is announced", async () => {
    let spent = false;
    const { a4b, check } = await openPending({
      answer: (path) =>
        spent && path === "/wallet"
          ? Response.json({
              balanceSantim: 300,
              balanceCapSantim: 100000,
              freeTokens: 0,
              todaySpentSantim: 0,
              dailyLimitSantim: 30000,
              // 0.8.0's required fields: the cap minus the balance.
              waitingTopupSantim: 0,
              topupRoomSantim: 99700,
            })
          : undefined,
    });
    mock.db.topupPendingPolls = 0;
    spent = true;
    fireEvent.click(check);
    await waitFor(() => expect(said(a4b)).toBe(TOP_UP));
  });

  it("A1 Back during the create: what the button is now is announced", async () => {
    const { delay, hold } = holds();
    const { app, a4b } = await openShort({ delay });
    const topUp = await pick200(a4b);
    const release = hold(CREATE);
    fireEvent.click(topUp);
    await waitFor(() => expect(sent(app, CREATE)).toHaveLength(1));
    app.leave();
    app.back();
    const again = await toA4b();
    expect(said(again)).toBe("Please wait…");
    release();
    await waitFor(() => expect(said(again)).toBe(TOP_UP));
  });

  it("A3 Check again answered PENDING again: the note changes to busy and back, so it is read again", async () => {
    const { delay, hold } = holds();
    const { a4b, check } = await openPending({ delay });
    expect(said(a4b)).toMatch(/hasn't confirmed/);
    const release = hold(`${CREATE}/`);
    fireEvent.click(check);
    await waitFor(() => expect(said(a4b)).toBe("Please wait…"));
    release();
    await waitFor(() => expect(said(a4b)).toMatch(/hasn't confirmed/));
  });

  it("A3 a retry after couldn't start: the old error isn't left up while it runs", async () => {
    // A refusal that reads "couldn't start" (BALANCE_CAP has its own line since F07b).
    mock.use("topup:FLAG_OFF");
    const { delay, hold } = holds();
    const { a4b } = await openShort({ delay });
    fireEvent.click(button(a4b));
    expect(await within(a4b).findByText(NOT_STARTED)).toBeInTheDocument();
    const release = hold(CREATE);
    await tap(a4b);
    await waitFor(() => expect(said(a4b)).toBe("Please wait…"));
    release();
    expect(await within(a4b).findByText(NOT_STARTED)).toBeInTheDocument();
  });

  it("A5 one live region from A4 to A4b", async () => {
    mock.db.wallet.balanceSantim = 600;
    await openDetail();
    fireEvent.click(await screen.findByRole("button", { name: "Join drop · ETB 10" }));
    const a4 = await screen.findByRole("dialog", { name: A4 });
    const region = within(a4).getByRole("status");
    await pastLatch();
    fireEvent.click(await within(a4).findByRole("button", { name: PAY }));
    const a4b = await screen.findByRole("dialog", { name: A4B });
    expect(within(a4b).getByRole("status")).toBe(region);
  });
});

describe("F07b review Q2: an ended order frees its room", () => {
  it("a Check again that answers FAILED reads the wallet again before G4's retry", async () => {
    const { app, check } = await openPending();
    await waitFor(() => expect(app.client.isFetching()).toBe(0));
    const reads = sent(app, "/wallet").length;
    mock.db.topupOutcome = "FAILED";
    mock.db.topupPendingPolls = 0;
    fireEvent.click(check);
    await screen.findByRole("dialog", { name: /Payment didn't go through/ });
    await waitFor(() => expect(sent(app, "/wallet").length).toBe(reads + 1));
  });
});

describe("one read where one is enough (F04d review P1)", () => {
  it("a PAID check reads the wallet once", async () => {
    const { app, check } = await openPending();
    await waitFor(() => expect(app.client.isFetching()).toBe(0));
    const reads = sent(app, "/wallet").length;
    mock.db.topupPendingPolls = 0;
    fireEvent.click(check);
    await screen.findByRole("dialog", { name: A4 });
    await pass(100);
    expect(sent(app, "/wallet")).toHaveLength(reads + 1);
  });
});

describe("the app's own limit is a minute (F04d AC 3, review S1)", () => {
  /**
   * One jump per wait, as before F20d: 10 ms steps over a minute would take seconds. The limit counts from the tap, so
   * an answer still on its way when the jump starts can't stretch it.
   */
  const jump = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

  it.each([
    ["from the tap, a create", CREATE],
    ["from the tap, the wallet read", "/wallet"],
    ["from the tap, the check", `${CREATE}/`],
  ] as const)("%s without an answer: busy at 58 s, idle by 60 s", async (what, path) => {
    const { delay, hold } = holds();
    const checking = what.endsWith("check");
    const a4b = checking ? (await openPending({ delay })).a4b : (await openShort({ delay })).a4b;
    await pass(50);
    hold(path, never);
    fireEvent.click(button(a4b));
    await waitFor(() => expect(isBusy(a4b)).toBe(true));
    await jump(58_000);
    expect(isBusy(a4b)).toBe(true);
    await jump(2_100);
    await idle(a4b, 1000);
  });

  it("from the sheet's close, polls without an answer: busy at 58 s, idle by 60 s, the order kept", async () => {
    mock.db.topupPendingPolls = 100_000;
    const { delay, hold } = holds();
    const { bridge, sheets } = manualBridge();
    const { app, a4b } = await openShort({ bridge, delay }, { pollLimit: 100_000 });
    fireEvent.click(button(a4b));
    await waitFor(() => expect(sheets).toHaveLength(1));
    await jump(90_000); // telebirr's sheet has no limit, and its time isn't the polls'
    expect(isBusy(a4b)).toBe(true);
    hold(`${CREATE}/`, never);
    sheets[0]!("success");
    await jump(58_000);
    expect(isBusy(a4b)).toBe(true);
    await jump(2_100);
    await idle(a4b, 1000);
    expect(app.topups.get()).not.toBeNull();
  });
});

describe("no promise to join where nothing will (design D1, a11y A2, the user's decision)", () => {
  const promise = /the ETB 10 entry is taken/;
  const says = (sheet: HTMLElement) => promise.test((sheet.textContent ?? "").replace(/\s/g, " "));

  it("the promise is beside the priced button, gone beside Check again, back with the price", async () => {
    mock.db.topupPendingPolls = 100_000;
    const { a4b, app } = await openShort({}, { pollLimit: 2 });
    expect(says(a4b)).toBe(true);
    fireEvent.click(button(a4b));
    await within(a4b).findByRole("button", { name: CHECK });
    await idle(a4b);
    expect(says(a4b)).toBe(false);
    act(() => app.topups.release(app.topups.get()!.orderId));
    await waitFor(() => expect(says(a4b)).toBe(true));
  });

  it("the promise stays while this screen's own top-up runs, not beside another screen's create", async () => {
    const { delay, hold } = holds();
    const { app, a4b } = await openShort({ delay });
    const release = hold(CREATE);
    fireEvent.click(button(a4b));
    await waitFor(() => expect(sent(app, CREATE)).toHaveLength(1));
    expect(says(a4b)).toBe(true); // it joins when this one is paid
    app.leave();
    app.back();
    expect(says(await toA4b())).toBe(false);
    release();
    await settled(app);
  });
});

describe("the money review's findings (F04d M1, M2, M3, M5, M6)", () => {
  const plain = (sheet: HTMLElement) => (sheet.textContent ?? "").replace(/\s/g, " ");
  const shortWallet = (balanceSantim: number) =>
    Response.json({
      balanceSantim,
      balanceCapSantim: 100000,
      freeTokens: 0,
      todaySpentSantim: 0,
      dailyLimitSantim: 30000,
      // 0.8.0's required fields. The room ignores any open order (the contract's room subtracts it): these tests
      // are about the balance, and every chip fits either way.
      waitingTopupSantim: 0,
      topupRoomSantim: 100000 - balanceSantim,
    });

  it.each([
    ["a poll", "PROCESSING"],
    ["a poll", "pending"],
    ["a poll", null],
    ["a poll", undefined],
    ["Check again", "PROCESSING"],
    ["Check again", "pending"],
    ["Check again", null],
    ["Check again", undefined],
  ] as const)(
    "M1 %s answered the status %s: kept, no second order or sheet",
    async (when, status) => {
      let odd = false;
      const answer = (path: string) => {
        if (!odd || !path.startsWith(`${CREATE}/`)) return undefined;
        return Response.json({ id: path.split("/").pop(), amountSantim: 5000, status });
      };
      let app: App;
      let a4b: HTMLElement;
      if (when === "a poll") {
        odd = true;
        ({ app, a4b } = await openShort({ answer }, { pollLimit: 2 }));
        fireEvent.click(button(a4b));
        await waitFor(() => expect(paysOf(app.bridge)).toHaveLength(1));
      } else {
        ({ app, a4b } = await openPending({ answer }));
        odd = true;
        const before = polled(app).length;
        fireEvent.click(button(a4b));
        await waitFor(() => expect(polled(app).length).toBeGreaterThan(before));
      }
      await settled(app);
      await idle(a4b);
      expect(label(a4b)).toBe(CHECK);
      expect(amountsSent(app)).toEqual([5000]);
      expect(paysOf(app.bridge)).toHaveLength(1);
    },
  );

  it.each(["PAID", "PENDING"] as const)(
    "M2 Check again answered %s and the balance fell to ETB 3: never beside ETB 4 more",
    async (status) => {
      let spent = false;
      const { a4b, check, app } = await openPending({
        answer: (path) => (spent && path === "/wallet" ? shortWallet(300) : undefined),
      });
      expect(plain(a4b)).toContain("ETB 4 more");
      if (status === "PAID") mock.db.topupPendingPolls = 0;
      spent = true;
      const before = polled(app).length;
      fireEvent.click(check);
      await waitFor(() => expect(polled(app).length).toBeGreaterThan(before));
      await waitFor(() => expect(plain(a4b)).toMatch(/Your balance\s*ETB 3/));
      expect(plain(a4b)).not.toContain("ETB 4 more");
    },
  );

  it("M2 the balance refreshed lower under an open A4b: never beside the older shortfall", async () => {
    const { app, a4b } = await openShort();
    mock.db.wallet.balanceSantim = 300;
    await act(() => app.client.invalidateQueries({ queryKey: ["wallet"] }));
    await waitFor(() => expect(plain(a4b)).toMatch(/Your balance\s*ETB 3/));
    expect(plain(a4b)).not.toContain("ETB 4 more");
  });

  it("M3 PAID while the first wallet read is still out: A4 from a read made after PAID", async () => {
    const storage = memoryStorage();
    await openPending({ storage });
    cleanup();

    const firstRead = deferred();
    let reads = 0;
    let stale = false;
    const { app, a4b } = await openShort({
      storage,
      delay: (path) => (path === "/wallet" && ++reads === 1 ? firstRead.wait : undefined),
      answer: (path) => {
        if (!stale || path !== "/wallet") return undefined;
        stale = false;
        return shortWallet(600); // what the server said before the credit
      },
    });
    mock.db.topupPendingPolls = 0;
    fireEvent.click(button(a4b));
    await waitFor(() => expect(polled(app)).toHaveLength(1));
    await pass(150);
    stale = true;
    firstRead.release();
    expect(await screen.findByRole("dialog", { name: A4 }, { timeout: 2000 })).toBeInTheDocument();
    expect(amountsSent(app)).toEqual([]);
  });

  it("M5 joining closes during the create and G5 replaces the sheet: no telebirr sheet", async () => {
    const { delay, hold } = holds();
    const { app, a4b } = await openShort({ delay });
    const release = hold(CREATE);
    fireEvent.click(button(a4b));
    await waitFor(() => expect(sent(app, CREATE)).toHaveLength(1));
    mock.db.drops[lgTv]!.status = "LIVE";
    await act(() => app.client.invalidateQueries({ queryKey: ["drop"] }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: A4B })).toBeNull());
    release();
    await settled(app);
    expect(paysOf(app.bridge)).toEqual([]);
  });

  it("M6 ETB 100 without an answer, Back, the limit, then ETB 50: each busy label is its order's, one sheet", async () => {
    mock.db.topupPendingPolls = 100_000;
    const gate = deferred();
    let creates = 0;
    const { app, a4b } = await openShort(
      { delay: (path) => (path === CREATE && ++creates === 1 ? gate.wait : undefined) },
      { pollLimit: 2, maxWaitMs: 1500 },
    );
    fireEvent.click(within(a4b).getByRole("button", { name: "ETB 100" }));
    fireEvent.click(await within(a4b).findByRole("button", { name: "Top up ETB 100 & join" }));
    await waitFor(() => expect(creates).toBe(1));
    app.leave();
    app.back();
    const again = await screen
      .findByRole("button", { name: "Join drop · ETB 10" })
      .then(() => toA4b());
    if (isBusy(again)) expect(label(again)).toBe("Top up ETB 100 & join");
    await pass(1500); // the limit, from the tap (Back and A4b's two latches took about 1.1 s of it)
    await idle(again, 1500);
    expect(label(again)).toBe(TOP_UP);
    await tap(again);
    await waitFor(() => expect(paysOf(app.bridge)).toHaveLength(1));
    gate.release();
    await settled(app);
    expect(paysOf(app.bridge).map((pay) => pay.amountSantim)).toEqual(["5000"]);
    expect(app.topups.get()).toMatchObject({ amountSantim: 5000 });
  });
});
