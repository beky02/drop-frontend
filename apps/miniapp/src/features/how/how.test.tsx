// I1 How it works (F34b; F34 AC 4): every number comes from `/config`'s `defaultDrop` (the entry, the ladder chips,
// the phase resets, every bid together, the most a drop can cost), so another config gives other numbers; no answer
// gives no numbers. "Try a practice drop" waits for `/practice` (F35).
import { createMockApi } from "@drop/api/mocks";
import { FAKE_LIVE_URL, createFakeLive, type FakeLive } from "@drop/live/testing";
import type { Locale } from "@drop/i18n";
import { act, fireEvent, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../lib/page-messages";
import { renderLiveRoom } from "../../test/live-room";
import { HowScreen } from "./how-screen";

vi.mock("next/navigation", () => ({
  usePathname: () => "/how-it-works/",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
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
let fake: FakeLive;
const run = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => {
  window.sessionStorage.clear();
  vi.useFakeTimers();
  vi.setSystemTime(Date.UTC(2026, 10, 28, 9, 0, 0));
  fake = createFakeLive();
});
afterEach(() => vi.useRealTimers());

async function open(
  prepare: (mock: Mock) => void = () => {},
  practiceReady?: boolean,
  locale: Locale = "en",
) {
  const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
  prepare(mock);
  const room = await renderLiveRoom(fake, {
    locale,
    mock,
    mocked: true,
    copy: PAGE_MESSAGES.howItWorks,
    route: (deps) => (
      <HowScreen api={deps.api} {...(practiceReady === undefined ? {} : { practiceReady })} />
    ),
  });
  await run(300);
  return { ...room, mock };
}

const steps = () =>
  screen.getAllByRole("listitem").filter((li) => li.parentElement?.tagName === "OL");
const cost = (label: string) => screen.getByText(label).closest("div")!.textContent;

describe("I1 How it works (F34 AC 4)", () => {
  it("the default drop's numbers: the entry, the ladder as chips, each phase's reset, every bid, the most", async () => {
    await open();
    expect(screen.getByRole("heading", { level: 1, name: "How it works" })).toBeInTheDocument();
    // F99: the phone page keeps its white and hides from 1024 px (CSS, before the width is known): two classes.
    expect(screen.getByRole("heading", { level: 1 }).closest(".min-h-dvh")).toHaveClass(
      "bg-white",
      "lg:hidden",
    );
    const [one, two, three] = steps();
    expect(one).toHaveTextContent("Pay ETB 10 to join");
    expect(two).toHaveTextContent("Max 10 bids (ETB):");
    expect(
      within(two!)
        .getAllByRole("listitem")
        .map((chip) => chip.textContent),
    ).toEqual(["2", "3", "5", "8", "10", "15", "20", "25", "30", "40"]);
    expect(
      within(three!)
        .getAllByRole("listitem")
        .map((bar) => bar.textContent),
    ).toEqual(["5:00", "3:00", "1:00", "0:30", "0:10"]);
    // Red by kind, never by place (design-spec §2.5): FINAL and LAST.
    expect(
      within(three!)
        .getAllByRole("listitem")
        .map((bar) => [bar.dataset.kind, bar.firstElementChild!.classList.contains("bg-red")]),
    ).toEqual([
      ["WARMUP", false],
      ["HEATING", false],
      ["HOT", false],
      ["FINAL", true],
      ["LAST", true],
    ]);
    expect(cost("Entry fee")).toBe("Entry feeETB 10");
    expect(cost("All 10 bids")).toBe("All 10 bidsETB 158");
    expect(cost("Most a drop can cost you")).toBe("Most a drop can cost youETB 168");
    expect(
      screen.getByText("Fees aren't refunded, but if a drop is cancelled you get every birr back."),
    ).toBeInTheDocument();
  });

  it("another default drop, other numbers: nothing is written into the page", async () => {
    await open((mock) => {
      mock.db.config.defaultDrop = {
        entryFeeSantim: 2_000,
        ladderSantim: [100, 250, 400],
        phases: [
          { fromS: 0, resetS: 120, kind: "WARMUP" },
          { fromS: 600, resetS: 45, kind: "FINAL" },
        ],
        // Not the entry plus the ladder (ETB 27.50): the page shows /config's figure, whatever it is.
        maxSpendSantim: 2_800,
      };
    });
    const [one, two, three] = steps();
    expect(one).toHaveTextContent("Pay ETB 20 to join");
    expect(two).toHaveTextContent("Max 3 bids (ETB):");
    expect(
      within(two!)
        .getAllByRole("listitem")
        .map((chip) => chip.textContent),
    ).toEqual(["1", "2.50", "4"]);
    expect(
      within(three!)
        .getAllByRole("listitem")
        .map((bar) => bar.textContent),
    ).toEqual(["2:00", "0:45"]);
    expect(cost("Entry fee")).toBe("Entry feeETB 20");
    expect(cost("All 3 bids")).toBe("All 3 bidsETB 7.50");
    // The most a drop can cost is /config's own figure, never worked out here.
    expect(cost("Most a drop can cost you")).toBe("Most a drop can cost youETB 28");
  });

  it("no /config answer: no numbers, the offline state; Try again brings them", async () => {
    const page = await open((mock) => {
      mock.handlers.unshift(mock.scenario("config:NETWORK"));
    });
    await run(10_000);
    expect(screen.getByText(/You're offline/)).toBeInTheDocument();
    expect(screen.queryByText(/ETB/)).toBeNull();
    page.mock.handlers.shift();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await run(500);
    expect(cost("Most a drop can cost you")).toBe("Most a drop can cost youETB 168");
  });

  it("in am the chips and the cost box read the same amounts (the formatter's, without its currency)", async () => {
    await open(() => {}, undefined, "am");
    const [, two] = steps();
    expect(
      within(two!)
        .getAllByRole("listitem")
        .map((chip) => chip.textContent),
    ).toEqual(["2", "3", "5", "8", "10", "15", "20", "25", "30", "40"]);
    expect(document.body.textContent).toContain("ETB 158");
    expect(document.body.textContent).toContain("ETB 168");
  });

  it("Try a practice drop links to /practice now that it is built (F35 AC 6); hidden without it", async () => {
    const hidden = await open(() => {}, false);
    expect(screen.queryByRole("link", { name: "Try a practice drop" })).toBeNull();
    hidden.view.unmount();
    await open(); // the default: `/practice`'s route row has its heading (F35)
    expect(screen.getByRole("link", { name: "Try a practice drop" })).toHaveAttribute(
      "href",
      "/practice/",
    );
  });
});
