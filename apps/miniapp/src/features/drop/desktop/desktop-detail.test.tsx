// F95: the drop page on desktop. From 1024 px Detail shows the owner's board (the breadcrumb, the gallery and the
// blocks on the left, the sticky decision panel on the right): the server's amounts on the cost tiles and the button,
// the cover line, a guest's priced Join that opens sign-in, the code chip, a joined player's live clock, last taps and
// bids left; no Remind me, no Condition/Warranty/Delivery, no joiners' faces; the join sheet as the centred pop-up.
// Narrower, or with a failed desktop chunk, the phone page. On the app's live client and the mock API (detail-mix's
// harness); every state on screen in e2e/desktop-detail.spec.ts.
import { createMockApi, dropCode, FIXTURE_IDS } from "@drop/api/mocks";
import { createTelebirrBridge } from "@drop/telebirr";
import { FAKE_LIVE_URL, createFakeLive, liveStory, type FakeLive } from "@drop/live/testing";
import { act, fireEvent, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../../lib/page-messages";
import { reportDesktopFailure, resetDesktopFailure } from "../../../shell/desktop-pages";
import { DESKTOP_QUERY } from "../../../shell/use-desktop";
import { useToasts } from "../../../state/toasts";
import { renderLiveRoom, serve } from "../../../test/live-room";
import { DropDetailRoute } from "../drop-detail";

/** While `on`, the desktop chunk throws as it renders: a chunk that failed (F94 D19). */
const boom = vi.hoisted(() => ({ on: false }));
vi.mock("./desktop-detail", async (importOriginal) => {
  const real = await importOriginal<typeof import("./desktop-detail")>();
  function DesktopDetail(props: Parameters<typeof real.DesktopDetail>[0]) {
    if (boom.on) throw new Error("the desktop chunk failed");
    return <real.DesktopDetail {...props} />;
  }
  return { ...real, DesktopDetail };
});

let search = new URLSearchParams();
vi.mock("next/navigation", () => ({
  usePathname: () => "/drop/",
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

// Detail's lazy chunks (the desktop body, the phone's lower blocks, the sheets), loaded up front: their first import is
// real time, which the fake clock can't wait for.
beforeAll(async () => {
  await Promise.all([
    import("./desktop-detail"),
    import("../detail-more"),
    import("../detail-sheets"),
  ]);
});

type Mock = ReturnType<typeof createMockApi>;
const { galaxy, lgTv } = FIXTURE_IDS;
let fake: FakeLive;
let wide = true;
const listeners = new Set<() => void>();
const native = window.matchMedia;
const run = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const text = (node: Element | null) => node?.textContent?.replace(/ /g, " ") ?? "";

// Fri 27 Nov 2026, 12:00 in Addis (09:00Z): the fixture's live Galaxy (joined, 4 bids) and the LG TV at 17:14.
beforeEach(() => {
  window.sessionStorage.clear();
  window.history.replaceState(null, "", "/");
  vi.useFakeTimers();
  vi.setSystemTime(Date.UTC(2026, 10, 27, 9, 0, 0));
  boom.on = false;
  wide = true;
  listeners.clear();
  window.matchMedia = ((media: string) => ({
    get matches() {
      return media === DESKTOP_QUERY && wide;
    },
    media,
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
  })) as unknown as typeof window.matchMedia;
  fake = createFakeLive();
  const story = liveStory({ dropId: galaxy, startedAtMs: fake.serverNow() - 2200_000 });
  // The joined Galaxy's room: bid 3,412 is the user's (Selam_42, the even seqs), then Meron_19's and the user's again.
  serve(fake, galaxy, [
    story.snapshot(3412, 2200),
    story.you(3412, 2200, { bidsUsed: 4, isLeader: true }),
  ]);
  serve(fake, lgTv, []);
  useToasts.setState(useToasts.getInitialState(), true);
});
afterEach(() => {
  vi.useRealTimers();
  window.matchMedia = native;
  resetDesktopFailure();
  delete (navigator as { clipboard?: unknown }).clipboard;
});

async function open(
  id: string,
  prepare: (mock: Mock) => void = () => {},
  { guest = false, sheet }: { guest?: boolean; sheet?: string } = {},
) {
  search = new URLSearchParams(`code=${dropCode(id)}${sheet ? `&sheet=${sheet}` : ""}`);
  const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
  prepare(mock);
  const room = await renderLiveRoom(fake, {
    mock,
    mocked: true,
    copy: PAGE_MESSAGES.drop,
    ...(guest ? { bridge: () => createTelebirrBridge(undefined) as never } : {}),
    route: (deps) => <DropDetailRoute api={deps.api} session={deps.session} />,
  });
  await run(300);
  await run(300); // the drops list Coming up next reads
  return { ...room, mock };
}

const panel = () => within(screen.getByTestId("panel"));

describe("when (F95 AC1)", () => {
  it("at 1024 px and wider: the breadcrumb, the gallery, the panel with the page's one h1; no phone bar", async () => {
    const { mock } = await open(lgTv);
    expect(screen.getByRole("link", { name: "Drops" })).toHaveAttribute("href", "/drops/");
    expect(screen.getByTestId("panel")).toBeInTheDocument();
    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual([
      mock.db.drops[lgTv]!.product.name,
    ]);
    expect(document.querySelector("[data-sticky-action-bar]")).toBeNull();
  });

  it("narrower than 1024 px: the phone page, no panel", async () => {
    wide = false;
    await open(lgTv);
    expect(screen.queryByTestId("panel")).toBeNull();
    expect(document.querySelector("[data-sticky-action-bar]")).not.toBeNull();
  });

  it("a desktop chunk that failed: the phone page for the visit, even at 1024 px (F94 D19)", async () => {
    boom.on = true;
    await open(lgTv);
    expect(screen.queryByTestId("panel")).toBeNull();
    expect(document.querySelector("[data-sticky-action-bar]")).not.toBeNull();
  });

  it("the shell's failure flag alone (the chrome's chunk failed): the phone page too", async () => {
    act(() => reportDesktopFailure());
    await open(lgTv);
    expect(screen.queryByTestId("panel")).toBeNull();
  });
});

describe("the panel (F95 AC2)", () => {
  it("a member who can join: the server's entry, fee range and max spend; what the balance covers; Join priced", async () => {
    await open(lgTv);
    const cost = within(screen.getByTestId("cost"));
    expect(cost.getByText("ETB 10")).toBeInTheDocument();
    expect(cost.getByText("ETB 2–40")).toBeInTheDocument();
    expect(cost.getByText("ETB 168")).toBeInTheDocument();
    expect(screen.getByTestId("cover")).toHaveTextContent("Your ETB 85 covers the entry + 7 bids");
    const joinButton = panel().getByRole("button", { name: /^Join · ETB 10/ });
    expect(joinButton).toHaveTextContent("then bids from ETB 2");
    expect(screen.getByTestId("panel-note")).toHaveTextContent(
      "Entry fees aren't refunded, even if you don't bid.",
    );
  });

  it("Join opens the join sheet as the centred pop-up (AC8)", async () => {
    await open(lgTv, () => {}, { sheet: "join" });
    const dialog = screen.getByRole("dialog");
    expect(dialog.className).toContain("lg:max-w-[480px]");
    expect(dialog.className).toContain("lg:my-auto");
  });

  it("a guest: the member's priced Join, which opens sign-in with the way back to the join (AC4)", async () => {
    await open(lgTv, () => {}, { guest: true });
    expect(screen.getByTestId("cover")).toHaveTextContent(/^Looking is free/);
    fireEvent.click(panel().getByRole("button", { name: /^Join · ETB 10/ }));
    const params = new URLSearchParams(window.location.search);
    expect(params.get("sheet")).toBe("signin");
    expect(params.get("next")).toBe(`/drop/?code=${dropCode(lgTv)}&sheet=join`);
  });

  it("no Remind me, no Condition, Warranty or Delivery, no joiners' faces (AC6)", async () => {
    await open(lgTv);
    expect(screen.queryByRole("button", { name: /remind me/i })).toBeNull();
    for (const word of [/^Condition$/, /^Warranty$/, /^Delivery$/]) {
      expect(screen.queryByText(word)).toBeNull();
    }
    expect(screen.getByTestId("when").querySelectorAll("[data-avatar]")).toHaveLength(0);
  });

  it("the code chip copies the drop's code and says so on the chip and once to a screen reader, no toast", async () => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    await open(lgTv);
    const chip = panel().getByRole("button", { name: /^Code/ });
    fireEvent.click(chip);
    await run(0);
    expect(writeText).toHaveBeenCalledWith(dropCode(lgTv));
    expect(chip).toHaveTextContent("Code copied");
    expect(
      panel()
        .getAllByRole("status")
        .some((node) => node.textContent === "Code copied"),
    ).toBe(true);
    expect(useToasts.getState().toasts).toEqual([]);
    await run(2000);
    expect(chip).not.toHaveTextContent("Code copied");
  });
});

describe("a joined player in the live drop (F95 AC2, AC7)", () => {
  it("the live clock, the last three taps with (you), the bids left, Back to the live drop", async () => {
    await open(galaxy);
    await run(300);
    expect(screen.getByTestId("live-clock")).toBeInTheDocument();
    // Newest first, handles only (no phone mask), "(you)" on the user's own.
    const taps = [...screen.getByTestId("last-taps").querySelectorAll("li")];
    expect(taps.map((tap) => text(tap.querySelector("b")))).toEqual([
      "Selam_42 (you)",
      "Meron_19",
      "Selam_42 (you)",
    ]);
    expect(taps.map((tap) => text(tap).replace(/^.*tapped/, ""))).toEqual(["8s", "16s", "24s"]);
    expect(screen.getByTestId("cover")).toHaveTextContent("You're in · 6 of 10 bids left");
    expect(panel().getByRole("link", { name: /^Back to the live drop/ })).toHaveAttribute(
      "href",
      `/drop/live/?code=${dropCode(galaxy)}`,
    );
    expect(screen.queryByTestId("cost")).not.toBeNull();
  });
});
