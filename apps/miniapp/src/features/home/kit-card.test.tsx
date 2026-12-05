// F83 AC 2 (plan D3, D4): a business kit's big card in each state — upcoming (4 boxes on the server's clock, the card's
// own max, the item chips, the prize box), joined, live, a guest's soft Join — and launch mode's threshold on it.
import { queryKeys, type Schemas } from "@drop/api";
import { I18nProvider } from "@drop/i18n";
import { ALL_NAMESPACES } from "@drop/i18n/testing";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LiveSlotsProvider } from "../drops/live-slots";
import { drop, NOW } from "./hero/test-data";
import { KitCard } from "./kit-card";
import { resetHomeOffset, takeListReading } from "./server-offset";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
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

beforeEach(() => vi.useFakeTimers({ now: NOW }));
afterEach(() => {
  vi.useRealTimers();
  resetHomeOffset();
});

const HOUR = 3_600_000;

function kit(over: Partial<Schemas["DropSummary"]> = {}): Schemas["DropSummary"] {
  return drop({
    startAt: new Date(NOW + 4 * 24 * HOUR + 5 * HOUR + 14 * 60_000 + 30_000).toISOString(),
    registeredCount: 3410,
    entryFeeSantim: 1000,
    maxSpendSantim: 16_800,
    ...over,
    product: {
      name: "Game zone kit",
      image: "https://cdn.drop.test/kit.svg",
      category: "GAMING",
      referencePriceSantim: 23_000_000,
      kind: "KIT",
      items: [
        { qty: 2, name: "Smart TV" },
        { qty: 2, name: "PS5" },
        { qty: 4, name: "Controller" },
      ],
      ...over.product,
    },
  });
}

function mount(
  item: Schemas["DropSummary"],
  {
    guest = false,
    display = { launchMode: false, minPlayersToShow: 50 },
    ended = false,
  }: {
    guest?: boolean;
    display?: { launchMode: boolean; minPlayersToShow: number };
    /** The drop's own cache says it ended (a close's facts, the result read). */
    ended?: boolean;
  } = {},
) {
  const queries = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
  queries.setQueryData(queryKeys.config, { display });
  if (ended) queries.setQueryData(queryKeys.drop(item.id), { status: "AWARDED" });
  render(
    <QueryClientProvider client={queries}>
      <LiveSlotsProvider>
        <I18nProvider messages={ALL_NAMESPACES} locale="en">
          <KitCard drop={item} guest={guest} />
        </I18nProvider>
      </LiveSlotsProvider>
    </QueryClientProvider>,
  );
  act(() => vi.advanceTimersByTime(300));
  return screen.queryByRole("article")!;
}

const label = (el: Element) => el.textContent!.replaceAll(" ", " ");

