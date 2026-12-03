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

// Real time: each step waits out the sheet's 500 ms tap latch, so a test takes 2–3 s.
vi.setConfig({ testTimeout: 15_000 });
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

/** "Check again" was tapped and the check has gone out. */
async function tapCheck(app: App, check: HTMLElement) {
  const before = polls(app);
  fireEvent.click(check);
  await waitFor(() => expect(polls(app)).toBe(before + 1));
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
    await settled(app);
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
      await settled(app);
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

  it.each(["Back", "a reload"])(
    "J9 403 on a new tap after an answer without a code and %s: still couldn't confirm",
    async (how) => {
      const storage = memoryStorage();
      let sends = 0;
      const answer = (path: string) => {
        if (path !== JOIN) return undefined;
        sends += 1;
        return sends === 1 ? new Response("", { status: 502 }) : problem(403, "FORBIDDEN");
      };
      let app = await openDetail({ answer, storage });
      await tapPay();
      expect(await screen.findByText(NOT_CONFIRMED)).toBeInTheDocument();
      const [key] = keysSent(app, JOIN);
      if (how === "Back") {
        app.leave();
        app.back();
      } else {
        cleanup();
        app = await openDetail({ answer, storage });
      }
      await tapPay();
      await waitFor(() => expect(sends).toBe(2));
      await settled(app);
      expect(await screen.findByText(NOT_CONFIRMED)).toBeInTheDocument();
      expect(screen.queryByText(REFUSED)).toBeNull();
      expect(keysSent(app, JOIN).at(-1)).toBe(key);
      expect(app.keys.get(lgTv)).toBe(key);
    },
  );

  it("J9 a join that was charged, Back, the account suspended: the new tap isn't shown refused", async () => {
    mock.use("join:LOST");
    let sends = 0;
    const app = await openDetail({
      answer: (path) => {
        // The account suspended: its own reads are refused (the drop's read is the shared one since B31, F64).
        if (path === "/me/drops" && sends > 0) return problem(403, "FORBIDDEN");
        if (path === JOIN && ++sends > 2) return problem(403, "FORBIDDEN");
        return undefined;
      },
    });
    await tapPay();
    await waitFor(() => expect(sends).toBe(2));
    await settled(app);
    expect(mock.db.wallet.balanceSantim).toBe(7500);
    app.leave();
    app.back();
    await tapPay();
    await waitFor(() => expect(sends).toBe(3));
    await settled(app);
    expect(await screen.findByText(NOT_CONFIRMED)).toBeInTheDocument();
    expect(screen.queryByText(REFUSED)).toBeNull();
  });

  it("J9 a reload while the join has no answer yet: a 403 on the new tap isn't shown refused", async () => {
    const storage = memoryStorage();
    const first = await openDetail({
      storage,
      delay: (path) => (path === JOIN ? new Promise<void>(() => {}) : undefined),
    });
    await tapPay();
    await waitFor(() => expect(sent(first, JOIN)).toHaveLength(1));
    const [key] = keysSent(first, JOIN);
    cleanup();

    const app = await openDetail({
      storage,
      answer: (path) => (path === JOIN ? problem(403, "FORBIDDEN") : undefined),
    });
    await tapPay();
    expect(await screen.findByText(NOT_CONFIRMED)).toBeInTheDocument();
    expect(screen.queryByText(REFUSED)).toBeNull();
    expect(keysSent(app, JOIN)).toEqual([key]);
  });

  it("J10 403 after a 429, which changed nothing, is a refusal", async () => {
    let sends = 0;
    const app = await openDetail({
      answer: (path) => {
        if (path !== JOIN) return undefined;
        sends += 1;
        return sends === 1 ? problem(429, "RATE_LIMITED") : problem(403, "FORBIDDEN");
      },
    });
    await tapPay();
    expect(await screen.findByText(REFUSED, {}, { timeout: 3000 })).toBeInTheDocument();
    expect(sent(app, JOIN)).toHaveLength(2);
  });

  it("J10 403 on the re-join after INSUFFICIENT_FUNDS, which charged nothing, is a refusal", async () => {
    let sends = 0;
    const { app, a4b } = await openShort({
      answer: (path) => (path === JOIN && ++sends === 2 ? problem(403, "FORBIDDEN") : undefined),
    });
    fireEvent.click(within(a4b).getByRole("button", { name: TOP_UP }));
    expect(await screen.findByText(REFUSED, {}, { timeout: 3000 })).toBeInTheDocument();
    expect(sent(app, JOIN)).toHaveLength(2);
  });

  it.each([
    ["Back", "409 JOIN_CLOSED"],
    ["a hand-over", "409 JOIN_CLOSED"],
    ["a hand-over", "201"],
  ] as const)(
    "J11 after %s a late %s to the older send doesn't clear the key of the newer one",
    async (how, late) => {
      const { boot, handOver } = world();
      let release!: () => void;
      const held = new Promise<void>((resolve) => (release = resolve));
      let sends = 0;
      let answers = 0;
      const app = await openDetail({
        delay: (path) => (path === JOIN && ++sends === 1 ? held : undefined),
        answer: (path) => {
          if (path !== JOIN) return boot.answer(path);
          answers += 1;
          if (answers === 1) return new Response("", { status: 502 }); // the newer send
          return late === "201" ? undefined : problem(409, "JOIN_CLOSED"); // the older one, late
        },
      });
      await tapPay();
      await waitFor(() => expect(sends).toBe(1));
      if (how === "Back") {
        app.leave();
        app.back();
      } else await handOver(app);
      await tapPay();
      expect(await screen.findByText(NOT_CONFIRMED)).toBeInTheDocument();
      const [key] = keysSent(app, JOIN);
      expect(app.keys.get(lgTv)).toBe(key);
      release();
      await waitFor(() => expect(answers).toBe(2));
      await settled(app);
      expect(app.keys.get(lgTv)).toBe(key);
    },
  );

  it("J12 a refusal after a send that may have charged keeps the key", async () => {
    let sends = 0;
    const app = await openDetail({
      answer: (path) => {
        if (path !== JOIN) return undefined;
        sends += 1;
        return sends === 1 ? new Response("", { status: 502 }) : problem(409, "JOIN_CLOSED");
      },
    });
    await tapPay();
    expect(await screen.findByText(NOT_CONFIRMED)).toBeInTheDocument();
    const [key] = keysSent(app, JOIN);
    await pastLatch();
    fireEvent.click(screen.getByRole("button", { name: "Try again · ETB 10" }));
    await waitFor(() => expect(sends).toBe(2));
    await settled(app);
    expect(app.keys.get(lgTv)).toBe(key);
  });

  it("J13 the next identity's refusal doesn't clear a key the previous one may have been charged with", async () => {
    const { boot, handOver } = world();
    let sends = 0;
    const app = await openDetail({
      answer: (path) => {
        if (path !== JOIN) return boot.answer(path);
        sends += 1;
        return sends === 1
          ? new Response("", { status: 502 })
          : problem(409, "LIMIT_REACHED_DAILY");
      },
    });
    await tapPay();
    expect(await screen.findByText(NOT_CONFIRMED)).toBeInTheDocument();
    const [key] = keysSent(app, JOIN);
    await handOver(app);
    await tapPay();
    await waitFor(() => expect(sends).toBe(2));
    await settled(app);
    expect(app.keys.get(lgTv)).toBe(key);
  });

  it("J14 storage that refuses: the re-join after the top-up still sends the first key", async () => {
    const storage = memoryStorage();
    const setItem = storage.setItem.bind(storage);
    storage.setItem = (name, value) => {
      if (name.startsWith("drop.join.")) throw new DOMException("full", "QuotaExceededError");
      setItem(name, value);
    };
    const { app, a4b } = await openShort({ storage });
    fireEvent.click(within(a4b).getByRole("button", { name: TOP_UP }));
    await waitFor(() => expect(mock.db.wallet.balanceSantim).toBe(4600));
    const [first, second] = keysSent(app, JOIN);
    expect(second).toBe(first);
  });

  it.each([
    ["403 FORBIDDEN", 403, "FORBIDDEN"],
    ["409 JOIN_CLOSED", 409, "JOIN_CLOSED"],
  ] as const)(
    "J15 storage refuses only the mark: %s on Try again still treats the first send as maybe charged",
    async (_, status, code) => {
      const storage = memoryStorage();
      const setItem = storage.setItem.bind(storage);
      storage.setItem = (name, value) => {
        if (name.startsWith("drop.join.sent."))
          throw new DOMException("full", "QuotaExceededError");
        setItem(name, value);
      };
      let sends = 0;
      const app = await openDetail({
        storage,
        answer: (path) => {
          if (path !== JOIN) return undefined;
          sends += 1;
          return sends === 1 ? new Response("", { status: 502 }) : problem(status, code);
        },
      });
      await tapPay();
      expect(await screen.findByText(NOT_CONFIRMED)).toBeInTheDocument();
      const [key] = keysSent(app, JOIN);
      await pastLatch();
      fireEvent.click(screen.getByRole("button", { name: "Try again · ETB 10" }));
      await waitFor(() => expect(sends).toBe(2));
      await settled(app);
      expect(app.keys.get(lgTv)).toBe(key);
      expect(screen.queryByText(REFUSED)).toBeNull();
    },
  );

  it.each(["409 JOIN_CLOSED", "201"] as const)(
    "J16 storage refuses the mark: a late %s of the previous identity doesn't clear the next one's key",
    async (late) => {
      const storage = memoryStorage();
      const setItem = storage.setItem.bind(storage);
      storage.setItem = (name, value) => {
        if (name.startsWith("drop.join.sent."))
          throw new DOMException("full", "QuotaExceededError");
        setItem(name, value);
      };
      const { boot, handOver } = world();
      let release!: () => void;
      const held = new Promise<void>((resolve) => (release = resolve));
      let sends = 0;
      let answers = 0;
      const app = await openDetail({
        storage,
        delay: (path) => (path === JOIN && ++sends === 1 ? held : undefined),
        answer: (path) => {
          if (path !== JOIN) return boot.answer(path);
          answers += 1;
          if (answers === 1) return new Response("", { status: 502 }); // the next identity's send
          return late === "201" ? undefined : problem(409, "JOIN_CLOSED"); // the previous one's, late
        },
      });
      await tapPay();
      await waitFor(() => expect(sends).toBe(1));
      await handOver(app);
      await tapPay();
      expect(await screen.findByText(NOT_CONFIRMED)).toBeInTheDocument();
      const [key] = keysSent(app, JOIN);
      release();
      await waitFor(() => expect(answers).toBe(2));
      await settled(app);
      expect(app.keys.get(lgTv)).toBe(key);
    },
  );

  it.each(["the older", "the newer"] as const)(
    "J17 two sends open, both refused, %s answered first: the key is done, and a later 403 is a refusal",
    async (first) => {
      const releases: (() => void)[] = [];
      let suspended = false;
      const app = await openDetail({
        delay: (path) =>
          path === JOIN && !suspended
            ? new Promise<void>((resolve) => releases.push(resolve))
            : undefined,
        answer: (path) => {
          if (path !== JOIN) return undefined;
          return suspended ? problem(403, "FORBIDDEN") : problem(409, "LIMIT_REACHED_DAILY");
        },
      });
      await tapPay();
      await waitFor(() => expect(releases).toHaveLength(1));
      app.leave();
      app.back();
      await tapPay();
      await waitFor(() => expect(releases).toHaveLength(2));
      const order = first === "the older" ? [0, 1] : [1, 0];
      for (const [done, index] of order.entries()) {
        releases[index]!();
        await waitFor(() => expect(app.client.isMutating()).toBe(1 - done));
      }
      expect(app.keys.get(lgTv)).toBeNull();

      suspended = true;
      app.leave();
      app.back();
      await tapPay();
      expect(await screen.findByText(REFUSED)).toBeInTheDocument();
    },
  );

  it("J18 the older send's 201, after the newer got no answer, ends the join's key", async () => {
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    let sends = 0;
    let answers = 0;
    const app = await openDetail({
      delay: (path) => (path === JOIN && ++sends === 1 ? held : undefined),
      answer: (path) =>
        path === JOIN && ++answers === 1 ? new Response("", { status: 502 }) : undefined,
    });
    await tapPay();
    await waitFor(() => expect(sends).toBe(1));
    app.leave();
    app.back();
    await tapPay();
    expect(await screen.findByText(NOT_CONFIRMED)).toBeInTheDocument();
    release();
    await waitFor(() => expect(mock.db.wallet.balanceSantim).toBe(7500));
    await settled(app);
    expect(app.keys.get(lgTv)).toBeNull();
  });

  it("J19 a busy 503 changed nothing: the resend after its Retry-After (F27a) answered 403 is a refusal", async () => {
    let sends = 0;
    const app = await openDetail({
      answer: (path) => {
        if (path !== JOIN) return undefined;
        sends += 1;
        if (sends > 1) return problem(403, "FORBIDDEN");
        return Response.json(
          { type: "about:blank", title: "busy", status: 503, code: "INTERNAL" },
          {
            status: 503,
            headers: { "Content-Type": "application/problem+json", "Retry-After": "1" },
          },
        );
      },
    });
    await tapPay();
    // F27a: a short busy answer is sent again by itself, with the same key, once its Retry-After has passed.
    await waitFor(() => expect(sends).toBe(2), { timeout: 3000 });
    await settled(app);
    expect(await screen.findByText(REFUSED)).toBeInTheDocument();
  });

  it("J20 a 422 while a send is open keeps the key: that send may have charged", async () => {
    let sends = 0;
    const app = await openDetail({
      answer: (path) => {
        if (path !== JOIN) return undefined;
        sends += 1;
        return sends === 1 ? new Response("", { status: 502 }) : problem(422, "VALIDATION");
      },
    });
    await tapPay();
    expect(await screen.findByText(NOT_CONFIRMED)).toBeInTheDocument();
    const [key] = keysSent(app, JOIN);
    await pastLatch();
    fireEvent.click(screen.getByRole("button", { name: "Try again · ETB 10" }));
    await waitFor(() => expect(sends).toBe(2));
    await settled(app);
    expect(app.keys.get(lgTv)).toBe(key);
  });

  it("J21 storage that filled up after the mark: a confirmed join still ends the key", async () => {
    const storage = memoryStorage();
    const setItem = storage.setItem.bind(storage);
    let full = false;
    storage.setItem = (name, value) => {
      if (full) throw new DOMException("full", "QuotaExceededError");
      setItem(name, value);
    };
    let sends = 0;
    const app = await openDetail({
      storage,
      answer: (path) =>
        path === JOIN && ++sends === 1 ? new Response("", { status: 502 }) : undefined,
    });
    await tapPay();
    expect(await screen.findByText(NOT_CONFIRMED)).toBeInTheDocument();
    full = true;
    app.leave();
    app.back();
    await tapPay();
    await waitFor(() => expect(mock.db.wallet.balanceSantim).toBe(7500));
    await settled(app);
    expect(app.keys.get(lgTv)).toBeNull();
  });

  it("J22 a 201 after a hand-over, with nobody's send since: the key is done", async () => {
    const { boot, hold, handOver } = world();
    const app = await openDetail(boot);
    const release = hold(JOIN);
    await tapPay();
    await waitFor(() => expect(sent(app, JOIN)).toHaveLength(1));
    await handOver(app);
    release();
    await waitFor(() => expect(mock.db.wallet.balanceSantim).toBe(7500));
    await settled(app);
    expect(app.keys.get(lgTv)).toBeNull();
  });
});

