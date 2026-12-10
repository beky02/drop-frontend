// F104: My drops on desktop. From 1024 px MyDropsScreen shows the owner's board in its own chunk (the h1 and line, the
// sections as wide rows with their actions on the right, the side column); narrower, the phone page; a failed chunk
// brings the phone page back. The same reads and card rules as the phone (my-drops.test.tsx covers them); here what
// only the desktop page has: its layout, the Telegram card (only for a Telegram link from /config) and the Daily limit
// card (only with safer play on: phase 1 hides limits, rule 12). Every state on screen in e2e/desktop-my-drops.spec.ts.
import { type ApiClient, queryKeys } from "@drop/api";
import { createMockApi, FIXTURE_IDS } from "@drop/api/mocks";
import { FAKE_LIVE_URL, createFakeLive, type FakeLive } from "@drop/live/testing";
import { act, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../../lib/page-messages";
import { resetDesktopFailure } from "../../../shell/desktop-pages";
import { DESKTOP_QUERY } from "../../../shell/use-desktop";
import { renderLiveRoom } from "../../../test/live-room";
import { MyDropsRoute } from "../my-drops-screen";
// The desktop chunk, loaded up front so a wide test finds it ready.
import "./desktop-my-drops";

/** While `on`, the desktop chunk throws as it renders: a chunk that failed (F94 plan D19). */
const boom = vi.hoisted(() => ({ on: false }));
vi.mock("./desktop-my-drops", async (importOriginal) => {
  const real = await importOriginal<typeof import("./desktop-my-drops")>();
  function DesktopMyDrops(props: Parameters<typeof real.DesktopMyDrops>[0]) {
    if (boom.on) throw new Error("the desktop chunk failed");
    return <real.DesktopMyDrops {...props} />;
  }
  return { ...real, DesktopMyDrops };
});

let search = new URLSearchParams();
vi.mock("next/navigation", () => ({
  usePathname: () => "/me/drops/",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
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

type Mock = ReturnType<typeof createMockApi>;
const { galaxy } = FIXTURE_IDS;
let fake: FakeLive;
let wide = true;
const run = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const native = window.matchMedia;

beforeEach(() => {
  window.sessionStorage.clear();
  vi.useFakeTimers();
  vi.setSystemTime(Date.UTC(2026, 10, 28, 9, 0, 0));
  fake = createFakeLive();
  wide = true;
  boom.on = false;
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
});

async function open(prepare: (mock: Mock) => void = () => {}, query = "") {
  search = new URLSearchParams(query);
  const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
  prepare(mock);
  const room = await renderLiveRoom(fake, {
    mock,
    mocked: true,
    copy: PAGE_MESSAGES.myDrops,
    route: (deps) => <MyDropsRoute api={deps.api as ApiClient} session={deps.session} />,
  });
  await run(300);
  return { ...room, mock };
}

const page = () => document.querySelector<HTMLElement>("[data-desktop-my-drops]");
const text = (node: Element | null | undefined) => node?.textContent?.replace(/ /g, " ") ?? null;

describe("My drops on desktop (F104)", () => {
  it("from 1024 px: the board's page — the h1 and line, the sections as wide rows, each action on the right; no phone page", async () => {
    await open();
    const desk = page()!;
    expect(desk).not.toBeNull();
    expect(document.querySelector("[data-my-drops-phone]")).toBeNull();
    expect(within(desk).getByRole("heading", { level: 1 })).toHaveTextContent("My drops");
    expect(within(desk).getByText("Everything you joined, live first.")).toBeInTheDocument();
    // The sample's sections (no upcoming row); phase 1 has no Daily limit card (safer play off).
    expect(
      within(desk)
        .getAllByRole("heading", { level: 2 })
        .map((h) => h.textContent),
    ).toEqual(["Live now", "Finished"]);
    const live = desk.querySelector<HTMLElement>("[data-live-card]")!;
    expect(within(live).getByText("Outbid by Meron_19")).toBeInTheDocument();
    expect(within(live).getByText("4 of 10 bids used")).toBeInTheDocument();
    expect(within(live).getByRole("link", { name: "Bid back · ETB 10" })).toHaveAttribute(
      "href",
      expect.stringMatching(/^\/drop\/live\/\?code=DR-/),
    );
    const won = [...desk.querySelectorAll<HTMLElement>("[data-finished-card]")].find((card) =>
      card.textContent?.includes("You won!"),
    )!;
    expect(within(won).getByRole("link", { name: "Claim your prize" })).toHaveAttribute(
      "href",
      expect.stringMatching(/^\/claim\/\?code=DR-/),
    );
  });

  it("the side column: the Telegram card from /config's support chat, in a new tab; no Daily limit in phase 1", async () => {
    const { mock } = await open();
    const card = document.querySelector<HTMLAnchorElement>("[data-telegram]")!;
    expect(card).toHaveAttribute("href", mock.db.config.support.chatUrl);
    expect(card).toHaveAttribute("target", "_blank");
    expect(card.getAttribute("rel")).toContain("noopener");
    expect(text(card)).toBe("Question about a drop?We're on Telegram. Send us the drop code.");
    expect(document.querySelector("[data-daily-limit]")).toBeNull();
    expect(screen.queryByText(/used today/)).toBeNull();
  });

  it("no Telegram card when the chat isn't a Telegram link, nor without one", async () => {
    const first = await open((mock) => {
      mock.db.config.support.chatUrl = "https://example.com/chat";
    });
    expect(page()).not.toBeNull();
    expect(first.client.getQueryData(queryKeys.config)).toBeDefined(); // /config's answer, applied
    expect(document.querySelector("[data-telegram]")).toBeNull();
    first.view.unmount();
    const second = await open((mock) => {
      mock.db.config.support.chatUrl = null;
    });
    expect(second.client.getQueryData(queryKeys.config)).toBeDefined(); // /config's answer, applied
    expect(document.querySelector("[data-telegram]")).toBeNull();
  });

  it("safer play on: the Daily limit card from GET /me's limits (one GET /me, no wallet read), its bar and My limits", async () => {
    const { mock } = await open((mock) => {
      mock.db.config.flags.saferPlay = true;
    });
    const card = document.querySelector<HTMLElement>("[data-daily-limit]")!;
    expect(card).not.toBeNull();
    const spent = mock.db.myDrops[galaxy]!.spentSantim; // the mock's today: the Galaxy's spend
    expect(spent).toBe(2800);
    expect(text(card)).toContain("ETB 28 of ETB 300 used today");
    expect(card.querySelector("[data-share]")).toHaveAttribute("data-share", "9"); // 28 of 300, rounded down
    expect(within(card).getByRole("link", { name: /My limits/ })).toHaveAttribute(
      "href",
      "/me/limits/",
    );
    expect(mock.log.filter((entry) => entry.op === "GET /me")).toHaveLength(1);
    expect(mock.log.filter((entry) => entry.op === "GET /wallet")).toHaveLength(0);
  });

  it("the bar is full only at the limit: 99.5 % used draws 99 % (money review M1)", async () => {
    await open((mock) => {
      mock.db.config.flags.saferPlay = true;
      mock.db.me.limits.dailyLimitSantim = 2814; // today's 2,800 santim is 99.50 % of it
    });
    const card = document.querySelector<HTMLElement>("[data-daily-limit]")!;
    expect(card.querySelector("[data-share]")).toHaveAttribute("data-share", "99");
  });

  it("empty: the empty card and the open live drop's priced Join, under the real title", async () => {
    await open((mock) => {
      for (const id of Object.keys(mock.db.myDrops)) delete mock.db.myDrops[id];
      mock.db.drops[galaxy]!.entryFeeSantim = 2000;
    });
    const desk = page()!;
    expect(within(desk).getByRole("heading", { level: 1 })).toHaveTextContent("My drops");
    expect(within(desk).getByRole("heading", { name: "No drops yet" })).toBeInTheDocument();
    expect(within(desk).getByRole("link", { name: "Join live · ETB 20" })).toHaveAttribute(
      "href",
      expect.stringMatching(/^\/drop\/\?code=DR-.+&sheet=join$/),
    );
  });

  it("narrower than 1024 px: the phone page, never the desktop one", async () => {
    wide = false;
    await open();
    expect(page()).toBeNull();
    expect(document.querySelector("[data-my-drops-phone]")).not.toBeNull();
  });

  it("a desktop chunk that fails: the phone page comes back, with its rows", async () => {
    boom.on = true;
    vi.spyOn(console, "error").mockImplementation(() => {});
    await open();
    expect(page()).toBeNull();
    const phone = document.querySelector<HTMLElement>("[data-my-drops-phone]")!;
    expect(phone).not.toBeNull();
    expect(phone.className).not.toContain("lg:hidden");
    expect(within(phone).getByRole("link", { name: "Bid back · ETB 10" })).toBeInTheDocument();
  });
});