describe("the kit's big card (F83 AC 2, plan D3)", () => {
  it("upcoming: the pill, the Business kit tag, the name to its detail, the chips, the prize box, the card's own max, 4 boxes, Join · fee", () => {
    const card = mount(kit());
    expect(card).toHaveAttribute("data-card", "upcoming");
    expect(card.querySelector("[data-status='upcoming']")).not.toBeNull();
    const view = within(card);
    expect(view.getByText("Business kit")).toBeInTheDocument();
    expect(view.getByRole("link", { name: "Game zone kit" })).toHaveAttribute(
      "href",
      expect.stringMatching(/^\/drop\/\?/),
    );
    expect(view.getAllByRole("listitem").map(label)).toEqual([
      "2 × Smart TV",
      "2 × PS5",
      "4 × Controller",
    ]);
    expect(view.getByText("Prize worth")).toBeInTheDocument();
    expect(view.getByText("ETB 230,000")).toBeInTheDocument();
    expect(view.getByText("3,410 players")).toBeInTheDocument();
    expect(view.getByText("Max spend ETB 168")).toBeInTheDocument();
    expect(view.getByText("Starts in")).toBeInTheDocument();
    expect(view.getByRole("timer")).toHaveAccessibleName("4 days 5 hrs 14 min 30 sec");
    expect([...card.querySelectorAll("[data-digits]")].map((d) => d.textContent)).toEqual([
      "04",
      "05",
      "14",
      "30",
    ]);
    expect(view.getAllByRole("link").map(label)).toContain("Join · ETB 10");
  });

  it("the card's own max: maxSpendSantim, never the entry, the detail or /config; none without the field", () => {
    mount(kit({ maxSpendSantim: 9_900, entryFeeSantim: 500 }));
    expect(screen.getByText("Max spend ETB 99")).toBeInTheDocument();
    expect(screen.getAllByRole("link").map(label)).toContain("Join · ETB 5");
  });

  it("a 0.13.40 answer without maxSpendSantim: no max chip", () => {
    mount(kit({ maxSpendSantim: undefined as unknown as number }));
    expect(screen.queryByText(/^Max spend/)).toBeNull();
  });

  it("joined: ✓ You're in, no UPCOMING pill, You're in · waiting room", () => {
    const card = mount(kit({ isRegistered: true }));
    expect(card).toHaveAttribute("data-card", "upcoming-joined");
    expect(card.querySelector("[data-status='upcoming']")).toBeNull();
    expect(within(card).getByText("You're in")).toBeInTheDocument();
    expect(within(card).getAllByRole("link").map(label)).toContain("You're in · waiting room");
  });

  it("live: LIVE, its bidding count and Live now, Join live · fee, no boxes and no clock", () => {
    const card = mount(kit({ status: "LIVE", startAt: new Date(NOW - HOUR).toISOString() }));
    expect(card).toHaveAttribute("data-card", "live");
    expect(card.querySelector("[data-status='live']")).not.toBeNull();
    expect(within(card).getByText("3,410 bidding")).toBeInTheDocument();
    expect(within(card).getByText("Live now")).toBeInTheDocument();
    expect(within(card).queryByRole("timer")).toBeNull();
    expect(within(card).getAllByRole("link").map(label)).toContain("Join live · ETB 10");
  });

  it("a guest: the soft Join to sign-in and back to that drop's join", () => {
    const card = mount(kit(), { guest: true });
    const join = within(card)
      .getAllByRole("link")
      .find((link) => label(link) === "Join · ETB 10")!;
    expect(join.getAttribute("href")).toMatch(/^\/\?sheet=signin&step=start&reason=join&next=/);
    expect(join.className).toContain("bg-mint-soft");
  });

  it("the boxes count on the server's clock: 00 at the start, and the card stays upcoming until its row says LIVE", () => {
    const card = mount(kit({ startAt: new Date(NOW + 2_000).toISOString() }));
    act(() => vi.advanceTimersByTime(3_000));
    expect(card).toHaveAttribute("data-card", "upcoming");
    expect(within(card).getByRole("timer")).toHaveAccessibleName("0 days 0 hrs 0 min 0 sec");
  });

  it("launch mode (plan D4): a live kit's small count isn't drawn, Live now stays (review Q4)", () => {
    const card = mount(
      kit({ status: "LIVE", registeredCount: 12, startAt: new Date(NOW - HOUR).toISOString() }),
      { display: { launchMode: true, minPlayersToShow: 50 } },
    );
    expect(card).not.toHaveTextContent(/12 bidding/);
    expect(within(card).getByText("Live now")).toBeInTheDocument();
  });

  it("the boxes on the shared lists' offset: the server two hours ahead, two hours less to go (review L6)", () => {
    takeListReading(NOW, NOW, NOW + 2 * HOUR);
    const card = mount(kit());
    expect(within(card).getByRole("timer")).toHaveAccessibleName("4 days 3 hrs 14 min 30 sec");
  });

  it("launch mode off: a kit not started yet still hides a small count, its date stays", () => {
    const upcoming = mount(kit({ registeredCount: 12 }));
    expect(upcoming).not.toHaveTextContent("12 players");
    expect(within(upcoming).getByText("Starts in")).toBeInTheDocument();
  });

  it("launch mode off, live: the small count shows", () => {
    const live = mount(
      kit({ status: "LIVE", registeredCount: 12, startAt: new Date(NOW - HOUR).toISOString() }),
    );
    expect(live).toHaveTextContent("12 bidding");
  });

  it("a free kit: Join · Free, never ETB 0, and its max is its ladder alone (review M3)", () => {
    mount(kit({ entryFeeSantim: 0, maxSpendSantim: 15_800 }));
    expect(screen.getAllByRole("link").map(label)).toContain("Join · Free");
    expect(screen.getByText("Max spend ETB 158")).toBeInTheDocument();
  });

  it("no worth (null): no Prize worth label without its figure (review M2)", () => {
    const card = mount(
      kit({ product: { referencePriceSantim: null } as Schemas["DropSummary"]["product"] }),
    );
    expect(card).not.toHaveTextContent("Prize worth");
    expect(within(card).getByText("3,410 players")).toBeInTheDocument();
  });

  it("a live kit its own cache says ended: no card, never LIVE with Join live (review L5)", () => {
    mount(kit({ status: "LIVE", startAt: new Date(NOW - HOUR).toISOString() }), { ended: true });
    expect(screen.queryByRole("article")).toBeNull();
  });
});