describe("a top-up speaks only for who tapped it (F04c AC 1)", () => {
  it("T1 a hand-over while polling ends the polling: none goes out for the next identity", async () => {
    mock.db.topupPendingPolls = 100_000;
    const { boot, handOver } = world();
    const { app, a4b } = await openShort(boot, { pollLimit: 100_000 });
    fireEvent.click(within(a4b).getByRole("button", { name: TOP_UP }));
    await waitFor(() => expect(polls(app)).toBeGreaterThan(0));
    await handOver(app);
    await settled(app); // it would poll for a minute
    for (const request of app.sent.filter((r) => r.path.startsWith(`${CREATE}/`))) {
      expect(request.authorization).toBe(FIRST);
    }
    expect(creates()).toBe(1);
    expect(sheets(app)).toBe(1);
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

  it("T10 a hand-over while telebirr's sheet is open: never polled for the next identity", async () => {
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
    ["401 UNAUTHENTICATED", () => problem(401, "UNAUTHENTICATED")],
    ["403 FORBIDDEN", () => problem(403, "FORBIDDEN")],
    ["503 INTERNAL", () => problem(503, "INTERNAL")],
    ["a bare 502", () => new Response("", { status: 502 })],
  ] as const)("T13 Check again answered %s keeps the order", async (_, response) => {
    let armed = false;
    const { app, check } = await openPending({
      answer: (path) => {
        if (!armed) return undefined;
        if (path.startsWith(`${CREATE}/`)) return response();
        if (path === "/auth/refresh") return problem(429, "RATE_LIMITED");
        return undefined;
      },
    });
    const kept = app.topups.get();
    expect(kept).not.toBeNull();
    const before = polls(app);
    armed = true;
    fireEvent.click(check);
    await waitFor(() => expect(polls(app)).toBeGreaterThan(before));
    await waitFor(() => expect(check).not.toHaveAttribute("aria-busy", "true"));
    expect(app.topups.get()).toEqual(kept);
    expect(creates()).toBe(1);
    expect(sheets(app)).toBe(1);
  });

  it("T14 Check again without an answer keeps the order", async () => {
    const { app, check } = await openPending(world().boot);
    const kept = app.topups.get();
    expect(kept).not.toBeNull();
    mock.use("topupStatus:NETWORK");
    await tapCheck(app, check);
    await waitFor(() => expect(check).not.toHaveAttribute("aria-busy", "true"));
    expect(app.topups.get()).toEqual(kept);
    expect(creates()).toBe(1);
  });

  it.each(["FAILED", "EXPIRED"] as const)(
    "T15 Check again that answers %s releases the order, and G4's Try again can pay",
    async (outcome) => {
      mock.db.topupOutcome = outcome;
      const { app, check } = await openPending(world().boot);
      expect(app.topups.get()).not.toBeNull();
      fireEvent.click(check);
      await waitFor(() => expect(app.topups.get()).toBeNull());
      expect(creates()).toBe(1);
      const again = await screen.findByRole("button", { name: "Try again · ETB 50" });
      await pastLatch();
      fireEvent.click(again);
      await waitFor(() => expect(creates()).toBe(2));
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
    await tapCheck(app, check);
    app.leave();
    release();
    await waitFor(() => expect(app.topups.get()).toBeNull());
    expect(creates()).toBe(1);
  });

  it.each(["404", "FAILED"] as const)(
    "T18 a check that answers %s after Back leaves no button without an amount that can pay",
    async (late) => {
      if (late === "FAILED") mock.db.topupOutcome = "FAILED";
      let armed = false;
      const { boot, hold } = world();
      const { app, check } = await openPending({
        ...boot,
        answer: (path) =>
          armed && late === "404" && path.startsWith(`${CREATE}/`)
            ? problem(404, "NOT_FOUND")
            : undefined,
      });
      armed = true;
      const release = hold(`${CREATE}/`);
      await tapCheck(app, check);
      app.leave();
      app.back();
      const again = await tapToLowBalance(); // "Check again": the order is still kept
      release();
      await waitFor(() => expect(app.topups.get()).toBeNull());
      // F04d D2: the label follows the order, so there is no stale "Check again" to tap.
      expect(await within(again).findByRole("button", { name: TOP_UP })).toBeInTheDocument();
      expect(within(again).queryByRole("button", { name: "Check again" })).toBeNull();
      await settled(app);
      expect(creates()).toBe(1);
      expect(sheets(app)).toBe(1);
      expect(sent(app, JOIN)).toHaveLength(2); // the two taps
    },
  );

  it.each(["Back", "a hand-over"])(
    "T19 a check that answers PAID after %s turns the next screen's button into the priced one",
    async (how) => {
      const { boot, hold, handOver } = world();
      const { app, check } = await openPending(boot);
      const release = hold(`${CREATE}/`);
      await tapCheck(app, check);
      if (how === "Back") {
        app.leave();
        app.back();
      } else await handOver(app);
      await tapToLowBalance(); // "Check again": the order is still kept
      release();
      await waitFor(() => expect(app.topups.get()).toBeNull()); // PAID
      expect(await screen.findByRole("button", { name: PAY })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Check again" })).toBeNull();
      await settled(app);
      expect(creates()).toBe(1);
      expect(sent(app, JOIN)).toHaveLength(2); // the two taps
    },
  );

  it("T17 under StrictMode's double mount the top-up still runs and joins", async () => {
    const { app, a4b } = await openShort({}, { strict: true });
    fireEvent.click(within(a4b).getByRole("button", { name: TOP_UP }));
    await waitFor(() => expect(mock.db.wallet.balanceSantim).toBe(4600));
    expect(creates()).toBe(1);
    expect(sheets(app)).toBe(1);
  });
});

describe("a screen that is gone starts nothing new (F04c AC 3)", () => {
  it("T6 Check again that answers PAID after a hand-over doesn't join", async () => {
    const { boot, hold, handOver } = world();
    const { app, check } = await openPending(boot);
    const release = hold(`${CREATE}/`);
    await tapCheck(app, check);
    await handOver(app);
    release();
    await waitFor(() => expect(app.topups.get()).toBeNull()); // the answer arrived
    await settled(app);
    expect(bearers(app, JOIN)).toEqual([FIRST]);
    expect(mock.db.wallet.balanceSantim).toBe(5600);
    expect(app.topups.get()).toBeNull(); // PAID: it no longer holds the button
  });

  it("T7 Check again that answers PAID after Back doesn't join by itself", async () => {
    const { boot, hold } = world();
    const { app, check } = await openPending(boot);
    const release = hold(`${CREATE}/`);
    await tapCheck(app, check);
    app.leave();
    release();
    await waitFor(() => expect(app.topups.get()).toBeNull()); // the answer arrived
    await settled(app);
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
      const reads = sent(app, "/wallet").length;
      fireEvent.click(within(a4b).getByRole("button", { name: TOP_UP }));
      await waitFor(() => expect(sent(app, "/wallet").length).toBeGreaterThan(reads));
      if (how === "Back") app.leave();
      else await handOver(app);
      release();
      await waitFor(() => expect(app.client.isFetching()).toBe(0)); // the read ended
      await settled(app);
      expect(sent(app, CREATE)).toEqual([]);
      expect(sheets(app)).toBe(0);
    },
  );

  it("T9 Check again that answers PAID before a hand-over is rendered doesn't start the join", async () => {
    const { boot, hold } = world();
    const { app, check } = await openPending(boot);
    const release = hold(`${CREATE}/`);
    await tapCheck(app, check);
    const started = app.client.getMutationCache().getAll().length;
    // The identity has moved and React hasn't committed that yet: the screen is still mounted.
    const now = app.session.getSnapshot();
    const moved = { ...now, identity: now.identity + 1 };
    const snapshot = vi.spyOn(app.session, "getSnapshot").mockReturnValue(moved);
    try {
      release();
      await waitFor(() => expect(app.topups.get()).toBeNull()); // the answer arrived
      expect(app.client.getMutationCache().getAll()).toHaveLength(started); // not even one that would be refused
      expect(bearers(app, JOIN)).toEqual([FIRST]);
    } finally {
      snapshot.mockRestore();
    }
  });
});
