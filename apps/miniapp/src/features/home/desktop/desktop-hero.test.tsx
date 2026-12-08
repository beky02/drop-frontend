// F93 AC3: the desktop hero runs the phone's carousel (6 s a slide, looping, the pauses, ← →, reduced motion) with the
// board's 8 / 22 px dots and 380 px slides, each slide's headline left of its stage; the Sign up block sits under the
// slides, outside the moving track, with the ticks' max from `/config` (no answer, no max).
import { queryKeys, type ApiClient } from "@drop/api";
import { I18nProvider, type Locale } from "@drop/i18n";
import { ALL_NAMESPACES } from "@drop/i18n/testing";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { LiveSlotsProvider } from "../../drops/live-slots";
import type { HeroSlide } from "../hero/pick-slides";
import { NOW, drop } from "../hero/test-data";
import { HOLD_MS, MOVE_MS, RESTART_MS } from "../hero/use-carousel";
import { DESKTOP_DOTS, DesktopHeroSlides, SLIDE_HEIGHT } from "./desktop-hero";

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

let reducedMotion = false;
// The region's IntersectionObserver, to say it left the screen; the page's visibility.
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
  seen = null;
  pageState = "visible";
});
afterEach(() => {
  vi.useRealTimers();
});

/** Never called: `/config` is in the cache, fresh. */
const api = {} as ApiClient;
const posters = (n: number): HeroSlide[] =>
  Array.from({ length: n }, () => ({ kind: "poster", drop: null }));

function mount(
  slides: HeroSlide[],
  {
    locale = "en",
    maxSpendSantim = 16_800,
  }: {
    locale?: Locale;
    /** `/config`'s max; null: no `/config` answer. */ maxSpendSantim?: number | null;
  } = {},
) {
  const queries = new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity, retry: false } },
  });
  if (maxSpendSantim !== null) {
    queries.setQueryData(queryKeys.config, {
      display: { launchMode: false, minPlayersToShow: 50 },
      defaultDrop: { entryFeeSantim: 1000, maxSpendSantim },
    });
  }
  const ui = () => (
    <QueryClientProvider client={queries}>
      <LiveSlotsProvider>
        <I18nProvider messages={ALL_NAMESPACES} locale={locale}>
          <DesktopHeroSlides
            slides={slides}
            terms={maxSpendSantim === null ? null : { entryFeeSantim: 1000, maxSpendSantim }}
            api={api}
          />
        </I18nProvider>
      </LiveSlotsProvider>
    </QueryClientProvider>
  );
  const view = render(ui());
  return { ...view, rerender: () => view.rerender(ui()) };
}

