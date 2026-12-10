// F107: the result on desktop. From 1024 px ResultRoute shows the owner's boards: won (the dark card with the server's
// prize worth, the user's own spend and the players, the entry + bids line only when it adds up; What happens now with
// the phone's approved claim steps, Confirm delivery details, Share your win, every bid) and didn't win (the winner and
// their spend, the user's spend and bids, the balance line from the server's wallet, Find your next drop, every bid,
// Take it easy only with safer play on, Your next chance). Cancelled, no winner: the phone's content in the two columns.
// Narrower, or with a failed desktop chunk, the phone page. On the app's real wiring and the mock API (result.test's
// harness); every state on screen in e2e/desktop-result.spec.ts.
import { FIXTURE_IDS, createMockApi, type MockApi, dropCode } from "@drop/api/mocks";
import { FAKE_LIVE_URL, createFakeLive } from "@drop/live/testing";
import { act, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../../lib/page-messages";
import { resetDesktopFailure } from "../../../shell/desktop-pages";
import { DESKTOP_QUERY } from "../../../shell/use-desktop";
import { renderLiveRoom } from "../../../test/live-room";
import { ResultRoute } from "../result-screen";

/** While `on`, the desktop chunk throws as it renders: a chunk that failed (F94 D19). */
const boom = vi.hoisted(() => ({ on: false }));
vi.mock("./desktop-result", async (importOriginal) => {
  const real = await importOriginal<typeof import("./desktop-result")>();
  function DesktopResult(props: Parameters<typeof real.DesktopResult>[0]) {
    if (boom.on) throw new Error("the desktop chunk failed");
    return <real.DesktopResult {...props} />;
  }
  return { ...real, DesktopResult };
});

let search = new URLSearchParams();
vi.mock("next/navigation", () => ({
  usePathname: () => "/drop/result/",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
  useSearchParams: () => search,
}));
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

// The desktop chunk, loaded up front: its first import is real time, which the fake clock can't wait for.
beforeAll(async () => {
  await import("./desktop-result");
});

const { won: WON, lost: LOST, cancelled: CANCELLED, noWinner: NO_WINNER } = FIXTURE_IDS;
let wide = true;
const native = window.matchMedia;
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(Date.UTC(2026, 10, 23, 17, 36, 40));
  boom.on = false;
  wide = true;
  window.matchMedia = ((media: string) => ({
    get matches() {
      return media === DESKTOP_QUERY && wide;
    },
    media,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
});
afterEach(() => {
  window.matchMedia = native;
  resetDesktopFailure();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const run = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const text = (node: Element | null | undefined) => node?.textContent?.replaceAll(" ", " ") ?? null;
const page = () => document.querySelector<HTMLElement>("[data-desktop-result]");
const tile = (key: string) => text(page()?.querySelector(`[data-tile="${key}"] dd`));
const etb = (santim: number) => `ETB ${(santim / 100).toLocaleString("en")}`;

async function open(id: string, prepare: (mock: MockApi) => void = () => {}) {
  search = new URLSearchParams({ code: dropCode(id) });
  const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
  prepare(mock);
  const room = await renderLiveRoom(createFakeLive(), {
    mock,
    copy: PAGE_MESSAGES.result,
    route: (deps) => <ResultRoute api={deps.api} session={deps.session} />,
  });
  await run(500);
  return { ...room, mock };
}

describe("F107 — the result on desktop: you won", () => {
  it("the dark card: the server's prize worth, the user's own spend, the players and the entry + bids line", async () => {
    const { mock } = await open(WON);
    expect(page()).toHaveAttribute("data-desktop-result", "won");
    // The phone page isn't drawn beside it.
    expect(screen.queryByRole("link", { name: /Back/ })).toBeNull();
    const drop = mock.db.drops[WON]!;
    const mine = mock.db.results[WON]!.mine!;
    expect(
      screen.getByRole("heading", { level: 2, name: `${drop.product.name} is yours` }),
    ).toBeInTheDocument();
    expect(tile("worth")).toBe(etb(drop.product.referencePriceSantim!));
    expect(tile("spent")).toBe(etb(mine.spentSantim));
    expect(tile("players")).toBe(drop.registeredCount.toLocaleString("en"));
    // ETB 10 + 2 + 3 = the server's ETB 15: the line shows, the fees without their ETB.
    expect(mine.spentSantim).toBe(1500);
    expect(text(page()!.querySelector("[data-spent-note]"))).toBe("ETB 10 entry + 2 bids (2, 3)");
  });

  it("no entry + bids line when the ladder doesn't add up to the server's spend (never a made-up breakdown)", async () => {
    await open(WON, (mock) => {
      mock.db.results[WON]!.mine = { won: true, bidsUsed: 2, spentSantim: 1700 };
    });
    expect(tile("spent")).toBe("ETB 17");
    expect(page()!.querySelector("[data-spent-note]")).toBeNull();
  });

  it("launch mode hides a small player count", async () => {
    await open(WON, (mock) => {
      mock.db.drops[WON]!.registeredCount = 12;
      mock.db.config.display = { launchMode: true, minPlayersToShow: 50 };
    });
    expect(page()!.querySelector('[data-tile="players"]')).toBeNull();
  });

  it("What happens now: the phone's first claim step, the board's call and delivery lines (the owner's answer, 10 Dec); Confirm delivery details opens the claim; every bid on the Winner page", async () => {
    const { mock } = await open(WON);
    const code = mock.db.drops[WON]!.code!;
    const next = page()!.querySelector<HTMLElement>("[data-next]")!;
    expect(within(next).getByRole("heading", { name: "What happens now" })).toBeInTheDocument();
    expect([...next.querySelectorAll("ol li")].map((step) => text(step))).toEqual([
      "1Check your name and phone",
      "2We call you within 24 hoursTo agree on the address and time.",
      "3Free deliveryIn Addis Ababa. Outside Addis by courier, also free.",
    ]);
    expect(within(next).getByRole("link", { name: "Confirm delivery details" })).toHaveAttribute(
      "href",
      `/claim/?code=${code}`,
    );
    expect(page()!.querySelector("[data-log]")).toHaveAttribute("href", `/winner/?code=${code}`);
  });

  it("once delivered: no steps, See prize status to the claim's status", async () => {
    const { mock } = await open(WON, (mock) => {
      mock.db.results[WON]!.status = "FULFILLED";
    });
    const code = mock.db.drops[WON]!.code!;
    const next = page()!.querySelector<HTMLElement>("[data-next]")!;
    expect(next.querySelector("ol")).toBeNull();
    expect(within(next).getByRole("link", { name: "See prize status" })).toHaveAttribute(
      "href",
      `/claim/status/?code=${code}`,
    );
  });
});

describe("F107 — the result on desktop: you didn't win", () => {
  it("the winner and their spend, the user's own spend and bids, and the balance from the server's wallet", async () => {
    const { mock } = await open(LOST);
    expect(page()).toHaveAttribute("data-desktop-result", "lost");
    const drop = mock.db.drops[LOST]!;
    const result = mock.db.results[LOST]!;
    expect(
      screen.getByRole("heading", { level: 2, name: `Abel_77 won ${drop.product.name}` }),
    ).toBeInTheDocument();
    expect(text(page()!.querySelector("[data-winner-spent]"))).toBe(
      `Abel_77 made the last bid at 0:00 and spent ${etb(result.winnerSpentSantim!)} in total.`,
    );
    expect(tile("spent")).toBe(etb(result.mine!.spentSantim));
    expect(tile("bids")).toBe(String(result.mine!.bidsUsed));
    expect(text(page()!.querySelector("[data-balance]"))).toBe(
      `Nothing else is charged. Your balance is ${etb(mock.db.wallet.balanceSantim)}.`,
    );
    // No "You led for": the server doesn't send it.
    expect(page()!.textContent).not.toMatch(/led for/);
  });

  it("no winner's spend line without the server's figure", async () => {
    await open(LOST, (mock) => {
      mock.db.results[LOST]!.winnerSpentSantim = null;
    });
    expect(page()!.querySelector("[data-winner-spent]")).toBeNull();
  });

  it("the ways on: Find your next drop and every bid; phase 1: no Take it easy", async () => {
    const { mock } = await open(LOST);
    expect(page()!.querySelector("[data-find]")).toHaveAttribute("href", "/drops/");
    expect(page()!.querySelector("[data-log]")).toHaveAttribute(
      "href",
      `/winner/?code=${mock.db.drops[LOST]!.code!}`,
    );
    expect(page()!.querySelector("[data-easy]")).toBeNull();
  });

  it("with safer play on: Take it easy, to the limits", async () => {
    await open(LOST, (mock) => {
      mock.db.config.flags.saferPlay = true;
    });
    expect(page()!.querySelector("[data-easy]")).toHaveAttribute("href", "/me/limits/");
  });

  it("Your next chance: the next 4 scheduled drops other than this one, soonest first", async () => {
    // Four more scheduled prizes beside the fixtures' TV, starting 5 h, 1 h, 30 h and 3 h from now (the TV in ~5 h 15 min).
    const extra = [
      ["Prize A", 5, "DR-7K2Q1"],
      ["Prize B", 1, "DR-7K2Q2"],
      ["Prize C", 30, "DR-7K2Q3"],
      ["Prize D", 3, "DR-7K2Q4"],
    ] as const;
    await open(LOST, (mock) => {
      const base = mock.db.drops[FIXTURE_IDS.lgTv]!;
      extra.forEach(([name, hours, code], index) => {
        const id = `d0000000-0000-4000-8000-00000000f10${index}`;
        mock.db.drops[id] = {
          ...base,
          id,
          code,
          startAt: new Date(Date.now() + hours * 3_600_000).toISOString(),
          product: { ...base.product, name },
        };
      });
    });
    await run(500);
    const names = [...page()!.querySelectorAll("[data-next-chance] li")].map(
      (tile) => tile.querySelector("a")?.getAttribute("aria-label") ?? tile.textContent,
    );
    expect(names).toHaveLength(4);
    // Soonest first: B (1 h), D (3 h), A (5 h), then the TV (5 h 15 min); C (30 h) waits.
    expect(names.map((name) => name?.match(/Prize [A-D]|LG 55" TV/)?.[0])).toEqual([
      "Prize B",
      "Prize D",
      "Prize A",
      'LG 55" TV',
    ]);
  });
});

describe("F107 — the result on desktop: the other states and the switch", () => {
  it("cancelled: the phone's content in the left column, the support row beside it", async () => {
    await open(CANCELLED);
    expect(page()).toHaveAttribute("data-desktop-result", "cancelled");
    const state = page()!.querySelector<HTMLElement>("[data-desktop-state]")!;
    expect(within(state).getByText("This drop was cancelled")).toBeInTheDocument();
    expect(within(page()!).getAllByRole("link", { name: /Problem with this drop/ })).toHaveLength(
      1,
    );
  });

  it("no winner: the phone's content in the left column", async () => {
    await open(NO_WINNER);
    expect(page()).toHaveAttribute("data-desktop-result", "noWinner");
    expect(
      within(page()!).getByText(
        "No bids were placed, so there's no winner. Entry fees aren't refunded.",
      ),
    ).toBeInTheDocument();
  });

  it("the outcome is announced: the polite region is on the page before the outcome is written into it", async () => {
    // A live region inserted with its text already in it isn't read out: the text has to arrive in the region.
    const written: string[] = [];
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        const node = record.target instanceof Element ? record.target : record.target.parentElement;
        if (node?.matches("[data-outcome]")) written.push(node.textContent ?? "");
      }
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    await open(LOST);
    observer.disconnect();
    expect(page()!.querySelector('[aria-live="polite"][data-outcome]')).toHaveTextContent(
      "Abel_77 won",
    );
    expect(written.at(-1)).toMatch(/Abel_77 won/);
  });

  it("the didn't-win board reads no bids (it doesn't show them: no read at the shared end moment)", async () => {
    const { mock } = await open(LOST);
    expect(page()).toHaveAttribute("data-desktop-result", "lost");
    expect(mock.log.some((entry) => entry.op === "GET /drops/{dropId}/bids")).toBe(false);
  });

  it("narrower than 1024 px: the phone page, no desktop board", async () => {
    wide = false;
    await open(LOST);
    expect(page()).toBeNull();
    expect(document.querySelector("[data-your-result]")).not.toBeNull();
  });

  it("a desktop chunk that fails: the phone page, shown at every width", async () => {
    boom.on = true;
    vi.spyOn(console, "error").mockImplementation(() => {});
    await open(LOST);
    expect(page()).toBeNull();
    const phone = document.querySelector("[data-your-result]");
    expect(phone).not.toBeNull();
    expect(phone!.closest(".lg\\:hidden")).toBeNull();
  });
});
