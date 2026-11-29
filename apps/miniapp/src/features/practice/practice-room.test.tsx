// F35 AC 2 and AC 4: the practice room on the live room's pieces, played on a fake clock with fixed seeds (seed 2:
// nobody answers your first bid, you win; seed 3: a bot outbids you after about 5 s and wins).
import { act, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../lib/page-messages";
import { openScreen } from "../../test/screen";
import { configQuery, type AppConfig } from "@drop/api";
import { readJson, writeJson } from "../../state/storage";
import { PRACTICE_DONE_KEY } from "./practice-done";
import { PracticeRoom } from "./practice-room";
import { FALLBACK_TERMS } from "./practice-terms";

const navigation = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/practice/live/",
  useRouter: () => ({ push: navigation.push, replace: vi.fn() }),
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  navigation.push.mockReset();
});
afterEach(() => {
  vi.useRealTimers();
  // A failing test never leaks its stubs (the fetch spy, the WebSocket stub) into the next.
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const open = (seed: number, locale: "en" | "am" = "en") =>
  openScreen(() => <PracticeRoom seed={() => seed} />, {
    insideTelebirr: false,
    copy: PAGE_MESSAGES.practiceLive,
    locale,
  });
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const bidButton = () => screen.getByRole("button", { name: "Bid · practice" });
const start = async () => {
  fireEvent.click(screen.getByRole("button", { name: "Start practice" }));
  await wait(1000);
};

/** AC 4: nothing about money is on screen, ever, and the banner always is. */
function expectNoMoney() {
  expect(screen.getByText("Practice drop · no money, no prize")).toBeInTheDocument();
  expect(document.body.textContent).not.toMatch(/ETB|ብር|santim/i);
  expect(screen.queryByText(/top up|balance|spent|limit/i)).toBeNull();
  expect(document.querySelector('a[href^="/me/wallet"], a[href^="/me/limits"]')).toBeNull();
}

describe("the practice room (F35 B3b)", () => {
  it("A5Intro: the sheet's three facts and Start practice over the room; no money anywhere (AC 4)", async () => {
    await open(2);
    const sheet = screen.getByRole("dialog", { name: "Practice drop" });
    expect(within(sheet).getByText(/^Bots bid here and nothing is charged\./)).toBeInTheDocument();
    for (const fact of ["No entry fee", "No real prize", "Same rules as a real drop"])
      expect(within(sheet).getByText(fact)).toBeInTheDocument();
    expect(within(sheet).getByRole("link", { name: "Not now" })).toHaveAttribute("href", "/");
    expect(screen.getByText("Practice · bots are bidding")).toBeInTheDocument();
    expectNoMoney();
  });

  it("your bid leads at once (no server to wait for), then the clock runs out and you win (seed 2)", async () => {
    writeJson(PRACTICE_DONE_KEY, false);
    await open(2);
    await start();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText("Try a bid. Nothing is charged.")).toBeInTheDocument();
    expect(screen.getByText("10 of 10 bids left · nothing is charged")).toBeInTheDocument();
    expect(screen.getByText("Practice bids are free and don't count")).toBeInTheDocument();
    fireEvent.click(bidButton());
    expect(screen.getByRole("button", { name: "You're leading" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    expect(screen.getByText("If nobody bids before 0:00, you win.")).toBeInTheDocument();
    expect(screen.getByText("9 of 10 bids left · nothing is charged")).toBeInTheDocument();
    expect(screen.queryByText("Try a bid. Nothing is charged.")).toBeNull(); // not while leading
    const [feed] = screen.getAllByRole("region", { name: "Latest bids" });
    expect(within(feed!).getAllByText("You").length).toBeGreaterThan(0);
    expect(within(feed!).queryByText("(you)")).toBeNull();
    expectNoMoney();
    await wait(31_000);
    expect(
      await screen.findByRole("heading", { level: 1, name: "You won the practice!" }),
    ).toHaveFocus();
    // A round finished on this phone: Home's Get started ticks its practice step (the owner, 29 Nov 2026; F36).
    expect(readJson(PRACTICE_DONE_KEY, (value) => value, null)).toBe(true);
    expect(screen.getByRole("link", { name: "See real drops" })).toHaveAttribute("href", "/drops/");
    // No `/config` held here: no real-drop rows (never a bundled amount).
    expect(screen.queryByText("Entry fee in real drops")).toBeNull();
    expect(document.body.textContent).not.toMatch(/ETB/);
    fireEvent.click(screen.getByRole("button", { name: "Practice again" }));
    expect(bidButton()).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).toBeNull(); // the new round starts at once
  });

  it("outbid by a bot (seed 3): the amber line, Bid · practice again, the bot labelled; it wins if you stop", async () => {
    await open(3);
    await start();
    fireEvent.click(bidButton());
    await wait(6_000);
    expect(screen.getByText("You were outbid. Bid back to lead.")).toBeInTheDocument();
    expect(bidButton()).toBeInTheDocument();
    const [feed] = screen.getAllByRole("region", { name: "Latest bids" });
    expect(within(feed!).getAllByText("Practice bot").length).toBeGreaterThan(0);
    // A bot is never a person whose number is hidden (rule 9's line is for people only).
    expect(screen.queryByText(/number hidden/i)).toBeNull();
    expectNoMoney();
    await wait(60_000);
    expect(screen.queryByText("You won the practice!")).toBeNull();
    expect(screen.getByRole("heading", { level: 1, name: "A bot won this one" })).toHaveFocus();
    expect(
      screen.getByText(
        "A bot's bid was the last one when the clock hit zero. Bid after the bots to win.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "See real drops" })).toBeInTheDocument();
  });

  it("with /config held (never asked for): its ladder's length in the round, its terms in the result's rows; the room shows no amount", async () => {
    const view = await open(2);
    const defaultDrop = {
      entryFeeSantim: 1000,
      ladderSantim: [200, 300, 4000],
      phases: FALLBACK_TERMS.phases,
      maxSpendSantim: 5500,
    };
    view.client.setQueryData(configQuery(view.api).queryKey, {
      defaultDrop,
    } as unknown as AppConfig);
    await start();
    expect(screen.getByText("3 of 3 bids left · nothing is charged")).toBeInTheDocument();
    fireEvent.click(bidButton());
    expectNoMoney();
    await wait(31_000);
    await screen.findByRole("heading", { level: 1, name: "You won the practice!" });
    const amount = (label: string) =>
      screen.getByText(label).nextElementSibling?.textContent?.replace(/\s/g, " ");
    expect(amount("Entry fee in real drops")).toBe("ETB 10");
    expect(amount("Each bid")).toBe("ETB 2–40");
    expect(amount("Most a drop can cost")).toBe("ETB 55");
  });

  it("a tap between two ticks: the clock reads the phase's 0:30 and Final at once, after Start and after a bid", async () => {
    await open(2);
    await wait(130); // off the 250 ms tick: the tap is ahead of the ticker's last time
    fireEvent.click(screen.getByRole("button", { name: "Start practice" }));
    expect(screen.getByRole("timer")).toHaveTextContent("0:30");
    expect(screen.getByText("Final · each bid puts the clock back to 0:30")).toBeInTheDocument();
    await wait(1_130);
    fireEvent.click(bidButton());
    expect(screen.getByRole("timer")).toHaveTextContent("0:30");
  });

  it("opens no socket and sends no request, start to end (AC 2)", async () => {
    const sockets = vi.fn();
    vi.stubGlobal("WebSocket", sockets);
    const { sent } = await open(3);
    const before = sent.length;
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    await start();
    fireEvent.click(bidButton());
    await wait(6_000);
    fireEvent.click(bidButton());
    await wait(90_000);
    fireEvent.click(screen.getByRole("button", { name: "Practice again" }));
    await wait(2_000);
    expect(sent.slice(before)).toEqual([]);
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(sockets).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it("in Amharic: the handoff's lines, the bot labelled", async () => {
    await open(3, "am");
    expect(screen.getByText("የልምምድ ጨረታ · ገንዘብም ሽልማትም የለም")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "ልምምዱን ጀምር" }));
    await wait(1000);
    fireEvent.click(screen.getByRole("button", { name: "ይጫረቱ · ልምምድ" }));
    await wait(6_000);
    expect(screen.getAllByText("የልምምድ ቦት").length).toBeGreaterThan(0);
  });
});
