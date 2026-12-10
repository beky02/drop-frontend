// F110 (F35 B3): the steps around the free round on the owner's row 13. The step bar (Back, the bars, Skip → the free
// round); the watched round's outcomes in the room's tones; the clock note from `/config`'s phases, the line without
// numbers when there is no answer (plan D1), the samples' reset the free round's own (D2); the quiz's two answers; Done
// with a round's figures (the free round draws it in place: practice-room.test.tsx, D3), a bot's win (D4), opened bare
// (the title alone), no starter card (D5), and "In a real drop". On the app's real wiring and the mock API; every state
// on screen in e2e/practice.spec.ts.
import { configQuery, type AppConfig } from "@drop/api";
import { setupMockServer } from "@drop/api/mocks/node";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../lib/page-messages";
import { openScreen } from "../../test/screen";
import { PhoneDone } from "./done-parts";
import { lessonTermsOf } from "./lesson-data";
import type { RoundResult } from "./practice-result";
import { PracticeTour, type TourStep } from "./tour-screen";

let search = new URLSearchParams();
vi.mock("next/navigation", () => ({
  usePathname: () => "/practice/",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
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

const mock = setupMockServer();
beforeAll(() => {
  mock.listen();
  // jsdom has no matchMedia: a phone, motion on (nothing matches).
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
});
beforeEach(() => {
  search = new URLSearchParams();
});
afterEach(() => {
  mock.reset();
  vi.restoreAllMocks();
});
afterAll(() => mock.close());

type Options = Parameters<typeof openScreen>[1];
const open = (step: TourStep, options: Options = {}) =>
  openScreen((deps) => <PracticeTour step={step} api={deps.api} />, {
    insideTelebirr: false,
    copy: PAGE_MESSAGES.practice,
    ...options,
  });
/** Done with a round, as the free round draws it at its end (no `onAgain`: Practice again is the round's page). */
const openDone = (result: RoundResult) =>
  openScreen(() => <PhoneDone model={{ terms: lessonTermsOf(null), result }} hidden={false} />, {
    insideTelebirr: false,
    copy: PAGE_MESSAGES.practice,
  });
/** `/config` never answers: the steps have no default drop (offline, or before it answers). */
const noConfig: Options = {
  delay: (path) =>
    path === "/config" ? Promise.reject(new TypeError("Failed to fetch")) : undefined,
  prepare: (client) => client.setDefaultOptions({ queries: { retry: false } }),
};
/** The board's sample schedule (1:00 down to 0:10), as `/config` might serve it: held before the page reads it. */
const BOARD_PHASES = [
  { fromS: 0, resetS: 60, kind: "WARMUP" },
  { fromS: 1200, resetS: 45, kind: "HEATING" },
  { fromS: 2100, resetS: 30, kind: "HOT" },
  { fromS: 2700, resetS: 20, kind: "FINAL" },
  { fromS: 3600, resetS: 10, kind: "LAST" },
] as const;

const WRONG = "Not quite. Meron bid after them, so Meron's bid was the last one before 0:00.";
const RIGHT = "Right! Meron's bid was the last one before 0:00.";

describe("the step bar", () => {
  it("step 1: Back goes Home, the first of three bars filled, Skip goes to the free round", async () => {
    await open("watch");
    expect(screen.getByText("Free practice · step 1 of 3")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: "Skip" })).toHaveAttribute("href", "/practice/live/");
    expect(screen.getByRole("link", { name: "Next: who wins?" })).toHaveAttribute(
      "href",
      "/practice/quiz/",
    );
  });

  it("step 2: Back goes to step 1, Next to the free round; Done has no Skip (its room kept, hidden)", async () => {
    const quiz = await open("quiz");
    expect(screen.getByText("Free practice · step 2 of 3")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back" })).toHaveAttribute("href", "/practice/");
    expect(screen.getByRole("link", { name: "Next: play a free round" })).toHaveAttribute(
      "href",
      "/practice/live/",
    );
    quiz.view.unmount();
    await open("done");
    expect(screen.queryByRole("link", { name: "Skip" })).toBeNull();
    expect(screen.getByRole("link", { name: "Back" })).toHaveAttribute("href", "/");
  });
});

describe("step 1: the watched round", () => {
  it("each outcome in the room's own tone: outbid red, the last bid green, the win amber and bold", async () => {
    await open("watch");
    const row = (text: string) => screen.getByText(text).closest("li")!;
    expect(row("Abebe and Sara were outbid.").querySelector("span")).toHaveClass("bg-red-tint");
    expect(row("Dawit's bid was the last one.").querySelector("span")).toHaveClass("bg-green-tint");
    const won = row("The clock hit 0:00, so Dawit wins!");
    expect(won.querySelector("span")).toHaveClass("bg-yellow-tint");
    expect(won).toHaveClass("font-extrabold");
  });

  it("the note and the samples read /config's phases: its resets, and the round's own (Final's) in the samples", async () => {
    const { client, api } = await open("watch", {
      delay: (path) => (path === "/config" ? new Promise(() => {}) : undefined),
    });
    client.setQueryData(configQuery(api).queryKey, {
      defaultDrop: { phases: BOARD_PHASES, ladderSantim: [100], entryFeeSantim: 500 },
    } as unknown as AppConfig);
    expect(
      await screen.findByText(
        "In a real drop the clock starts at 1:00 and gets shorter as the drop goes on: 0:45, 0:30, 0:20, then 0:10.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText("3 people bid · each bid puts the clock back to 0:20"),
    ).toBeInTheDocument();
    expect(screen.getByText("Nobody bids for 20 seconds. Dawit wins.")).toBeInTheDocument();
    expect(screen.getAllByText("0:20")).toHaveLength(3); // where each sample bid puts the clock
  });

  it("the mock's /config (the contract's five phases): 5:00 down to 0:10, the samples at Final's 0:30", async () => {
    await open("watch");
    expect(
      await screen.findByText(
        "In a real drop the clock starts at 5:00 and gets shorter as the drop goes on: 3:00, 1:00, 0:30, then 0:10.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("Nobody bids for 30 seconds. Dawit wins.")).toBeInTheDocument();
  });

  it("no answer from /config: the note without numbers (never the bundled schedule's)", async () => {
    const { sent } = await open("watch", noConfig);
    await waitFor(() => expect(sent.some((request) => request.path === "/config")).toBe(true));
    expect(
      await screen.findByText("In a real drop the clock gets shorter as the drop goes on."),
    ).toBeInTheDocument();
    expect(screen.queryByText(/clock starts at/)).toBeNull();
  });

  it("in Amharic: the resets joined by the board's ፣", async () => {
    await open("watch", { locale: "am", copy: PAGE_MESSAGES.practice });
    expect(await screen.findByText(/3:00፣ 1:00፣ 0:30፣ ከዚያ 0:10።$/)).toBeInTheDocument();
  });
});

describe("step 2: the quiz", () => {
  it("a wrong tap explains why and shakes the three (motion on); the right tap shows the ✓ line instead", async () => {
    const animate = vi.fn();
    HTMLElement.prototype.animate = animate as unknown as HTMLElement["animate"];
    await open("quiz");
    const people = screen.getByRole("group", { name: "Pick the winner." });
    fireEvent.click(within(people).getByRole("button", { name: "Hana" }));
    expect(screen.getByRole("status")).toHaveTextContent(WRONG);
    expect(within(people).getByRole("button", { name: "Hana" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(animate).toHaveBeenCalledTimes(1);
    fireEvent.click(within(people).getByRole("button", { name: "Meron" }));
    expect(screen.getByRole("status")).toHaveTextContent(RIGHT);
    expect(screen.queryByText(WRONG)).toBeNull();
    expect(animate).toHaveBeenCalledTimes(1); // the right answer doesn't shake
  });

  it("before a pick the answer's region is there and empty (read out when it fills)", async () => {
    await open("quiz");
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });
});

describe("Done: after the free round", () => {
  it("a win: You've got it!, the bid it won with, the round's chips; See real drops and Practice again; no starter card", async () => {
    await openDone({ won: true, bids: 6, seconds: 72 });
    expect(screen.getByRole("heading", { level: 1, name: "You've got it!" })).toBeInTheDocument();
    expect(screen.getByText("You won the practice round with your 6th bid.")).toBeInTheDocument();
    const chips = screen.getAllByRole("listitem").map((chip) => chip.textContent);
    expect(chips.slice(0, 3)).toEqual(["6 bids", "ETB 0", "1 minute"]);
    expect(screen.getByRole("link", { name: "See real drops" })).toHaveAttribute("href", "/drops/");
    expect(screen.getByRole("link", { name: "Practice again" })).toHaveAttribute(
      "href",
      "/practice/live/",
    );
    // The starter drop stays parked (spec 4): no card, no price but the round's ETB 0.
    expect(document.body.textContent).not.toMatch(/starter|ETB [1-9]/i);
  });

  it("a bot's win: F35's lines, the clock in place of the check; under a minute in seconds", async () => {
    await openDone({ won: false, bids: 3, seconds: 40 });
    expect(
      screen.getByRole("heading", { level: 1, name: "A bot won this one" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "A bot's bid was the last one when the clock hit zero. Bid after the bots to win.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/You won/)).toBeNull();
    const chips = screen.getAllByRole("listitem").map((chip) => chip.textContent);
    expect(chips.slice(0, 3)).toEqual(["3 bids", "ETB 0", "40 seconds"]);
  });

  it("/practice/done opened bare: the title alone, no chips, no amount; figures in its URL are never read", async () => {
    search = new URLSearchParams("r=lost&bids=6&s=72"); // a hand-made URL: Done's figures come only from the round
    await open("done");
    expect(screen.getByRole("heading", { level: 1, name: "You've got it!" })).toBeInTheDocument();
    expect(screen.queryByText(/You won the practice round|A bot won/)).toBeNull();
    expect(document.body.textContent).not.toMatch(/ETB/);
  });

  it("In a real drop: How it works' facts, the clock's from /config's first reset; the line without it when there's no answer", async () => {
    const held = await open("done");
    expect(await screen.findByRole("heading", { name: "In a real drop" })).toBeInTheDocument();
    for (const fact of [
      "The entry fee is paid when you join and isn't refunded.",
      "Bid prices depend on the product. You see them before you join.",
      "Every drop shows the most it can cost you.",
    ])
      expect(screen.getByText(fact)).toBeInTheDocument();
    expect(
      await screen.findByText(
        "The clock starts at 5:00 and gets shorter. The last bid at 0:00 wins.",
      ),
    ).toBeInTheDocument();
    held.view.unmount();
    await open("done", noConfig);
    expect(
      await screen.findByText(
        "The clock gets shorter as the drop goes on. The last bid at 0:00 wins.",
      ),
    ).toBeInTheDocument();
  });
});
