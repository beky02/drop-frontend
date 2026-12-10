// F110: the practice pages on desktop. From 1024 px each step draws the owner's Desktop row 7 in its lazy chunk: the
// step row (← Back, the bars, Skip), a lesson's title column beside the round (its outcomes, or the three people to pick
// from), Done's heading with the round's chips and two buttons beside "In a real drop", and the free round's stage card
// (the clock, the phase, who leads) beside the bid card and Last bids. The step's state lives above the layout (the
// quiz's pick, the round). Narrower, or with a failed desktop chunk, the phone page. On the app's real wiring and the
// mock API; every state on screen in e2e/desktop-practice.spec.ts.
import { setupMockServer } from "@drop/api/mocks/node";
import { I18nProvider } from "@drop/i18n";
import { ALL_NAMESPACES } from "@drop/i18n/testing";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../../lib/page-messages";
import { resetDesktopFailure } from "../../../shell/desktop-pages";
import { DESKTOP_QUERY } from "../../../shell/use-desktop";
import { openScreen } from "../../../test/screen";
import { PracticeRoom } from "../practice-room";
import { PracticeTour, type TourStep } from "../tour-screen";
import { PracticeSkeleton } from "./practice-skeleton";

/** While `on`, the desktop chunk throws as it renders: a chunk that failed (F94 D19). */
const boom = vi.hoisted(() => ({ on: false }));
vi.mock("./desktop-practice", async (importOriginal) => {
  const real = await importOriginal<typeof import("./desktop-practice")>();
  function DesktopPractice(props: Parameters<typeof real.DesktopPractice>[0]) {
    if (boom.on) throw new Error("the desktop chunk failed");
    return <real.DesktopPractice {...props} />;
  }
  return { ...real, DesktopPractice };
});

