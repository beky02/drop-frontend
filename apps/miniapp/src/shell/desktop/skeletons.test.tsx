// F98: the desktop loading skeletons (the neutral bar and each desktop page's) and when a loading screen draws one.
import { I18nProvider, type Locale } from "@drop/i18n";
import { ALL_NAMESPACES } from "@drop/i18n/testing";
import { act, render, renderHook, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DetailSkeleton } from "../../features/drop/desktop/detail-skeleton";
import { DropsSkeleton } from "../../features/drops/desktop/drops-skeleton";
import {
  GuestHomeSkeleton,
  SignedInHomeSkeleton,
} from "../../features/home/desktop/home-skeletons";
import { SLOW_MS } from "../../features/home/use-slow";
import { reportDesktopFailure, resetDesktopFailure } from "../desktop-pages";
import { DESKTOP_QUERY, useDesktopLoading } from "../use-desktop";
import { BarSkeleton } from "./bar-skeleton";

const SLOW_EN = (ALL_NAMESPACES.states.en as { loadingSlow: string }).loadingSlow;

const draw = (ui: ReactElement, locale: Locale = "en") =>
  render(
    <I18nProvider messages={ALL_NAMESPACES} locale={locale}>
      {ui}
    </I18nProvider>,
  );

const original = window.matchMedia;
afterEach(() => {
  window.matchMedia = original;
  resetDesktopFailure();
  vi.useRealTimers();
});

const windowAt = (width: number) => {
  window.matchMedia = ((media: string) => ({
    matches: media === DESKTOP_QUERY && width >= 1024,
    media,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  })) as unknown as typeof window.matchMedia;
};

const PAGES = [
  ["the guest Home", () => <GuestHomeSkeleton />, "home"],
  ["the signed-in Home", () => <SignedInHomeSkeleton />, "home-signed-in"],
  ["All drops", () => <DropsSkeleton />, "drops"],
  ["the drop page", () => <DetailSkeleton />, "drop"],
] as const;

describe("the desktop page skeletons (F98 scope 2–3)", () => {
  it.each(PAGES)(
    "%s: a busy region of shapes hidden from screen readers, one polite line, empty until slow",
    (_, page, name) => {
      const { container } = draw(page());
      const root = container.querySelector(`[data-desktop-skeleton="${name}"]`)!;
      expect(root).not.toBeNull();
      expect(root.querySelectorAll('[aria-busy="true"]').length).toBeGreaterThan(0);
      // Every shape is decorative: nothing but the page's h1 and the polite line is left for a screen reader.
      const statuses = screen.getAllByRole("status");
      expect(statuses).toHaveLength(1);
      expect(statuses[0]).toHaveTextContent("");
      // The line sits outside the busy shapes, so its update is read (States G1's pattern).
      expect(statuses[0]!.closest('[aria-busy="true"]')).toBeNull();
      expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
      expect(screen.queryByRole("link")).toBeNull();
      expect(screen.queryByRole("button")).toBeNull();
    },
  );

  it.each(PAGES)(
    "%s: the slow note after G1's 3 s (a chunk's holding: its own timer)",
    (_, page) => {
      vi.useFakeTimers();
      draw(page());
      expect(screen.getByRole("status")).toHaveTextContent("");
      act(() => vi.advanceTimersByTime(SLOW_MS));
      expect(screen.getByRole("status")).toHaveTextContent(SLOW_EN);
    },
  );

  it("the slow note follows the loading the page waits on when it's given", () => {
    vi.useFakeTimers();
    const { rerender } = draw(<DropsSkeleton slow={false} />);
    act(() => vi.advanceTimersByTime(SLOW_MS * 2));
    expect(screen.getByRole("status")).toHaveTextContent("");
    rerender(
      <I18nProvider messages={ALL_NAMESPACES} locale="en">
        <DropsSkeleton slow />
      </I18nProvider>,
    );
    expect(screen.getByRole("status")).toHaveTextContent(SLOW_EN);
  });

  it("pulses only under motion-safe (no shimmer under reduced motion)", () => {
    const { container } = draw(<DetailSkeleton />);
    const motion = [...container.querySelectorAll("*")].flatMap((el) =>
      [...el.classList].filter((c) => /animate|transition/.test(c)),
    );
    expect(motion.length).toBeGreaterThan(0);
    expect(new Set(motion)).toEqual(new Set(["motion-safe:animate-pulse"]));
  });

  it("All drops keeps its title: the real h1, in Amharic too", () => {
    draw(<DropsSkeleton />, "am");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      (ALL_NAMESPACES.common.am as { navDrops: string }).navDrops,
    );
  });
});

describe("the neutral top bar (F98 scope 1.2)", () => {
  it("the DROP mark and grey pills: no link, no button, nothing for a screen reader", () => {
    const { container } = draw(<BarSkeleton lined />);
    const bar = container.querySelector("[data-bar-skeleton]")!;
    expect(bar).toHaveAttribute("aria-hidden", "true");
    expect(bar).toHaveAttribute("data-lined");
    expect(bar.querySelectorAll("a, button")).toHaveLength(0);
    expect(bar.textContent).toBe("DROP");
  });

  it("clear on the guest Home (no hairline until the bar knows)", () => {
    const { container } = draw(<BarSkeleton lined={false} />);
    expect(container.querySelector("[data-bar-skeleton]")).not.toHaveAttribute("data-lined");
  });
});

describe("useDesktopLoading (F98 plan D2)", () => {
  it("a desktop-wide window draws the desktop skeleton", () => {
    windowAt(1440);
    expect(renderHook(() => useDesktopLoading()).result.current).toBe(true);
  });

  it("a phone, once the width is known, draws its own loading alone", () => {
    windowAt(360);
    expect(renderHook(() => useDesktopLoading()).result.current).toBe(false);
  });

  it("not after a desktop chunk failed on this visit", () => {
    windowAt(1440);
    act(() => reportDesktopFailure());
    expect(renderHook(() => useDesktopLoading()).result.current).toBe(false);
  });
});