const region = () => screen.getByRole("region", { name: "Winners and highlights" });
const track = () => document.querySelector<HTMLElement>("[data-hero-track]")!;
const position = () => {
  const match = /translateX\(calc\((-?\d+)%/.exec(track().style.transform);
  return -Number(match![1]) / 100 + 0;
};
const dots = () => [...document.querySelectorAll<HTMLElement>("[data-hero-dots] > span")];
const press = (key: string) => fireEvent.keyDown(document.activeElement!, { key });
const advance = (ms: number) => {
  for (let left = ms; left > 0; left -= 40) act(() => vi.advanceTimersByTime(Math.min(40, left)));
};

describe("the desktop hero's motion (F93 AC3)", () => {
  it("the phone's 6 s a slide, forward through the loop's copy; the board's dots, 8 px and the shown one 22", () => {
    expect(DESKTOP_DOTS).toEqual({ size: 8, active: 22 });
    mount(posters(4));
    expect(dots().map((dot) => [dot.style.width, dot.style.height])).toEqual([
      ["22px", "8px"],
      ["8px", "8px"],
      ["8px", "8px"],
      ["8px", "8px"],
    ]);
    advance(HOLD_MS - 1);
    expect(position()).toBe(0);
    advance(1);
    expect(position()).toBe(1);
    expect(dots().map((dot) => dot.style.width)).toEqual(["8px", "22px", "8px", "8px"]);
    advance(3 * (MOVE_MS + HOLD_MS));
    // Past slide 4 onto the copy of slide 1, never a rewind.
    expect(position()).toBe(4);
    expect(document.querySelector('[data-slide="copy"]')).toHaveAttribute("aria-hidden", "true");
  });

  it("each slide 380 px tall, its headline beside its stage (a row: the left column, then the scaled stage)", () => {
    mount(posters(2));
    const slides = [...track().children] as HTMLElement[];
    expect(slides.map((slide) => slide.style.height)).toEqual(
      Array(slides.length).fill(`${SLIDE_HEIGHT}px`),
    );
    expect(SLIDE_HEIGHT).toBe(380);
    const row = slides[0]!.firstElementChild as HTMLElement;
    expect(row.style.display).toBe("flex");
    const [left, right] = [...row.children] as HTMLElement[];
    expect(within(left!).getByRole("heading", { level: 2 })).toHaveTextContent("Last tap wins.");
    expect(left!.style.flex).toBe("0 1 var(--hero-left, 560px)");
    expect((right!.firstElementChild as HTMLElement).style.transform).toBe(
      "scale(var(--stage-scale, 1.65))",
    );
  });

  it("a mouse over it, keyboard focus or the sign-in modal pause it; ← → move it while focused", () => {
    const view = mount(posters(3));
    fireEvent.pointerEnter(region(), { pointerType: "mouse" });
    advance(30_000);
    expect(position()).toBe(0);
    fireEvent.pointerLeave(region(), { pointerType: "mouse" });
    advance(RESTART_MS);
    expect(position()).toBe(1);

    act(() => region().focus());
    advance(30_000);
    expect(position()).toBe(1);
    press("ArrowRight");
    expect(position()).toBe(2);
    press("ArrowLeft");
    expect(position()).toBe(1);
    act(() => region().blur());
    advance(RESTART_MS);
    expect(position()).toBe(2);

    search = "sheet=signin&step=start&reason=general";
    view.rerender();
    advance(30_000);
    expect(position()).toBe(2);
    // The modal closed: on 3 s later.
    search = "";
    view.rerender();
    advance(RESTART_MS);
    expect(position()).toBe(3);
  });

  it("off screen or a hidden page pause it; each restarts it 3 s after", () => {
    mount(posters(3));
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
  });

  it("reduced motion: slide 1, no autoplay, no copy; the arrows still move it", () => {
    reducedMotion = true;
    mount(posters(4));
    advance(30_000);
    expect(position()).toBe(0);
    expect(document.querySelector('[data-slide="copy"]')).toBeNull();
    act(() => region().focus());
    press("ArrowRight");
    expect(position()).toBe(1);
    expect(track().style.transition).toBe("none");
  });
});

describe("the stage's photo on desktop (the spec's photo sizes, 8 Dec)", () => {
  const photo = () => track().querySelector<HTMLImageElement>('[data-slide="live"] img')!;
  const load = (width: number, height: number) => {
    Object.defineProperty(photo(), "naturalWidth", { configurable: true, value: width });
    Object.defineProperty(photo(), "naturalHeight", { configurable: true, value: height });
    fireEvent.load(photo());
  };

  it("the catalogue's `image` (not the cards' 720 px one), never stretched: capped at its natural size over the stage's scale", () => {
    const live = drop({ status: "LIVE" });
    live.product.imageMedium = "https://cdn.drop.test/x-medium.svg";
    mount([{ kind: "live", drop: live }]);
    expect(photo().getAttribute("src")).toBe("https://cdn.drop.test/x.svg");
    expect(photo().style.maxWidth).toBe("");
    load(200, 160);
    expect(photo().style.maxWidth).toBe("calc(200px / var(--stage-scale, 1.65))");
    expect(photo().style.maxHeight).toBe("calc(160px / var(--stage-scale, 1.65))");
    // Centred in its box.
    expect(photo().parentElement!.className).toContain("justify-center");
  });
});

describe("the Sign up block (F93 AC3)", () => {
  it("under the slides, outside the moving track: Sign up free to sign-in, How it works, Free practice, the ticks", () => {
    mount([{ kind: "poster", drop: drop({ status: "LIVE" }) }, ...posters(2)]);
    const block = document.querySelector<HTMLElement>("[data-sign-up-block]")!;
    expect(track().contains(block)).toBe(false);
    expect(region().contains(block)).toBe(false);
    const links = within(block).getAllByRole("link");
    expect(links.map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
      ["Sign up free", "/?sheet=signin&step=start&reason=general"],
      ["How it works · 1 min", "/story/?id=how"],
      ["Free practice", "/practice/"],
    ]);
    // The page's one strong button.
    expect(links[0]).toHaveAttribute("data-strong");
    expect(
      within(block)
        .getAllByRole("listitem")
        .map((tick) => tick.textContent),
    ).toEqual(["Free to sign up", "Max ETB 168", "Every bid public"]);
    // The block stays where it is while the slides move.
    advance(HOLD_MS + MOVE_MS);
    expect(position()).toBe(1);
    expect(document.querySelector("[data-sign-up-block]")).toBe(block);
  });

  it("no `/config` answer: no max tick, never a made-up number", () => {
    mount(posters(2), { maxSpendSantim: null });
    const block = document.querySelector<HTMLElement>("[data-sign-up-block]")!;
    expect(
      within(block)
        .getAllByRole("listitem")
        .map((tick) => tick.textContent),
    ).toEqual(["Free to sign up", "Every bid public"]);
  });

  it("no slide: no hero, the Sign up block alone", () => {
    mount([]);
    expect(screen.queryByRole("region")).toBeNull();
    expect(document.querySelector("[data-sign-up-block]")).not.toBeNull();
  });

  it("in Amharic", () => {
    mount(posters(2), { locale: "am" });
    const block = document.querySelector<HTMLElement>("[data-sign-up-block]")!;
    expect(within(block).getAllByRole("link")[0]).toHaveTextContent("በነፃ ይመዝገቡ");
  });
});
