// F06c: C9a's top-up from the live room, on the app's real wiring (the session, the QueryClient, the live store, F05a's
// in-memory fake live server, the shared mock API and the mock telebirr bridge). The chips and the button open F07b's
// top-up sheet; only the server's PAID moves anything, and the room's balance comes from the socket's `you` after the
// re-`sub` (a top-up has no live event). Nothing is offered in the final phase (design-spec §8.6).
import { FIXTURE_IDS, createMockApi, type MockApi } from "@drop/api/mocks";
import {
  FAKE_LIVE_URL,
  createFakeLive,
  liveStory,
  type FakeLive,
  type LiveStory,
} from "@drop/live/testing";
import type { You } from "@drop/live";
import { createMockTelebirr, type MockTelebirr } from "@drop/telebirr/mock";
import { TAP_LATCH_MS } from "@drop/ui";
import { act, fireEvent, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { memoryStorage } from "../../test/app";
import { renderLiveRoom } from "../../test/live-room";
import { createPendingTopups } from "../topup/pending-topup";
import { LiveRoute } from "./live-room-screen";

const navigation = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/drop/live/",
  useRouter: () => ({ push: navigation.push, replace: navigation.replace, prefetch: vi.fn() }),
  useSearchParams: () => new URLSearchParams(`id=${FIXTURE_IDS.galaxy}`),
}));
vi.mock("../../lib/reload", () => ({ reloadPage: vi.fn() }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => {
    const attributes: Record<string, unknown> = { ...rest };
    delete attributes.prefetch;
    return (
      <a href={href} {...attributes}>
        {children}
      </a>
    );
  },
}));

const DROP = FIXTURE_IDS.galaxy;
/** 2,200 s in: phase 3 "Hot", 0:52 on the clock. Bid 3411 by Meron_19 leads; the user has bid 4 times. */
const AT = 2200;
/** Phase 4, "Final", starts 2,700 s in (`SAMPLE_PHASES`). */
const FINAL_FROM = 2700;
const B2 = "Top up with telebirr";
const B4 = "Top-up done";
const QUICK = "Quick top-up with telebirr";
const PAUSED = "Top-ups are paused in the final phase";

let fake: FakeLive;
let story: LiveStory;
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(Date.UTC(2026, 10, 25, 17, 36, 40));
  navigation.replace.mockReset();
  Object.defineProperty(navigator, "vibrate", { value: vi.fn(), configurable: true });
});
afterEach(() => {
  vi.useRealTimers();
});

const run = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const text = (node: Element | null | undefined) =>
  node?.textContent?.replaceAll("\u00a0", " ") ?? null;
/** The bar's one button, in every state. */
const bar = () => document.querySelector<HTMLElement>("button[data-state]")!;
const statusLine = () => document.querySelector("[data-status] > p");
const quickChips = () => screen.queryByRole("group", { name: QUICK });
const pressed = (group: HTMLElement) =>
  within(group)
    .getAllByRole("button", { pressed: true })
    .map((chip) => text(chip));

/**
 * The room in C9a: ETB 4 in the balance (the socket's `you` and the mock's wallet agree), bid 5 at ETB 10. Each `sub`
 * gets the next of `balances` (the last repeats): the first is the room's, the next the re-sub's after PAID.
 */
async function openRoom({
  atS = AT,
  balances = [400, 5400],
  waitingTopupSantim = 0,
  delay,
}: {
  atS?: number;
  balances?: number[];
  waitingTopupSantim?: number;
  delay?: (path: string) => Promise<void> | undefined;
} = {}) {
  fake = createFakeLive();
  story = liveStory({ dropId: DROP, startedAtMs: fake.serverNow() - atS * 1000 });
  const you = (balanceSantim: number): You => story.you(3411, atS, { balanceSantim });
  fake.play({
    name: "c9a",
    dropId: DROP,
    subReplies: balances.map((balance) => ({
      messages: [story.snapshot(3411, atS), you(balance)],
    })),
    steps: [],
  });
  const mock: MockApi = createMockApi({ liveUrl: FAKE_LIVE_URL });
  mock.db.wallet.balanceSantim = 400;
  mock.db.wallet.waitingTopupSantim = waitingTopupSantim;
  const storage = memoryStorage();
  const bridge: MockTelebirr = createMockTelebirr();
  const room = await renderLiveRoom(fake, {
    mock,
    storage,
    delay,
    route: (deps) => (
      <LiveRoute
        {...deps}
        topup={{
          topups: createPendingTopups(() => storage),
          loadBridge: async () => bridge,
          pollMs: 5,
          pollLimit: 60,
        }}
      />
    ),
  });
  await run(3_000); // ticket, socket, sub, the reply, the first pong, the refetch after the snapshot
  return { ...room, bridge };
}

/** Requests to the order's status wait for `release()`. */
function holdPolls() {
  let open = () => {};
  const held = new Promise<void>((resolve) => (open = resolve));
  return {
    delay: (path: string) => (path.startsWith("/wallet/topups/") ? held : undefined),
    release: () => act(() => open()),
  };
}

