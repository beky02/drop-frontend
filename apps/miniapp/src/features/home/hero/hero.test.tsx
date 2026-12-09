// F78 AC1 and AC4: the hero's motion on fake timers (6 s a slide, the eased move, the forward loop through the copy,
// the dots in step, the pauses and the 3 s restart, reduced motion, one slide, none) and its screen-reader attributes;
// F85 AC1: what the four poster slides show from today's data (no clock for a guest, every amount from its source);
// F86 AC1: the dots only show (an aria-hidden row, no buttons), and the keyboard moves the focused region by its arrows.
import { queryKeys, type Schemas } from "@drop/api";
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
    terms = { entryFeeSantim: 1000, maxSpendSantim: 16_800 },
    display = { launchMode: false, minPlayersToShow: 50 },
  }: {
    locale?: Locale;
    /** `/config` `defaultDrop`; null: no answer. */
    terms?: { entryFeeSantim: number; maxSpendSantim: number } | null;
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
          <HeroSlides slides={shown} terms={terms} />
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
/** The indicator's dots (F86: an aria-hidden row of spans, not buttons). */
const dots = () => [...region().querySelectorAll<HTMLElement>("[data-hero-dots] > span")];
const dotWidth = (index: number) => dots()[index]!.style.width;
/** A key on whatever has focus (the region, once it can take it). */
const press = (key: string) => fireEvent.keyDown(document.activeElement!, { key });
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
    expect(dots()[1]!.style.transition).toBe(
      `width ${MOVE_MS}ms ${EASE}, background-color ${MOVE_MS}ms ${EASE}`,
    );
    expect(dots().map((dot) => [dot.style.height, dot.style.backgroundColor])).toEqual([
      ["6px", "var(--c-line-strong)"],
      ["6px", "var(--c-indigo)"],
      ["6px", "var(--c-line-strong)"],
    ]);
    // On the copy, dot 1 is the one shown.
    advance(2 * (MOVE_MS + HOLD_MS));
    expect(position()).toBe(3);
    expect(dots().map((dot) => dot.style.width)).toEqual(["18px", "6px", "6px"]);
  });

  it("the dots only show: one aria-hidden row of dots, no buttons, nothing in it focusable (F86)", () => {
    mount(posters(4));
    const row = region().querySelector("[data-hero-dots]")!;
    expect(row).toHaveAttribute("aria-hidden", "true");
    expect(dots()).toHaveLength(4);
    expect(within(region()).queryAllByRole("button", { hidden: true })).toHaveLength(0);
    expect(row.querySelector("button, a, [tabindex]")).toBeNull();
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

  it("the region takes keyboard focus, with the focus ring; focus pauses it; the arrows on it move it (F86)", () => {
    mount(posters(3));
    expect(region().tabIndex).toBe(0);
    expect(region().className).toContain("focus-visible:outline-indigo");
    act(() => region().focus());
    expect(document.activeElement).toBe(region());
    advance(30_000);
    expect(position()).toBe(0);
    press("ArrowRight");
    expect(position()).toBe(1);
    press("ArrowLeft");
    press("ArrowLeft");
    // Back from slide 1: the last slide.
    expect(position()).toBe(2);
    act(() => region().blur());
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

  it("a tap's focus on the region (Android focuses it after the finger lifts) isn't keyboard focus: 3 s later it moves (review L2)", () => {
    mount(posters(4));
    advance(2000);
    fireEvent.pointerDown(region(), {
      pointerId: 4,
      pointerType: "touch",
      clientX: 10,
      clientY: 10,
    });
    fireEvent.pointerUp(region(), { pointerId: 4, pointerType: "touch", clientX: 10, clientY: 10 });
    act(() => region().focus());
    expect(document.activeElement).toBe(region());
    fireEvent.click(region());
    advance(RESTART_MS - 1);
    expect(position()).toBe(0);
    advance(1);
    expect(position()).toBe(1);
  });

  it("a right-click's focus on the region isn't keyboard focus: it doesn't pause it (review Q2)", () => {
    mount(posters(3));
    advance(2000);
    fireEvent.pointerDown(region(), { pointerId: 5, pointerType: "mouse", button: 2 });
    act(() => region().focus());
    expect(document.activeElement).toBe(region());
    advance(HOLD_MS - 2000);
    expect(position()).toBe(1);
  });

  it("an arrow on a slide's link moves the slide and leaves focus on the region (review Q3)", () => {
    mount([{ kind: "live", drop: drop({ status: "LIVE", name: "Galaxy A17" }) }, ...posters(2)]);
    const link = within(track().children[0] as HTMLElement).getByRole("link");
    act(() => link.focus());
    press("ArrowRight");
    expect(position()).toBe(1);
    // The link's slide is now inert: focus waits on the region, not lost to the page.
    expect(document.activeElement).toBe(region());
    advance(30_000);
    expect(position()).toBe(1);
  });

  it("no timer left once it unmounts", () => {
    const view = mount(posters(3));
    advance(HOLD_MS);
    view.unmount();
    expect(vi.getTimerCount()).toBe(0);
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

  it("reduced motion: no autoplay, slide 1 with dot 1, instant arrows and dots, no loops", () => {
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
    act(() => region().focus());
    press("ArrowRight");
    press("ArrowRight");
    expect(position()).toBe(2);
    expect(dotWidth(2)).toBe("18px");
    expect(track().style.transition).toBe("none");
    expect(dots()[2]!.style.transition).toBe("none");
    expect(animate).not.toHaveBeenCalled();
  });

  it("with motion on, the poster's chip, phone and live dot run their loops", () => {
    const animate = vi.fn((..._: unknown[]) => ({ cancel: vi.fn() }));
    Element.prototype.animate = animate as unknown as Element["animate"];
    mount([{ kind: "poster", drop: drop({ status: "LIVE" }) }]);
    expect(animate).toHaveBeenCalledTimes(3);
    // The phone's bob keeps its −8° tilt in every frame (F85 review Q1).
    const bob = animate.mock.calls.findIndex((call) => JSON.stringify(call[0]).includes("-8deg"));
    expect((animate.mock.contexts[bob] as HTMLElement).style.transform).toBe("rotate(-8deg)");
  });

  it("one slide: no autoplay and no dots", () => {
    mount(posters(1));
    advance(60_000);
    expect(position()).toBe(0);
    expect(region().querySelector("[data-hero-dots]")).toBeNull();
    // Nothing for the arrows to do: no tab stop (F86).
    expect(region()).not.toHaveAttribute("tabindex");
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

describe("the poster slides (F85 AC1, plan D2–D12)", () => {
  // A fee other than /config's ETB 10: the live line's fee is the drop's own (review M2).
  const galaxy = drop({
    status: "LIVE",
    name: "Galaxy A17",
    registeredCount: 1284,
    worth: 3_500_000,
    entryFeeSantim: 2500,
  });
  const hana = winner({
    productName: "Tecno Spark 30",
    referencePriceSantim: 1_650_000,
    entryFeeSantim: 1000,
    winnerBidsUsed: 5,
    winnerSpentSantim: 3800,
  });
  const kit = (over: Partial<Schemas["DropSummary"]["product"]> = {}, maxSpendSantim = 9_900) =>
    drop({
      startAt: new Date(NOW + 2 * DAY).toISOString(),
      maxSpendSantim,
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
        ...over,
      },
    });
  const shown = () => within(track().children[0] as HTMLElement);
  const line = () => (track().children[0] as HTMLElement).querySelector("p")!;
  const pill = () => (track().children[0] as HTMLElement).querySelector("[data-pill]")!;
  /** The whole text, a no-break space read as a space (amounts never split: review Q2 wants exact lines). */
  const text = (element: Element) => element.textContent!.replaceAll("\u00a0", " ");

  it("poster: Last tap wins, the 0:03 chip, the pill naming the other drop by its day and time", () => {
    mount(pickSlides({ live: [galaxy], upcoming: [drop({ name: 'LG 55" TV' })], nowMs: NOW }));
    expect(track().children[0]).toHaveAttribute("data-slide", "poster");
    expect(shown().getByRole("heading")).toHaveTextContent("Last tap wins.");
    expect(track().children[0]).toHaveTextContent(/LG 55" TV · Today, \d{1,2}:\d{2}/);
    expect(line()).toHaveTextContent(
      "Live drops for real phones, TVs and more. Every tap resets the clock. Be the last one.",
    );
  });

  it('poster: a live drop is named with Live now, never "final seconds" (a guest has no clock, F78 review S1)', () => {
    mount([{ kind: "poster", drop: drop({ status: "LIVE", name: "Galaxy A17" }) }]);
    expect(track()).toHaveTextContent("Galaxy A17 · Live now");
    expect(track().textContent).not.toContain("final seconds");
  });

  it("live: the LIVE chip, never a time; the pill's LIVE, name and count; the drop's fee; to its detail", () => {
    mount([{ kind: "live", drop: galaxy }]);
    expect(shown().getByRole("heading")).toHaveTextContent("Goes home tonight.");
    const chip = track().querySelector("[data-live-chip]")!;
    expect(chip).toHaveTextContent(/^LIVE$/);
    expect(chip).toHaveAttribute("aria-hidden", "true");
    // No clock on the stage (the line's "before 0:00" is the rule, not a time).
    expect(shown().getByRole("link").textContent).not.toMatch(/\d:\d\d/);
    // The stage is the link, named by its pill (the chip is hidden: the pill says LIVE).
    const link = shown().getByRole("link", { name: "LIVE · Galaxy A17 · 1,284 bidding" });
    expect(link).toHaveAttribute("href", expect.stringMatching(/^\/drop\/\?/));
    expect(text(line())).toBe(
      "Every tap puts the clock back. Tap last before 0:00 and it’s yours. ETB 25 to join.",
    );
  });

  it("live in Amharic: the chip reads ቀጥታ, never a time", () => {
    mount([{ kind: "live", drop: galaxy }], { locale: "am" });
    expect(track().querySelector("[data-live-chip]")).toHaveTextContent(/^ቀጥታ$/);
    expect(shown().getByRole("link")).toHaveTextContent("ቀጥታ · Galaxy A17 · 1,284 እየተጫረቱ");
    expect(shown().getByRole("link").textContent).not.toMatch(/\d:\d\d/);
  });

  it("live: a free drop says no fee", () => {
    mount([{ kind: "live", drop: drop({ status: "LIVE", entryFeeSantim: 0 }) }]);
    expect(line()).toHaveTextContent(
      /^Every tap puts the clock back\. Tap last before 0:00 and it’s yours\.$/,
    );
  });

  it("launch mode: the live pill without a small count (LIVE and the name); off, the count shows", () => {
    const small = drop({ status: "LIVE", name: "Galaxy A17", registeredCount: 30 });
    const { unmount } = mount([{ kind: "live", drop: small }], {
      display: { launchMode: true, minPlayersToShow: 50 },
    });
    expect(shown().getByRole("link", { name: "LIVE · Galaxy A17" })).toBeInTheDocument();
    expect(track().textContent).not.toMatch(/30/);
    unmount();
    const off = mount([{ kind: "live", drop: small }]);
    expect(shown().getByRole("link", { name: "LIVE · Galaxy A17 · 30 bidding" })).toBeVisible();
    off.unmount();
    // Before /config answers: counts under 50 hidden (F83 D4).
    mount([{ kind: "live", drop: small }], { display: null });
    expect(track().textContent).not.toContain("30 bidding");
  });

  it("winner: spent in the headline, the chip, the prize and its worth, entry + bids, the max from /config; to the result", () => {
    const { unmount } = mount([{ kind: "winner", winner: hana }], {
      terms: { entryFeeSantim: 1000, maxSpendSantim: 25_000 },
    });
    expect(shown().getByRole("heading")).toHaveTextContent("Won for ETB 38.");
    const link = shown().getByRole("link");
    expect(link).toHaveAttribute("href", expect.stringContaining("/winner/?code="));
    expect(link).toHaveTextContent("Winner · Hana_08");
    expect(link).toHaveTextContent("Tecno Spark 30 · worth ETB 16,500");
    // entryFeeSantim 1000 + the 5 bids' fees = winnerSpentSantim 3800; the max is /config's (25,000 santim), no literal.
    expect(text(line())).toBe(
      "ETB 10 entry + 5 bids. Most players don’t win, and no one could spend over ETB 250 on this drop.",
    );
    unmount();
    mount([{ kind: "winner", winner: hana }], { terms: null });
    expect(line()).toHaveTextContent(/^ETB 10 entry \+ 5 bids\.$/);
  });

  it("winner in Amharic: the amount on line 1, the band on line 2 (the board)", () => {
    mount([{ kind: "winner", winner: hana }], { locale: "am" });
    const heading = shown().getByRole("heading");
    expect(heading).toHaveTextContent("በETB 38 አሸነፉ።");
    expect(heading.lastElementChild).toHaveTextContent(/^አሸነፉ።$/);
    expect(text(line())).toBe(
      "ETB 10 መግቢያ + 5 ቢድ። አብዛኞቹ ተጫዋቾች አያሸንፉም፤ በዚህ ጨረታ ማንም ከETB 168 በላይ አያወጣም።",
    );
  });

  it("winner without a paid entry it can show: the bids alone (free, a 0.13.40 answer, numbers that can't add up); no worth: the name alone", () => {
    for (const over of [
      { entryFeeSantim: 0 },
      { entryFeeSantim: undefined as unknown as number },
      { entryFeeSantim: 5000, winnerSpentSantim: 3800 },
    ]) {
      const { unmount } = mount([{ kind: "winner", winner: winner(over) }], { terms: null });
      expect(line().textContent).toBe("5 bids.");
      unmount();
    }
    mount([{ kind: "winner", winner: winner({ referencePriceSantim: null }) }]);
    expect(shown().getByRole("link")).toHaveTextContent(/Tecno Spark 30$/);
  });

  it("winner on other terms than /config's (review M1): the receipt alone, never a max that drop didn't have", () => {
    // ETB 20 entry + 6 bids = ETB 63 on a drop capped at ETB 178: "no one spends over ETB 168" would be false.
    const abel = winner({
      winnerHandle: "Abel_77",
      entryFeeSantim: 2000,
      winnerBidsUsed: 6,
      winnerSpentSantim: 6300,
    });
    const { unmount } = mount([{ kind: "winner", winner: abel }]);
    expect(text(line())).toBe("ETB 20 entry + 6 bids.");
    unmount();
    // The default entry, but spent past the default max: not those terms either.
    const over = winner({ winnerBidsUsed: 11, winnerSpentSantim: 20_000 });
    const second = mount([{ kind: "winner", winner: over }]);
    expect(text(line())).toBe("ETB 10 entry + 11 bids.");
    second.unmount();
    // A free entry or a 0.13.40 answer without one: no way to tell its terms.
    for (const entryFeeSantim of [0, undefined as unknown as number]) {
      const view = mount([{ kind: "winner", winner: winner({ entryFeeSantim }) }]);
      expect(text(line())).toBe("5 bids.");
      view.unmount();
    }
  });

  it("each slide's own picture (plan D7): imageMedium first, else image; an unsafe one: none, the chip and pill still there", () => {
    const live = drop({ status: "LIVE" });
    live.product.imageMedium = "https://cdn.drop.test/live-medium.svg";
    const first = mount([{ kind: "live", drop: live }]);
    expect(track().querySelector("img")).toHaveAttribute(
      "src",
      "https://cdn.drop.test/live-medium.svg",
    );
    first.unmount();
    const second = mount([{ kind: "winner", winner: hana }]);
    expect(track().querySelector("img")).toHaveAttribute(
      "src",
      "https://cdn.drop.test/products/tecno.svg",
    );
    second.unmount();
    mount([{ kind: "winner", winner: winner({ image: "http://cdn.drop.test/x.svg" }) }]);
    expect(track().querySelector("img")).toBeNull();
    expect(shown().getByRole("link")).toHaveTextContent("Winner · Hana_08");
    expect(text(pill())).toBe("Tecno Spark 30 · worth ETB 16,500");
  });

  it("an old winner isn't on any slide (7 days)", () => {
    const old = winner({ winnerHandle: "Old_1", closedAt: new Date(NOW - 8 * DAY).toISOString() });
    mount(pickSlides({ live: [galaxy], winners: [old], nowMs: NOW }));
    expect(track().textContent).not.toContain("Old_1");
  });

  it("kit: the headline, the chip from the kit's own maxSpendSantim, the pill, the items, worth and phrase; to its detail", () => {
    mount([{ kind: "kit", kit: kit() }]);
    expect(shown().getByRole("heading")).toHaveTextContent("Win a business kit.");
    // The kit's own max (9,900 santim), not /config's 16,800.
    expect(track().querySelector("[data-kit-max]")).toHaveTextContent(/^Max spend ETB 99$/);
    const link = shown().getByRole("link");
    expect(link).toHaveAttribute("href", expect.stringMatching(/^\/drop\/\?/));
    // Its day and time two days out: never "Live now", Today or Tomorrow.
    expect(text(pill())).toMatch(/^Game zone kit · (?!Live now|Today|Tomorrow).+$/);
    expect(text(line())).toBe(
      "2 × Smart TV, 2 × PS5 and 4 × Controller (ETB 230,000) to open your own game zone.",
    );
  });

  it("kit without maxSpendSantim (a 0.13.40 answer): no chip, never another drop's max", () => {
    mount([{ kind: "kit", kit: { ...kit(), maxSpendSantim: undefined as unknown as number } }]);
    expect(track().querySelector("[data-kit-max]")).toBeNull();
    expect(track().textContent).not.toMatch(/Max spend/);
  });

  it("kit: one phrase per category, the fallback for any other (the owner, 6 Dec 2026), en and am", () => {
    const phrases = {
      en: {
        GAMING: "to open your own game zone",
        BARBER: "to open your own barber shop",
        CAFE: "to open your own café",
        JUICE: "to open your own juice bar",
        TAILORING: "to open your own tailor shop",
        OTHER: "to start your own business",
        TV: "to start your own business",
      },
      am: {
        GAMING: "የራስዎን ጌም ዞን ይክፈቱ",
        BARBER: "የራስዎን ፀጉር ቤት ይክፈቱ",
        CAFE: "የራስዎን ካፌ ይክፈቱ",
        JUICE: "የራስዎን ጭማቂ ቤት ይክፈቱ",
        TAILORING: "የራስዎን የልብስ ስፌት ቤት ይክፈቱ",
        OTHER: "የራስዎን ንግድ ይጀምሩ",
        TV: "የራስዎን ንግድ ይጀምሩ",
      },
    } as const;
    for (const locale of ["en", "am"] as const) {
      for (const [category, phrase] of Object.entries(phrases[locale])) {
        const one = kit({
          category: category as Schemas["ProductCategory"],
          items: [{ qty: 1, name: "Chair" }],
          referencePriceSantim: null,
        });
        const { unmount } = mount([{ kind: "kit", kit: one }], { locale });
        // One item, no worth: "1 × Chair {phrase}." / "1 × Chair፤ {phrase}።"
        expect(text(line())).toBe(
          locale === "en" ? `1 × Chair ${phrase}.` : `1 × Chair፤ ${phrase}።`,
        );
        unmount();
      }
    }
  });

  it("kit in Amharic: the board's line; no items: the kit's name", () => {
    const { unmount } = mount([{ kind: "kit", kit: kit() }], { locale: "am" });
    expect(text(line())).toBe(
      "2 × Smart TV፣ 2 × PS5 እና 4 × Controller (ETB 230,000)፤ የራስዎን ጌም ዞን ይክፈቱ።",
    );
    unmount();
    mount([{ kind: "kit", kit: kit({ items: [] }) }]);
    expect(text(line())).toBe("Game zone kit (ETB 230,000) to open your own game zone.");
  });

  it("with motion on, each slide's loops: the live picture floats, its chip pulses, both dots blink; the winner's and kit's pictures float", () => {
    const animate = vi.fn(() => ({ cancel: vi.fn() }));
    Element.prototype.animate = animate as unknown as Element["animate"];
    const { unmount } = mount([{ kind: "live", drop: galaxy }]);
    expect(animate).toHaveBeenCalledTimes(4);
    unmount();
    animate.mockClear();
    const other = mount([{ kind: "winner", winner: hana }]);
    expect(animate).toHaveBeenCalledTimes(1);
    // The float runs on the picture's box, never on the picture tilted 6° inside it (review Q1).
    const box = animate.mock.contexts[0] as HTMLElement;
    expect(box.style.transform).toBe("");
    expect((box.firstElementChild as HTMLElement).style.transform).toBe("rotate(6deg)");
    expect(JSON.stringify(animate.mock.calls[0])).not.toContain("rotate");
    other.unmount();
    animate.mockClear();
    mount([{ kind: "kit", kit: kit() }]);
    expect(animate).toHaveBeenCalledTimes(1);
  });

  it("reduced motion: no loop on any slide", () => {
    reducedMotion = true;
    const animate = vi.fn();
    Element.prototype.animate = animate as unknown as Element["animate"];
    mount([
      { kind: "poster", drop: galaxy },
      { kind: "live", drop: galaxy },
      { kind: "winner", winner: hana },
      { kind: "kit", kit: kit() },
    ]);
    expect(animate).not.toHaveBeenCalled();
  });

  it("Amharic: the hero's label in Amharic", () => {
    mount(pickSlides({ live: [galaxy], winners: [hana], nowMs: NOW }), { locale: "am" });
    expect(screen.getByRole("region", { name: "አሸናፊዎችና ዋና ዋና" })).toBeInTheDocument();
  });
});
