// F28a AC5: the phase line by kind — each kind's word and its reset, red for FINAL and LAST only, no word without a
// kind (never by index); the `phase.soon` banner only before FINAL and LAST, with the next phase's seconds, its time
// read once (as announced), gone after 3 s.
import { I18nProvider } from "@drop/i18n";
import { act, render, screen } from "@testing-library/react";
import type { Snapshot } from "@drop/live";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../../lib/page-messages";
import { PageCopy, rootCopy } from "../../../test/copy";
import { PHASE_BANNER_MS, PhaseBanner, PhaseLine, phaseKindOf } from "./phase-line";

const copy = PAGE_MESSAGES.live;
const renderCopy = (ui: ReactNode, locale: "en" | "am" = "en") =>
  render(
    <I18nProvider {...rootCopy(copy)} locale={locale}>
      <PageCopy copy={copy}>{ui}</PageCopy>
    </I18nProvider>,
  );
const line = () => document.querySelector("p[data-phase], p")!;

describe("PhaseLine (F28a AC5)", () => {
  it.each([
    ["WARMUP", 300, "Warm-up · each bid puts the clock back to 5:00", false],
    ["HEATING", 180, "Heating · each bid puts the clock back to 3:00", false],
    ["HOT", 60, "Hot · each bid puts the clock back to 1:00", false],
    ["FINAL", 30, "Final · each bid puts the clock back to 0:30", true],
    ["LAST", 10, "Last call · each bid puts the clock back to 0:10", true],
  ] as const)("%s: its word and reset; red only for FINAL and LAST", (kind, resetS, text, red) => {
    renderCopy(<PhaseLine kind={kind} resetS={resetS} />);
    expect(line()).toHaveTextContent(text);
    expect(line().classList.contains("text-red-text")).toBe(red);
  });

  it("no kind (B26 not served): the reset clause alone, no word, no red", () => {
    renderCopy(<PhaseLine kind={null} resetS={60} />);
    expect(line()).toHaveTextContent(/^each bid puts the clock back to 1:00$/);
    expect(line().classList.contains("text-red-text")).toBe(false);
  });

  it("Amharic: Last call keeps the approved line", () => {
    renderCopy(<PhaseLine kind="LAST" resetS={10} />, "am");
    expect(line()).toHaveTextContent("የመጨረሻ ጥሪ · እያንዳንዱ ቢድ ሰዓቱን ወደ 0:10 ይመልሳል");
  });

  it("the kind: the snapshot's, else the drop's own at the same index, else none", () => {
    const withKind = { phases: [{ fromS: 0, resetS: 60, kind: "HOT" as const }] };
    // During a deploy a phase may come without `kind` (0.13.28): read like null.
    const missing = { phases: [{ fromS: 0, resetS: 60 }] } as unknown as Pick<Snapshot, "phases">;
    const unnamed = { phases: [{ fromS: 0, resetS: 60, kind: null }] };
    expect(phaseKindOf(withKind, 0)).toBe("HOT");
    expect(phaseKindOf(missing, 0, [{ kind: "FINAL" }])).toBe("FINAL");
    expect(phaseKindOf(missing, 0)).toBeNull();
    expect(phaseKindOf(unnamed, 0)).toBeNull(); // a 6–8-phase drop: no word
    expect(phaseKindOf(withKind, null)).toBeNull();
  });

  it("the word is the kind's, never the index's: a drop whose kinds don't follow the index (F46 AC 2)", () => {
    // Three phases, the last FINAL (the contract's order): V1's index names would call phase 2 "Hot" (review C1).
    const three = {
      phases: [
        { fromS: 0, resetS: 120, kind: "WARMUP" as const },
        { fromS: 600, resetS: 60, kind: "HEATING" as const },
        { fromS: 1200, resetS: 30, kind: "FINAL" as const },
      ],
    };
    expect(phaseKindOf(three, 2)).toBe("FINAL");
  });

  it("no word: the clause alone, its first letter capital by style (no new copy; review D1)", () => {
    renderCopy(<PhaseLine kind={null} resetS={60} />, "en");
    expect(line()).toHaveTextContent(/^each bid puts the clock back to 1:00$/);
    expect(line()).toHaveClass("first-letter:uppercase");
    expect(line()).not.toHaveAttribute("data-phase");
  });
});

describe("PhaseBanner (F28a AC5)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(Date.UTC(2026, 10, 27, 17, 0, 0));
  });
  afterEach(() => vi.useRealTimers());
  const soon = (resetS: number) => ({
    index: 3,
    at: new Date(Date.now() + 60_000).toISOString(),
    resetS,
  });

  it("before FINAL: the time to it and the next phase's reset, read once, gone after 3 s", async () => {
    const root = rootCopy(copy); // one provider for both renders: a re-render, not a remount
    const announcement = soon(30); // one announcement, as the socket sent it
    const banner = () => (
      <I18nProvider {...root} locale="en">
        <PageCopy copy={copy}>
          <PhaseBanner soon={announcement} nextKind="FINAL" serverOffsetMs={0} />
        </PageCopy>
      </I18nProvider>
    );
    const view = render(banner());
    const said = "Final phase in 1:00. The clock drops to 0:30.";
    expect(screen.getByText(said)).toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(1_500));
    view.rerender(banner()); // a re-render later (a new message in the room) reads the time it announced
    expect(screen.getByText(said)).toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(PHASE_BANNER_MS - 1_500));
    expect(screen.queryByText(said)).toBeNull();
  });

  it("before LAST: the same banner, Last call's reset", () => {
    renderCopy(<PhaseBanner soon={soon(10)} nextKind="LAST" serverOffsetMs={0} />);
    expect(
      screen.getByText("Last call phase in 1:00. The clock drops to 0:10."),
    ).toBeInTheDocument();
  });

  it("before any other phase, or a phase whose kind isn't known: no banner", () => {
    const { container: hot } = renderCopy(
      <PhaseBanner soon={soon(60)} nextKind="HOT" serverOffsetMs={0} />,
    );
    expect(hot.textContent).toBe("");
    const { container: unknown } = renderCopy(
      <PhaseBanner soon={soon(30)} nextKind={null} serverOffsetMs={0} />,
    );
    expect(unknown.textContent).toBe("");
  });

  it("the time on the server's clock: a phone 5 s behind still reads 1:00", () => {
    const at = new Date(Date.now() + 5_000 + 60_000).toISOString();
    renderCopy(
      <PhaseBanner soon={{ index: 3, at, resetS: 30 }} nextKind="FINAL" serverOffsetMs={5_000} />,
    );
    expect(screen.getByText("Final phase in 1:00. The clock drops to 0:30.")).toBeInTheDocument();
  });
});