describe("C9a's top-up from the room (F06c AC 1)", () => {
  it("the button opens B2 with ETB 50; the server's PAID asks the socket again; the room shows its balance and Bid back is ready", async () => {
    const polls = holdPolls();
    const { bridge, sent } = await openRoom({ delay: polls.delay });
    expect(text(statusLine())).toBe("Balance ETB 4 · next bid ETB 10");
    expect(pressed(quickChips()!)).toEqual(["ETB 50"]);
    expect(within(quickChips()!).getAllByRole("button").map(text)).toEqual([
      "ETB 50",
      "ETB 100",
      "ETB 200",
    ]);
    expect(text(bar())).toBe("Top up ETB 50 to bid");
    expect(screen.getByText("Tops up with telebirr, then brings you back here")).toBeVisible();

    fireEvent.click(bar());
    await run(50);
    const sheet = screen.getByRole("dialog", { name: B2 });
    expect(pressed(within(sheet).getByRole("group", { name: "Choose an amount" }))).toEqual([
      "ETB 50",
    ]);
    expect(fake.subs(DROP)).toBe(1);

    await run(TAP_LATCH_MS);
    fireEvent.click(within(sheet).getByRole("button", { name: "Pay ETB 50 with telebirr" }));
    await run(200);
    expect(bridge.calls.pay).toHaveLength(1);
    // telebirr has taken it; the server hasn't said PAID: nothing in the room moves (rule 2).
    expect(text(bar())).toBe("Top up ETB 50 to bid");
    expect(text(statusLine())).toBe("Balance ETB 4 · next bid ETB 10");
    expect(fake.subs(DROP)).toBe(1);
    expect(screen.queryByRole("dialog", { name: B4 })).toBeNull();

    polls.release();
    await run(500);
    const done = screen.getByRole("dialog", { name: B4 });
    expect(text(within(done).getByText(/added/))).toBe("ETB 50 added. Balance ETB 54");
    // One create, one key (F07b's flow, made at the Pay tap).
    const creates = sent.filter((request) => request.path === "/wallet/topups");
    expect(creates).toHaveLength(1);
    expect(creates[0]!.idempotencyKey).toMatch(/^[0-9a-f-]{36}$/);
    // The re-sub, and its `you`: the server's balance with the top-up in it.
    expect(fake.subs(DROP)).toBe(2);
    expect(text(bar())).toBe("Bid back · ETB 10");
    expect(text(statusLine())).toBe("You've been outbid by Meron_19");
    expect(quickChips()).toBeNull();

    await run(TAP_LATCH_MS);
    fireEvent.click(within(done).getByRole("button", { name: "Done" }));
    await run(50);
    expect(screen.queryByRole("dialog")).toBeNull();
    // Focus back on the bar's one button, whatever its state became.
    expect(document.activeElement).toBe(bar());
    expect(navigation.replace).not.toHaveBeenCalled();
  });

  it("a chip opens B2 with that amount", async () => {
    await openRoom();
    fireEvent.click(within(quickChips()!).getByRole("button", { name: "ETB 100" }));
    await run(50);
    const sheet = screen.getByRole("dialog", { name: B2 });
    expect(pressed(within(sheet).getByRole("group", { name: "Choose an amount" }))).toEqual([
      "ETB 100",
    ]);
    expect(within(sheet).getByRole("button", { name: "Pay ETB 100 with telebirr" })).toBeVisible();
  });

  it("the chips within the wallet's room: room ETB 150 → ETB 50 and 100; under the shortfall none, locked", async () => {
    // The cap ETB 1,000, ETB 4 in the balance: ETB 846 waiting for room leaves ETB 150.
    const { mock } = await openRoom({ waitingTopupSantim: 84600, balances: [400] });
    expect(within(quickChips()!).getAllByRole("button").map(text)).toEqual(["ETB 50", "ETB 100"]);
    // ETB 5 of room: less than the ETB 6 shortfall.
    mock.db.wallet.waitingTopupSantim = 99100;
    act(() => fake.push(story.bid(3413, AT + 1))); // a gap: a resubscribe, and the refetch after its snapshot
    await run(3_000);
    expect(quickChips()).toBeNull();
    expect(text(bar())).toBe("Top up to bid");
    expect(bar()).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByText("Your balance can't take a top-up right now.")).toBeVisible();
    fireEvent.click(bar());
    await run(50);
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("no top-ups in the final phase (F06c AC 2, design-spec §8.6)", () => {
  it("phase 4: no chips, the button locked, the paused line; a tap opens nothing", async () => {
    await openRoom({ atS: FINAL_FROM + 6 });
    expect(text(statusLine())).toBe("Balance ETB 4 · next bid ETB 10");
    expect(quickChips()).toBeNull();
    expect(text(bar())).toBe("Top up to bid");
    expect(bar()).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByText(PAUSED)).toBeVisible();
    fireEvent.click(bar());
    await run(50);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("A4: the final phase removing the chips with focus on one: focus goes to the bar's button, not the page", async () => {
    await openRoom({ atS: FINAL_FROM - 9 });
    within(quickChips()!).getByRole("button", { name: "ETB 100" }).focus();
    await run(7_000);
    expect(quickChips()).toBeNull();
    expect(document.activeElement).toBe(bar());
  });

  it("the final phase starting while B2 is open: the sheet offers nothing and says why", async () => {
    // 6 s before the final phase, on the server's clock.
    const { bridge } = await openRoom({ atS: FINAL_FROM - 9 });
    fireEvent.click(bar());
    await run(50);
    const sheet = screen.getByRole("dialog", { name: B2 });
    expect(within(sheet).getByRole("button", { name: "Pay ETB 50 with telebirr" })).toBeVisible();
    await run(7_000);
    expect(quickChips()).toBeNull();
    expect(text(within(sheet).getByRole("status"))).toBe(PAUSED);
    expect(within(sheet).queryByRole("group")).toBeNull();
    expect(within(sheet).getAllByRole("button").map(text)).toEqual(["Not now"]);
    expect(bridge.calls.pay).toEqual([]);
  });
});
