// F78 AC1 and AC4: the hero's motion on fake timers (6 s a slide, the eased move, the forward loop through the copy,
// the dots in step, the pauses and the 3 s restart, reduced motion, one slide, none) and its screen-reader attributes;
// plus what the slides show from today's data (no clock for a guest, no made-up receipt split, the drop's own fee).
import { queryKeys } from "@drop/api";
import { I18nProvider, type Locale } from "@drop/i18n";
import { ALL_NAMESPACES } from "@drop/i18n/testing";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { LiveSlotsProvider } from "../../drops/live-slots";
import { HeroSlides } from "./hero";
import { pickSlides, type HeroSlide } from "./pick-slides";
import { DAY, NOW, drop, winner } from "./test-data";
import { EASE, HOLD_MS, MOVE_MS, RESTART_MS } from "./use-carousel";

let search = "";
vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(search),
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

// prefers-reduced-motion, as one MediaQueryList (use-reduced-motion keeps the first it gets).
let reducedMotion = false;
// The hero's IntersectionObserver, to say it left the screen.
let seen: ((entries: Partial<IntersectionObserverEntry>[]) => void) | null = null;
let pageState: DocumentVisibilityState = "visible";
beforeAll(() => {
  window.matchMedia = ((media: string) => ({
    get matches() {
      return reducedMotion;
    },
    media,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
  window.IntersectionObserver = class {
    constructor(callback: (entries: Partial<IntersectionObserverEntry>[]) => void) {
      seen = callback;
    }
    observe() {}
    disconnect() {}
  } as unknown as typeof IntersectionObserver;
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => pageState });
});
beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
  reducedMotion = false;
  search = "";
  pageState = "visible";
  seen = null;
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  // jsdom has no Web Animations: a test's stub never outlives it (review Q9).
  delete (Element.prototype as { animate?: unknown }).animate;
});

const posters = (n: number): HeroSlide[] =>
  Array.from({ length: n }, () => ({ kind: "poster", drop: null }));

function mount(
  slides: HeroSlide[],
  {
    locale = "en",
    maxSantim = 16_800,
    display = { launchMode: false, minPlayersToShow: 50 },
  }: {
    locale?: Locale;
    maxSantim?: number | null;
    /** `/config`'s display in the cache (F83 D4); null: no `/config` yet. */
    display?: { launchMode: boolean; minPlayersToShow: number } | null;
  } = {},
) {
  // A new element each time, so a rerender reads the URL again (and can bring other slides).
  // Home's providers: the query cache (`/config`'s display, F83) and the live slots (the server offset).
  const queries = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
  if (display) queries.setQueryData(queryKeys.config, { display });
  const ui = (shown: HeroSlide[]) => (
    <QueryClientProvider client={queries}>
      <LiveSlotsProvider>
        <I18nProvider messages={ALL_NAMESPACES} locale={locale}>
          <HeroSlides slides={shown} maxSantim={maxSantim} />
        </I18nProvider>
      </LiveSlotsProvider>
    </QueryClientProvider>
  );
  const view = render(ui(slides));
  return { ...view, rerender: (shown: HeroSlide[] = slides) => view.rerender(ui(shown)) };
}