const replace = vi.fn();
vi.mock("next/navigation", () => ({
  usePathname: () => "/practice/",
  useRouter: () => ({ push: vi.fn(), replace, back: vi.fn(), prefetch: vi.fn() }),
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

const mock = setupMockServer();
// The desktop chunk, loaded up front: its first import is real time, which the fake clock can't wait for.
beforeAll(async () => {
  mock.listen();
  await import("./desktop-practice");
});
afterAll(() => mock.close());

let wide = true;
/** The layout hook's media-query listeners: `resize` tells them the width changed. */
const listeners = new Set<() => void>();
const resize = (to: "phone" | "desktop") => {
  wide = to === "desktop";
  act(() => listeners.forEach((listener) => listener()));
};
const native = window.matchMedia;
beforeEach(() => {
  boom.on = false;
  wide = true;
  listeners.clear();
  replace.mockReset();
  window.matchMedia = ((media: string) => ({
    get matches() {
      return media === DESKTOP_QUERY && wide;
    },
    media,
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
  })) as unknown as typeof window.matchMedia;
});
afterEach(() => {
  mock.reset();
  window.matchMedia = native;
  resetDesktopFailure();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const page = () => document.querySelector("[data-desktop-practice]");
const openStep = async (step: TourStep) => {
  const view = await openScreen((deps) => <PracticeTour step={step} api={deps.api} />, {
    insideTelebirr: false,
    copy: PAGE_MESSAGES.practice,
  });
  await screen.findByRole("main");
  return view;
};

describe("a lesson from 1024 px", () => {
  it("step 1: the step row, the title column with the clock note and Next, the round and its outcomes; no phone page", async () => {
    await openStep("watch");
    expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent(
      "The last bid before 0:00 wins.",
    );
    expect(page()).not.toBeNull();
    expect(screen.getAllByRole("main")).toHaveLength(1);
    expect(screen.getByRole("link", { name: "Back" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: "Skip" })).toHaveAttribute("href", "/practice/live/");
    expect(screen.getByText("Free practice · step 1 of 3")).toBeInTheDocument();
    expect(
      await screen.findByText(
        "In a real drop the clock starts at 5:00 and gets shorter as the drop goes on: 3:00, 1:00, 0:30, then 0:10.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("Nobody bids for 30 seconds. Dawit wins.")).toBeInTheDocument();
    expect(screen.getByText("The clock hit 0:00, so Dawit wins!")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Next: who wins?" })).toHaveAttribute(
      "href",
      "/practice/quiz/",
    );
  });

  it("step 2: the three people side by side; a wrong pick explains and shakes them, the right one doesn't", async () => {
    const animate = vi.fn();
    HTMLElement.prototype.animate = animate as unknown as HTMLElement["animate"];
    await openStep("quiz");
    await screen.findByText("Free practice · step 2 of 3");
    expect(page()).not.toBeNull();
    const people = screen.getByRole("group", { name: "Pick the winner." });
    fireEvent.click(within(people).getByRole("button", { name: "Hana" }));
    expect(screen.getByRole("status")).toHaveTextContent(/^Not quite\./);
    expect(animate).toHaveBeenCalledTimes(1);
    expect(animate.mock.contexts[0]).toBe(people); // the desktop's own group shakes
    fireEvent.click(within(people).getByRole("button", { name: "Meron" }));
    expect(screen.getByRole("status")).toHaveTextContent(
      "Right! Meron's bid was the last one before 0:00.",
    );
    expect(animate).toHaveBeenCalledTimes(1);
  });

  it("the quiz's pick survives a resize across 1024 px (its state above the layouts)", async () => {
    await openStep("quiz");
    await screen.findByText("Free practice · step 2 of 3");
    fireEvent.click(screen.getByRole("button", { name: "Meron" }));
    resize("phone");
    expect(page()).toBeNull();
    expect(screen.getByRole("button", { name: "Meron" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("status")).toHaveTextContent(/^Right!/);
    resize("desktop");
    expect(await screen.findByRole("button", { name: "Meron" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(page()).not.toBeNull();
  });
});

describe("Done from 1024 px", () => {
  it("opened bare: the heading alone (no chips) with the two buttons beside In a real drop; no Skip, no starter card", async () => {
    await openStep("done");
    expect(await screen.findByRole("heading", { level: 1, name: "You've got it!" })).toBeVisible();
    expect(page()).not.toBeNull();
    expect(screen.queryByText(/You won the practice round/)).toBeNull();
    expect(screen.getByRole("link", { name: "See real drops" })).toHaveAttribute("href", "/drops/");
    expect(screen.getByRole("link", { name: "Practice again" })).toHaveAttribute(
      "href",
      "/practice/live/",
    );
    const real = screen.getByRole("region", { name: "In a real drop" });
    expect(within(real).getAllByRole("listitem")).toHaveLength(4);
    expect(screen.queryByRole("link", { name: "Skip" })).toBeNull();
    expect(document.body.textContent).not.toMatch(/starter|ETB/i);
  });
});

describe("the free round from 1024 px", () => {
  const openRoom = async (seed: number) => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await openScreen(
      (deps) => <PracticeRoom seed={() => seed} api={deps.api} session={deps.session} />,
      { copy: PAGE_MESSAGES.practiceLive },
    );
    await screen.findByRole("dialog", { name: "Practice drop" });
    expect(page()).not.toBeNull();
  };
  const start = async () => {
    fireEvent.click(screen.getByRole("button", { name: "Start practice" }));
    await act(() => vi.advanceTimersByTimeAsync(1000));
  };

  it("signed in: the stage card labelled practice, the bid card's lines, Last bids with your own row and mask; at the end Done in place, then Practice again", async () => {
    await openRoom(2);
    expect(screen.getByText("Practice round · Samsung Galaxy A17")).toBeInTheDocument();
    expect(screen.getByText("PRACTICE")).toBeInTheDocument();
    expect(screen.getByText("Practice drop · no money, no prize")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Leave" })).toHaveAttribute("href", "/practice/quiz/");
    // Who's in it once the round starts (the intro's round has its own bots).
    expect(screen.queryByText(/practice bots/)).toBeNull();
    await start();
    expect(screen.getByText(/^You \+ \d practice bots$/)).toBeInTheDocument();
    expect(screen.getByRole("timer", { name: "Time left" })).toHaveTextContent("0:30");
    expect(screen.getByText("One tap, one bid. Nothing is charged.")).toBeInTheDocument();
    expect(screen.getByText("10 of 10 practice bids left · nothing charged")).toBeInTheDocument();
    expect(screen.getByText("Practice bids are free and don't count.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Bid · practice (free)" }));
    const last = screen.getByRole("region", { name: "Last bids" });
    const own = (await within(last).findByText("Selam_42")).closest("li")!;
    expect(own).toHaveAttribute("data-you");
    expect(within(own).getByText(/^\+251 9•• ••• \d{3}$/)).toBeInTheDocument();
    expect(document.querySelector("[data-leader]")).toHaveAttribute("data-leader", "you");
    expect(document.body.textContent).not.toMatch(/ETB|\+?251\s?9\d{8}/);
    await act(() => vi.advanceTimersByTimeAsync(31_000));
    // Done in the desktop page, in place: no page change, the heading focused, the round's chips.
    const heading = screen.getByRole("heading", { level: 1, name: "You've got it!" });
    expect(heading).toHaveFocus();
    expect(page()).not.toBeNull();
    expect(screen.getByText("You won the practice round with your 1st bid.")).toBeInTheDocument();
    for (const chip of ["1 bid", "ETB 0"]) expect(screen.getByText(chip)).toBeInTheDocument();
    expect(screen.getByText(/^3\d seconds$/)).toBeInTheDocument();
    expect(
      within(screen.getByRole("region", { name: "In a real drop" })).getAllByRole("listitem"),
    ).toHaveLength(4);
    expect(screen.queryByRole("button", { name: /Bid · practice|You're leading/ })).toBeNull();
    expect(replace).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("link", { name: "Practice again" }));
    expect(screen.getByRole("dialog", { name: "Practice drop" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "You've got it!" })).toBeNull();
    expect(replace).not.toHaveBeenCalled();
  });

  it("outbid (seed 3): the bot labelled practice bot as the leader and in Last bids", async () => {
    await openRoom(3);
    await start();
    fireEvent.click(screen.getByRole("button", { name: "Bid · practice (free)" }));
    await act(() => vi.advanceTimersByTimeAsync(6_000));
    const leader = document.querySelector<HTMLElement>("[data-leader]")!;
    expect(leader).toHaveAttribute("data-leader", "bot");
    expect(within(leader).getByText(/practice bot/)).toBeInTheDocument();
    const last = screen.getByRole("region", { name: "Last bids" });
    expect(within(last).getAllByText("practice bot").length).toBeGreaterThan(0);
  });
});

describe("narrower, or a failed chunk", () => {
  it("under 1024 px: the phone page, no desktop chunk", async () => {
    wide = false;
    await openStep("watch");
    expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent(
      "The last bid before 0:00 wins.",
    );
    expect(page()).toBeNull();
  });

  it("the desktop chunk fails: the phone page at every width, for the visit", async () => {
    boom.on = true;
    vi.spyOn(console, "error").mockImplementation(() => {});
    await openStep("watch");
    expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent(
      "The last bid before 0:00 wins.",
    );
    expect(page()).toBeNull();
    expect(screen.getByRole("main")).not.toHaveClass("lg:hidden");
  });
});

describe("the first-paint skeleton", () => {
  it.each([
    ["watch", "The last bid before 0:00 wins."],
    ["quiz", "Who wins?"],
    ["done", "You've got it!"],
    ["live", "Practice drop"],
  ] as const)("%s: the page's h1 for screen readers, the shapes hidden, busy", (step, title) => {
    render(
      <I18nProvider messages={ALL_NAMESPACES} locale="en">
        <PracticeSkeleton step={step} />
      </I18nProvider>,
    );
    const skeleton = document.querySelector("[data-desktop-skeleton=practice]")!;
    expect(skeleton).toHaveAttribute("aria-busy", "true");
    expect(within(skeleton as HTMLElement).getByRole("heading", { level: 1 })).toHaveTextContent(
      title,
    );
    expect(skeleton.querySelector("[aria-hidden=true]")).not.toBeNull();
  });
});
