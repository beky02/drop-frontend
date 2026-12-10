// F110 (F35 AC 2 and AC 4): the free round on the owner's row 13, played on a fake clock with fixed seeds (seed 2:
// nobody answers your first bid, you win; seed 3: a bot outbids you after about 5 s and wins). The round's header and
// band, who leads, the last bids (the user's own row "{handle} (you)" with their own mask when signed in, "You" with no
// line for a guest: rule 9, plan D7), the bottom bar's lines and the free button; at the round's end the page draws
// Done in place with its figures, no page change (plan D3: it plays offline to its end), and Practice again starts
// over there. No money in the round, no request, no socket (rule 6). Every state on screen in e2e/practice.spec.ts.
import { configQuery, type AppConfig } from "@drop/api";
import { setupMockServer } from "@drop/api/mocks/node";
import { act, fireEvent, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../lib/page-messages";
import { readJson, writeJson } from "../../state/storage";
import { openScreen } from "../../test/screen";
import { PRACTICE_DONE_KEY } from "./practice-done";
import { PracticeRoom } from "./practice-room";

const navigation = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/practice/live/",
  useRouter: () => ({
    push: navigation.push,
    replace: navigation.replace,
    back: vi.fn(),
    prefetch: vi.fn(),
  }),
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

// The mock API: signing in through the mock telebirr bridge, and `/me` for the own row.
const mock = setupMockServer();
beforeAll(() => mock.listen());
afterAll(() => mock.close());
beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  navigation.push.mockReset();
  navigation.replace.mockReset();
});
afterEach(() => {
  mock.reset();
  vi.useRealTimers();
  // A failing test never leaks its stubs (the fetch spy, the WebSocket stub) into the next.
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** A guest by default (outside telebirr, no session); `signedIn`: through the mock telebirr bridge. */
const open = (seed: number, { locale = "en", signedIn = false } = {}) =>
  openScreen((deps) => <PracticeRoom seed={() => seed} api={deps.api} session={deps.session} />, {
    insideTelebirr: signedIn,
    copy: PAGE_MESSAGES.practiceLive,
    locale: locale as "en" | "am",
  });
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const bidButton = () => screen.getByRole("button", { name: "Bid · practice (free)" });
const start = async () => {
  fireEvent.click(screen.getByRole("button", { name: "Start practice" }));
  await wait(1000);
};
const lastBids = () => screen.getByRole("region", { name: "Last bids" });

/** Done, drawn in place: its heading (focused: the round's end is read out), its chips, and no page change. */
function expectDone(title: string, bids: string) {
  const heading = screen.getByRole("heading", { level: 1, name: title });
  expect(heading).toHaveFocus();
  const chips = screen.getAllByRole("listitem").map((chip) => chip.textContent);
  expect(chips.slice(0, 2)).toEqual([bids, "ETB 0"]);
  expect(chips[2]).toMatch(/^\d+ seconds$/);
  expect(screen.queryByRole("button", { name: /Bid · practice|You're leading/ })).toBeNull();
  expect(navigation.replace).not.toHaveBeenCalled();
  expect(navigation.push).not.toHaveBeenCalled();
  return chips;
}

/** AC 4: nothing about money is on screen, ever, and the band always is. */
function expectNoMoney() {
  expect(screen.getByText("Practice drop · no money, no prize")).toBeInTheDocument();
  expect(document.body.textContent).not.toMatch(/ETB|ብር|santim/i);
  expect(screen.queryByText(/top up|balance|spent|limit/i)).toBeNull();
  expect(document.querySelector('a[href^="/me/wallet"], a[href^="/me/limits"]')).toBeNull();
}

describe("the free round (F35 B3b, F110 row 13)", () => {
  it("A5Intro: the sheet's three facts and Start practice over the round's header and band; no money anywhere (AC 4)", async () => {
    await open(2);
    const sheet = screen.getByRole("dialog", { name: "Practice drop" });
    expect(within(sheet).getByText(/^Bots bid here and nothing is charged\./)).toBeInTheDocument();
    for (const fact of ["No entry fee", "No real prize", "Same rules as a real drop"])
      expect(within(sheet).getByText(fact)).toBeInTheDocument();
    expect(within(sheet).getByRole("link", { name: "Not now" })).toHaveAttribute("href", "/");
    expect(screen.getByText("Practice round · Samsung Galaxy A17")).toBeInTheDocument();
    expect(screen.getByText("PRACTICE")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Leave" })).toHaveAttribute("href", "/practice/quiz/");
    expectNoMoney();
  });

  it("a guest: the bar's lines, your bid leads at once (You, no line), the clock runs out and Done shows in place (seed 2); Practice again starts over", async () => {
    writeJson(PRACTICE_DONE_KEY, false);
    await open(2);
    await start();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText("One tap, one bid. Nothing is charged.")).toBeInTheDocument();
    expect(screen.getByText("10 of 10 practice bids left · nothing charged")).toBeInTheDocument();
    expect(screen.getByText("Practice bids are free and don't count.")).toBeInTheDocument();
    fireEvent.click(bidButton());
    expect(screen.getByRole("button", { name: "You're leading" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    expect(screen.getByText("9 of 10 practice bids left · nothing charged")).toBeInTheDocument();
    expect(screen.queryByText("One tap, one bid. Nothing is charged.")).toBeNull(); // not while leading
    const own = within(lastBids())
      .getAllByRole("listitem")
      .find((row) => row.hasAttribute("data-you"))!;
    // "You": no handle, no "(you)", no line under it (a guest has no number to show).
    expect(within(own).getByText("You")).toBeInTheDocument();
    expect(own.textContent).not.toMatch(/\(you\)|•|\+251/);
    expect(own).toHaveClass("bg-indigo-tint");
    expect(document.querySelector("[data-leader]")).toHaveAttribute("data-leader", "you");
    expectNoMoney();
    await wait(31_000);
    const chips = expectDone("You've got it!", "1 bid");
    expect(Number(chips[2]!.split(" ")[0])).toBeGreaterThanOrEqual(30);
    expect(Number(chips[2]!.split(" ")[0])).toBeLessThanOrEqual(33);
    // A round finished on this phone: Home's Get started ticks its practice step (the owner, 29 Nov 2026; F36).
    expect(readJson(PRACTICE_DONE_KEY, (value) => value, null)).toBe(true);
    await wait(5_000);
    expect(screen.getByRole("heading", { level: 1, name: "You've got it!" })).toBeInTheDocument();
    // Practice again: a new round with its intro, here (no page change, so Back still leaves the rounds).
    const again = screen.getByRole("link", { name: "Practice again" });
    expect(again).toHaveAttribute("href", "/practice/live/");
    fireEvent.click(again);
    expect(screen.getByRole("dialog", { name: "Practice drop" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "You've got it!" })).toBeNull();
    expect(navigation.replace).not.toHaveBeenCalled();
    expect(navigation.push).not.toHaveBeenCalled();
  });

  it("signed in: your own row and the leader are '{handle} (you)' with your own mask, never a full number (rule 9)", async () => {
    await open(2, { signedIn: true });
    await start();
    fireEvent.click(bidButton());
    const own = await within(lastBids()).findByText("Selam_42");
    const row = own.closest("li")!;
    expect(row).toHaveAttribute("data-you");
    expect(within(row).getByText("(you)")).toBeInTheDocument();
    expect(within(row).getByText(/^\+251 9•• ••• \d{3}$/)).toBeInTheDocument();
    const leader = document.querySelector<HTMLElement>("[data-leader]")!;
    expect(within(leader).getByText("Selam_42")).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/\+?251\s?9\d{8}|09\d{8}/);
  });

  it("outbid by a bot (seed 3): the bot leads, labelled; read out at once; the free button again; the bot's win shows Done lost in place", async () => {
    await open(3);
    await start();
    fireEvent.click(bidButton());
    await wait(6_000);
    const leader = document.querySelector<HTMLElement>("[data-leader]")!;
    expect(leader).toHaveAttribute("data-leader", "bot");
    expect(within(leader).getByText("practice bot")).toBeInTheDocument();
    const bot = within(leader).getByText(/^Bot_\d$/).textContent!;
    expect(screen.getByText(`You've been outbid by ${bot}`)).toHaveAttribute(
      "aria-live",
      "assertive",
    );
    expect(bidButton()).not.toHaveAttribute("aria-disabled");
    expect(within(lastBids()).getAllByText("practice bot").length).toBeGreaterThan(0);
    // A bot is never a person whose number is hidden (rule 9's line is for people only).
    expect(screen.queryByText(/number hidden/i)).toBeNull();
    expectNoMoney();
    await wait(60_000);
    expectDone("A bot won this one", "1 bid");
  });

  it("the clock: Final's 0:30 at once after Start and after a tap between two ticks; pink with red digits (§2.5)", async () => {
    await open(2);
    await wait(130); // off the 250 ms tick: the tap is ahead of the ticker's last time
    fireEvent.click(screen.getByRole("button", { name: "Start practice" }));
    const timer = screen.getByRole("timer", { name: "Time left" });
    expect(timer).toHaveTextContent("0:30");
    expect(timer).toHaveAttribute("data-final");
    expect(timer).toHaveClass("bg-red-tint", "text-red-text");
    expect(screen.getByText("Final · each bid puts the clock back to 0:30")).toHaveClass(
      "text-red-text",
    );
    await wait(1_130);
    fireEvent.click(bidButton());
    expect(screen.getByRole("timer")).toHaveTextContent("0:30");
  });

  it("with /config held (never asked for): its ladder's length in the round; no amount on screen", async () => {
    const view = await open(2);
    view.client.setQueryData(configQuery(view.api).queryKey, {
      defaultDrop: {
        entryFeeSantim: 1000,
        ladderSantim: [200, 300, 4000],
        phases: [
          { fromS: 0, resetS: 300, kind: "WARMUP" },
          { fromS: 2700, resetS: 30, kind: "FINAL" },
        ],
        maxSpendSantim: 5500,
      },
    } as unknown as AppConfig);
    await start();
    expect(screen.getByText("3 of 3 practice bids left · nothing charged")).toBeInTheDocument();
    fireEvent.click(bidButton());
    expectNoMoney();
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
    // Done in place, its "In a real drop" from what the app holds: still nothing sent.
    expect(screen.getByRole("heading", { name: "In a real drop" })).toBeInTheDocument();
    expect(navigation.replace).not.toHaveBeenCalled();
    expect(sent.slice(before)).toEqual([]);
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(sockets).not.toHaveBeenCalled();
  });

  it("in Amharic: the board's lines, the bot labelled", async () => {
    await open(3, { locale: "am" });
    expect(screen.getByText("የልምምድ ጨረታ · ገንዘብም ሽልማትም የለም")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "ልምምዱን ጀምር" }));
    await wait(1000);
    fireEvent.click(screen.getByRole("button", { name: "ይጫረቱ · ልምምድ (ነፃ)" }));
    await wait(6_000);
    expect(screen.getAllByText("የልምምድ ቦት").length).toBeGreaterThan(0);
  });
});