const region = () => screen.getByRole("region", { name: "Winners and highlights" });
const track = () => document.querySelector<HTMLElement>("[data-hero-track]")!;
/** The slide the track is on: 0 for slide 1, the slide count for the loop's copy. */
const position = () => {
  const match = /translateX\(calc\((-?\d+)%/.exec(track().style.transform);
  return -Number(match![1]) / 100 + 0;
};
const dots = () => within(region()).getAllByRole("button");
const dotWidth = (index: number) => (dots()[index]!.firstElementChild as HTMLElement).style.width;
/** Time passing in short steps, React's effects (the next timer) running between them as they do in the app. */
const advance = (ms: number) => {
  for (let left = ms; left > 0; left -= 40) act(() => vi.advanceTimersByTime(Math.min(40, left)));
};

describe("the hero's motion (F78 AC1)", () => {
  it("6 s a slide: a 5.04 s hold, then a 0.96 s move with the handoff's easing", () => {
    expect([HOLD_MS, MOVE_MS]).toEqual([5040, 960]);
    mount(posters(3));
    expect(position()).toBe(0);
    advance(5039);
    expect(position()).toBe(0);
    advance(1);
    expect(position()).toBe(1);
    expect(track().style.transition).toBe(`transform ${MOVE_MS}ms ${EASE}`);
    expect(EASE).toBe("cubic-bezier(0.7, 0, 0.3, 1)");
    advance(MOVE_MS + HOLD_MS - 1);
    expect(position()).toBe(1);
    advance(1);
    expect(position()).toBe(2);
  });

  it("always forward: past the last slide onto the copy of slide 1, then back to slide 1 with no transition", () => {
    mount(posters(3));
    advance(HOLD_MS + 2 * (MOVE_MS + HOLD_MS));
    // On the copy (drawn after the last slide), moving forward, never a rewind across the slides.
    expect(position()).toBe(3);
    expect(track().style.transition).toContain(`${MOVE_MS}ms`);
    advance(MOVE_MS);
    expect(position()).toBe(0);
    expect(track().style.transition).toBe("none");
    // The rest of the 6 s, then on to slide 2.
    advance(HOLD_MS - 1);
    expect(position()).toBe(0);
    advance(1);
    expect(position()).toBe(1);
  });

  it("the dots in step: the next dot grows to 18 px with the move, in the move's time and easing", () => {
    mount(posters(3));
    expect(dotWidth(0)).toBe("18px");
    expect(dotWidth(1)).toBe("6px");
    advance(HOLD_MS);
    expect(dotWidth(0)).toBe("6px");
    expect(dotWidth(1)).toBe("18px");
    expect((dots()[1]!.firstElementChild as HTMLElement).style.transition).toBe(
      `width ${MOVE_MS}ms ${EASE}, background-color ${MOVE_MS}ms ${EASE}`,
    );
    // On the copy, dot 1 is the one shown.
    advance(2 * (MOVE_MS + HOLD_MS));
    expect(position()).toBe(3);
    expect(dotWidth(0)).toBe("18px");
    expect(dots()[0]).toHaveAttribute("aria-current", "true");
  });

  it("a touch pauses it; it moves on 3 s after the finger lifts, from the slide shown", () => {
    mount(posters(3));
    advance(2000);
    fireEvent.pointerDown(region(), {
      pointerId: 1,
      pointerType: "touch",
      clientX: 100,
      clientY: 100,
    });
    advance(20_000);
    expect(position()).toBe(0);
    fireEvent.pointerUp(region(), {
      pointerId: 1,
      pointerType: "touch",
      clientX: 100,
      clientY: 100,
    });
    advance(RESTART_MS - 1);
    expect(position()).toBe(0);
    advance(1);
    expect(position()).toBe(1);
  });

  it("a mouse over it pauses it until it leaves", () => {
    mount(posters(3));
    fireEvent.pointerEnter(region(), { pointerType: "mouse" });
    advance(30_000);
    expect(position()).toBe(0);
    fireEvent.pointerLeave(region(), { pointerType: "mouse" });
    advance(RESTART_MS);
    expect(position()).toBe(1);
  });

  it("keyboard focus inside pauses it; the arrows move it", () => {
    mount(posters(3));
    act(() => dots()[0]!.focus());
    advance(30_000);
    expect(position()).toBe(0);
    fireEvent.keyDown(dots()[0]!, { key: "ArrowRight" });
    expect(position()).toBe(1);
    fireEvent.keyDown(dots()[0]!, { key: "ArrowLeft" });
    fireEvent.keyDown(dots()[0]!, { key: "ArrowLeft" });
    // Back from slide 1: the last slide.
    expect(position()).toBe(2);
    act(() => dots()[0]!.blur());
    advance(RESTART_MS);
    // From the last slide, forward onto the copy.
    expect(position()).toBe(3);
  });

  it("off screen, a hidden page or the sign-in sheet pause it; each restarts it 3 s after", () => {
    const view = mount(posters(3));
    act(() => seen!([{ isIntersecting: false }]));
    advance(30_000);
    expect(position()).toBe(0);
    act(() => seen!([{ isIntersecting: true }]));
    advance(RESTART_MS);
    expect(position()).toBe(1);

    pageState = "hidden";
    act(() => void document.dispatchEvent(new Event("visibilitychange")));
    advance(30_000);
    expect(position()).toBe(1);
    pageState = "visible";
    act(() => void document.dispatchEvent(new Event("visibilitychange")));
    advance(RESTART_MS);
    expect(position()).toBe(2);

    search = "sheet=signin&step=start&reason=general";
    view.rerender();
    advance(30_000);
    expect(position()).toBe(2);
    search = "";
    view.rerender();
    advance(RESTART_MS);
    expect(position()).toBe(3);
  });

  it("fewer slides while a later one shows (the live drop ended): back to slide 1, and autoplay goes on (review L1)", () => {
    const view = mount(posters(4));
    advance(HOLD_MS + 2 * (MOVE_MS + HOLD_MS));
    expect(position()).toBe(3);
    view.rerender(posters(2));
    expect(position()).toBe(0);
    advance(MOVE_MS + HOLD_MS);
    expect(position()).toBe(1);
    advance(MOVE_MS + HOLD_MS);
    // On to the copy, then back to slide 1: the loop goes on.
    expect(position()).toBe(2);
    advance(MOVE_MS);
    expect(position()).toBe(0);
  });

  it("a tap's focus on a dot (Android focuses it after the finger lifts) isn't keyboard focus: 3 s later it moves (review L2)", () => {
    mount(posters(4));
    const dot = dots()[2]!;
    fireEvent.pointerDown(dot, { pointerId: 4, pointerType: "touch", clientX: 10, clientY: 10 });
    fireEvent.pointerUp(dot, { pointerId: 4, pointerType: "touch", clientX: 10, clientY: 10 });
    act(() => dot.focus());
    fireEvent.click(dot);
    expect(position()).toBe(2);
    advance(RESTART_MS);
    expect(position()).toBe(3);
  });

  it("no timer left once it unmounts", () => {
    const view = mount(posters(3));
    advance(HOLD_MS);
    view.unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("a dot tap goes to its slide", () => {
    mount(posters(4));
    fireEvent.click(dots()[2]!);
    expect(position()).toBe(2);
    expect(dots()[2]).toHaveAttribute("aria-current", "true");
  });

  it("a swipe of 40 px follows the finger and moves one slide; a short slow one springs back", () => {
    mount(posters(3));
    const at = (type: "pointerDown" | "pointerMove" | "pointerUp", clientX: number) =>
      fireEvent[type](region(), { pointerId: 7, pointerType: "touch", clientX, clientY: 300 });
    at("pointerDown", 200);
    at("pointerMove", 170);
    expect(track().style.transform).toBe("translateX(calc(0% - 30px))");
    expect(track().style.transition).toBe("none");
    advance(500);
    at("pointerUp", 170);
    expect(position()).toBe(0);
    at("pointerDown", 200);
    at("pointerMove", 160);
    // Slow: the distance alone moves it.
    advance(500);
    at("pointerUp", 160);
    expect(position()).toBe(1);
  });

  it("a quick flick under 40 px moves too", () => {
    mount(posters(3));
    fireEvent.pointerDown(region(), {
      pointerId: 2,
      pointerType: "touch",
      clientX: 200,
      clientY: 300,
    });
    fireEvent.pointerMove(region(), {
      pointerId: 2,
      pointerType: "touch",
      clientX: 185,
      clientY: 300,
    });
    advance(20);
    fireEvent.pointerUp(region(), {
      pointerId: 2,
      pointerType: "touch",
      clientX: 185,
      clientY: 300,
    });
    expect(position()).toBe(1);
  });

  it("a swipe back from slide 1 comes from its copy: the last slide, with no rewind", () => {
    mount(posters(3));
    fireEvent.pointerDown(region(), {
      pointerId: 3,
      pointerType: "touch",
      clientX: 100,
      clientY: 300,
    });
    fireEvent.pointerMove(region(), {
      pointerId: 3,
      pointerType: "touch",
      clientX: 160,
      clientY: 300,
    });
    // The track sits on the copy (slide 1 again), so the last slide is the one to its left.
    expect(position()).toBe(3);
    fireEvent.pointerUp(region(), {
      pointerId: 3,
      pointerType: "touch",
      clientX: 160,
      clientY: 300,
    });
    expect(position()).toBe(2);
    expect(track().style.transition).toContain(`${MOVE_MS}ms`);
  });

  it("reduced motion: no autoplay, slide 1 with dot 1, instant dots, no loops", () => {
    reducedMotion = true;
    const animate = vi.fn();
    Element.prototype.animate = animate as unknown as Element["animate"];
    mount([{ kind: "poster", drop: drop({ status: "LIVE" }) }, ...posters(2)]);
    for (const at of [HOLD_MS, 6000, 6000, 6000]) {
      advance(at);
      expect(position()).toBe(0);
    }
    expect(dotWidth(0)).toBe("18px");
    // No copy drawn: no loop to go through.
    expect(document.querySelector('[data-slide="copy"]')).toBeNull();
    fireEvent.click(dots()[2]!);
    expect(position()).toBe(2);
    expect(track().style.transition).toBe("none");
    expect(animate).not.toHaveBeenCalled();
  });

  it("with motion on, the poster's chip, phone and live dot run their loops", () => {
    const animate = vi.fn(() => ({ cancel: vi.fn() }));
    Element.prototype.animate = animate as unknown as Element["animate"];
    mount([{ kind: "poster", drop: drop({ status: "LIVE" }) }]);
    expect(animate).toHaveBeenCalledTimes(3);
  });

  it("one slide: no autoplay and no dots", () => {
    mount(posters(1));
    advance(60_000);
    expect(position()).toBe(0);
    expect(within(region()).queryAllByRole("button")).toHaveLength(0);
  });

  it("no slide: no hero", () => {
    mount([]);
    expect(screen.queryByRole("region")).toBeNull();
  });
});

describe("the hero for a screen reader (F78 AC4)", () => {
  it('a carousel region; each slide a group read as "2 of 3"; only the shown one readable; the copy hidden and inert', () => {
    mount(posters(3));
    expect(region()).toHaveAttribute("aria-roledescription", "carousel");
    const slides = [...track().children] as HTMLElement[];
    expect(slides).toHaveLength(4);
    expect(slides.slice(0, 3).map((slide) => slide.getAttribute("aria-label"))).toEqual([
      "1 of 3",
      "2 of 3",
      "3 of 3",
    ]);
    for (const slide of slides.slice(0, 3)) {
      expect(slide).toHaveAttribute("role", "group");
      expect(slide).toHaveAttribute("aria-roledescription", "slide");
    }
    const hidden = (slide: HTMLElement) =>
      slide.getAttribute("aria-hidden") === "true" && slide.hasAttribute("inert");
    expect(slides.map(hidden)).toEqual([false, true, true, true]);
    // The copy: no group, never readable.
    expect(slides[3]).not.toHaveAttribute("role");
    // One slide in the accessibility tree at a time.
    expect(within(region()).getAllByRole("group")).toHaveLength(1);
    advance(HOLD_MS);
    expect(slides.map(hidden)).toEqual([true, false, true, true]);
    // Nothing talks on its own: no live region in the hero.
    expect(region().querySelector("[aria-live], [role=status], [role=timer]")).toBeNull();
  });

  it("settled slides off screen aren't drawn; a moving one is", () => {
    mount(posters(3));
    const slides = [...track().children] as HTMLElement[];
    expect(slides.map((slide) => slide.style.visibility)).toEqual([
      "",
      "hidden",
      "hidden",
      "hidden",
    ]);
    advance(HOLD_MS);
    expect(slides[0]!.style.visibility).toBe("");
    expect(slides[1]!.style.visibility).toBe("");
    advance(MOVE_MS);
    expect(slides.map((slide) => slide.style.visibility)).toEqual([
      "hidden",
      "",
      "hidden",
      "hidden",
    ]);
  });
});

describe("what the slides show (F78 scope 1–2, plan D4–D9)", () => {
  const galaxy = drop({
    status: "LIVE",
    name: "Galaxy A17",
    registeredCount: 1284,
    worth: 3_500_000,
  });
  const hana = winner({
    productName: "Tecno Spark 30",
    winnerBidsUsed: 5,
    winnerSpentSantim: 3800,
  });
  const all = () =>
    pickSlides({
      live: [galaxy],
      upcoming: [drop({ name: 'LG 55" TV' })],
      winners: [hana],
      nowMs: NOW,
    });

  it("mix: LIVE and the count, no clock; the drop's fee; the winner's strip to the result", () => {
    mount(all());
    const mix = within(track().children[0] as HTMLElement);
    expect(mix.getByRole("heading")).toHaveTextContent("Tonight,someone wins.");
    expect(mix.getByText("ETB 10 to join. Every tap puts the clock back.")).toBeInTheDocument();
    const card = mix.getByRole("link", { name: /LIVE.*1,284 bidding.*Galaxy A17/ });
    expect(card).toHaveAttribute("href", expect.stringContaining("/drop"));
    expect(within(card).getByText("LIVE")).toBeInTheDocument();
    expect(within(card).getByText("1,284 bidding")).toBeInTheDocument();
    expect(card.textContent).not.toMatch(/\d:\d\d/);
    const strip = mix.getByRole("link", { name: /Hana_08 took a Tecno Spark 30 home/ });
    expect(strip).toHaveAttribute("href", expect.stringContaining("/drop/result"));
    expect(strip).toHaveTextContent("Yesterday · ETB 38 in total · see how");
  });

  it("winner: the receipt adds up, entry + bids … total, and the players (F83 AC 2, plan D5); the max from /config, none without it", () => {
    const { unmount } = mount(all());
    const slide = within(track().children[1] as HTMLElement);
    expect(slide.getByRole("heading", { hidden: true })).toHaveTextContent(
      "A new phonefor ETB 38.",
    );
    // entryFeeSantim 1000 + the 5 bids' fees = winnerSpentSantim 3800: "ETB 10 entry + 5 bids … ETB 38".
    expect(slide.getByText("ETB 10 entry + 5 bids")).toBeInTheDocument();
    expect(slide.getByText("ETB 38")).toBeInTheDocument();
    expect(slide.getByText(/^Won on .+ · 980 players$/)).toBeInTheDocument();
    expect(
      slide.getByText(
        "A real result. Most players don’t win, and nobody ever spends more than ETB 168 on a drop.",
      ),
    ).toBeInTheDocument();
    unmount();
    mount(all(), { maxSantim: null });
    expect((track().children[1] as HTMLElement).textContent).not.toContain("nobody ever spends");
  });

  it("a prize that isn't a phone is named, never called a phone", () => {
    const tv = winner({ productName: 'LG 55" TV', category: "TV", winnerSpentSantim: 5200 });
    const lgLive = drop({ status: "LIVE", name: 'LG 55" TV', category: "TV" });
    mount(pickSlides({ live: [lgLive], winners: [tv], nowMs: NOW }));
    expect(
      within(track().children[1] as HTMLElement).getByRole("heading", { hidden: true }),
    ).toHaveTextContent('LG 55" TVfor ETB 52.');
    const live = within(track().children[3] as HTMLElement);
    expect(live.queryByRole("heading", { hidden: true })).toBeNull();
    expect(track().textContent).not.toMatch(/A new phone|This phone/);
  });

  it("poster: the pill names the other drop beside the live slide, by its day and time", () => {
    mount(all());
    const poster = track().children[2] as HTMLElement;
    expect(poster).toHaveTextContent(/LG 55" TV · Today, \d{1,2}:\d{2}/);
  });

  it('poster: a live drop is named with Live now, never "final seconds" (a guest has no clock, review S1)', () => {
    mount([{ kind: "poster", drop: drop({ status: "LIVE", name: "Galaxy A17" }) }]);
    expect(track()).toHaveTextContent("Galaxy A17 · Live now");
    expect(track().textContent).not.toContain("final seconds");
  });

  it("live: the eyebrow's count, LIVE where the clock goes, the drop's fee; a free drop says no fee", () => {
    const { unmount } = mount(all());
    const live = within(track().children[3] as HTMLElement);
    expect(live.getByText("Live now · 1,284 people bidding")).toBeInTheDocument();
    expect(live.getByRole("heading", { hidden: true })).toHaveTextContent(
      "This phone goes home with someone tonight.",
    );
    // Off screen, so out of the accessibility tree: found by its text.
    expect(live.getByText("Galaxy A17").closest("a")!).not.toHaveTextContent(/\d:\d\d/);
    expect(
      live.getByText(
        "Every tap puts the clock back. Tap last before 0:00 and it’s yours. ETB 10 to join.",
      ),
    ).toBeInTheDocument();
    unmount();
    const free = drop({ status: "LIVE", entryFeeSantim: 0, registeredCount: 1 });
    mount(pickSlides({ live: [free], nowMs: NOW }));
    expect(track().textContent).not.toContain("to join");
    expect(track().textContent).toContain("Live now · 1 person bidding");
  });

  it("Amharic: the strip's day and the hero's label in Amharic", () => {
    mount(pickSlides({ live: [galaxy], winners: [hana], nowMs: NOW }), { locale: "am" });
    expect(screen.getByRole("region", { name: "አሸናፊዎችና ዋና ዋና" })).toBeInTheDocument();
    // The app's own word for yesterday (common.dateYesterday), as every date line.
    expect(track().children[0]).toHaveTextContent("ትላንት · በአጠቃላይ ETB 38 · እንዴት?");
  });

  it("an old winner isn't on any slide (7 days)", () => {
    const old = winner({ winnerHandle: "Old_1", closedAt: new Date(NOW - 8 * DAY).toISOString() });
    mount(pickSlides({ live: [galaxy], winners: [old], nowMs: NOW }));
    expect(track().textContent).not.toContain("Old_1");
  });

  it("winner's receipt without a paid entry it can show: F78's bids alone (free, a 0.13.40 answer, numbers that can't add up)", () => {
    for (const over of [
      { entryFeeSantim: 0 },
      { entryFeeSantim: undefined as unknown as number },
      { entryFeeSantim: 5000, winnerSpentSantim: 3800 },
    ]) {
      const { unmount } = mount(pickSlides({ winners: [winner(over)], nowMs: NOW }));
      const receipt = track().children[0]!.querySelector("[data-receipt]")!;
      expect(receipt.textContent).toBe("5 bids");
      unmount();
    }
  });

  it("launch mode (F83 AC 2, plan D4): no small count on the mix card, the live slide or the winner; Live now instead", () => {
    const small = drop({ status: "LIVE", name: "Galaxy A17", registeredCount: 30 });
    const few = winner({ registeredCount: 12 });
    mount(pickSlides({ live: [small], winners: [few], nowMs: NOW }), {
      display: { launchMode: true, minPlayersToShow: 50 },
    });
    const text = track().textContent!;
    expect(text).not.toMatch(/30 bidding|30 people|12 players/);
    expect(within(track().children[3] as HTMLElement).getByText("Live now")).toBeInTheDocument();
    // The receipt keeps its money: only the count goes.
    expect(
      within(track().children[1] as HTMLElement).getByText("ETB 10 entry + 5 bids"),
    ).toBeInTheDocument();
  });

  it("launch mode off: a live drop's small count shows (only a drop not started hides one)", () => {
    const small = drop({ status: "LIVE", name: "Galaxy A17", registeredCount: 30 });
    mount(pickSlides({ live: [small], nowMs: NOW }));
    expect(track().textContent).toContain("30 bidding");
  });

  it("before /config answers: counts under 50 hidden (plan D4)", () => {
    const small = drop({ status: "LIVE", name: "Galaxy A17", registeredCount: 30 });
    mount(pickSlides({ live: [small], nowMs: NOW }), { display: null });
    expect(track().textContent).not.toContain("30 bidding");
  });
});

describe("the hero's kits (F83 plan D6)", () => {
  const kit = drop({
    name: "Game zone kit",
    startAt: new Date(NOW + 2 * DAY).toISOString(),
    registeredCount: 3410,
    maxSpendSantim: 16_800,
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
    },
  });
  const galaxy = drop({ status: "LIVE", name: "Galaxy A17", registeredCount: 1284 });

  it("the kit slide: tag, headline, name · worth, the item chips, players and day, the kit's own max per player, to its detail", () => {
    mount(pickSlides({ kits: [kit], nowMs: NOW }));
    const slide = track().children[1] as HTMLElement;
    expect(slide).toHaveAttribute("data-slide", "kit");
    const view = within(slide);
    expect(view.getByText("Business kit")).toBeInTheDocument();
    expect(view.getByRole("heading", { hidden: true })).toHaveTextContent(
      "Start a business.Win the whole kit.",
    );
    expect(view.getByText("Game zone kit")).toBeInTheDocument();
    expect(view.getByText("worth ETB 230,000")).toBeInTheDocument();
    expect(
      view
        .getAllByRole("listitem", { hidden: true })
        .map((li) => li.textContent!.replaceAll(" ", " ")),
    ).toEqual(["2 × Smart TV", "2 × PS5", "4 × Controller"]);
    expect(view.getByText("3,410 players")).toBeInTheDocument();
    expect(view.getByText("Max spend per player")).toBeInTheDocument();
    expect(view.getByText("ETB 168")).toBeInTheDocument();
    expect(view.getByText("Game zone kit").closest("a")).toHaveAttribute(
      "href",
      expect.stringMatching(/^\/drop\/\?/),
    );
  });

  it("the mix slide's kit strip: Win a whole …, its day, two items and its own max", () => {
    mount(pickSlides({ live: [galaxy], kits: [{ ...kit, maxSpendSantim: 9_900 }], nowMs: NOW }));
    const mix = within(track().children[0] as HTMLElement);
    expect(mix.getByText("Win a whole Game zone kit")).toBeInTheDocument();
    expect(
      mix.getByText(
        / · 2[ \u00a0]×[ \u00a0]Smart[ \u00a0]TV \+ 2[ \u00a0]×[ \u00a0]PS5 · max ETB 99$/,
      ),
    ).toBeInTheDocument();
    expect(mix.getByText("Win a whole Game zone kit").closest("a")).toHaveAttribute(
      "href",
      expect.stringMatching(/^\/drop\/\?/),
    );
  });

  it("a kit without maxSpendSantim (a 0.13.40 answer): no max, never another drop's", () => {
    const old = { ...kit, maxSpendSantim: undefined as unknown as number };
    mount(pickSlides({ live: [galaxy], kits: [old], nowMs: NOW }));
    expect(track().textContent).not.toMatch(/Max spend|max ETB/);
  });
});
