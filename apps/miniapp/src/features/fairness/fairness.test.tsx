// I2 Fairness, the new mix (F101; F34b): the pledge, how the winner is decided, every bid on record (the 3 latest
// finished drops with their bid logs, AC4), the rules that protect you (Limits only with safer play, AC3), and the daily
// verification code: the latest day that can be published (yesterday in Addis, the owner, 29 Nov 2026), read only once
// "For experts" opens, then found (the root, named by its day), not out yet, or failed with Try again. Fake timers
// throughout (BACKLOG's latch-sleep row); the mock hashes a day's root with WebCrypto, which runs on real time, so a
// found root is awaited with `vi.waitFor`.
import { FIXTURE_IDS, createMockApi } from "@drop/api/mocks";
import type { Locale } from "@drop/i18n";
import { FAKE_LIVE_URL, createFakeLive, type FakeLive } from "@drop/live/testing";
import { act, fireEvent, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../lib/page-messages";
import { renderLiveRoom } from "../../test/live-room";
import { FairnessScreen } from "./fairness-screen";

vi.mock("next/navigation", () => ({
  usePathname: () => "/fairness/",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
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

type Mock = ReturnType<typeof createMockApi>;
let fake: FakeLive;
const run = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => {
  window.sessionStorage.clear();
  vi.useFakeTimers();
  // 28 Nov, 12:00 in Addis: the latest day that can be published is 27 Nov.
  vi.setSystemTime(Date.UTC(2026, 10, 28, 9, 0, 0));
  fake = createFakeLive();
});
afterEach(() => vi.useRealTimers());

async function open(prepare: (mock: Mock) => void = () => {}, locale: Locale = "en") {
  const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
  prepare(mock);
  const room = await renderLiveRoom(fake, {
    locale,
    mock,
    mocked: true,
    copy: PAGE_MESSAGES.fairness,
    route: (deps) => <FairnessScreen api={deps.api} />,
  });
  await run(300);
  return { ...room, mock };
}

const dailyReads = (mock: Mock) =>
  mock.log.filter((entry) => entry.op === "GET /public/hash/daily/{date}");
const experts = () =>
  screen.getByRole("button", { name: "For experts: the daily verification code" });

const rows = () =>
  [...document.querySelectorAll<HTMLElement>("[data-recent-row]")].map((row) => {
    const link = row.querySelector("a")!;
    return [
      row.dataset.recentRow,
      row.querySelector("span")!.textContent,
      link.textContent,
      link.getAttribute("href"),
      document.getElementById(link.getAttribute("aria-describedby")!)!.textContent,
    ];
  });
const rules = () =>
  [...document.querySelectorAll<HTMLElement>("[data-rule]")].map((rule) => rule.dataset.rule);
const code = (mock: Mock, id: string) => mock.db.drops[id]!.code;
const prize = (mock: Mock, id: string) => mock.db.drops[id]!.product.name;
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

describe("I2 Fairness, the new mix (F101)", () => {
  it("the intro, the pledge, the three points; the paper page, back + title, How it works ›", async () => {
    await open();
    expect(screen.getByRole("heading", { level: 1, name: "Fairness" })).toBeInTheDocument();
    // The paper page, hidden from 1024 px (CSS, before the width is known): two classes (F99 S1).
    expect(screen.getByRole("heading", { level: 1 }).closest(".min-h-dvh")).toHaveClass(
      "bg-paper",
      "lg:hidden",
    );
    expect(
      screen.getByText(
        "DROP only works if you can trust it. These are the rules we hold ourselves to.",
      ),
    ).toBeInTheDocument();
    // The approved pledge (no staff-blocking claim: the spec's Decided).
    expect(screen.getByRole("region", { name: "No house bidding" })).toHaveTextContent(
      "DROP and its staff never bid in our own drops. No bots in real drops.",
    );
    const steps = screen.getByRole("region", { name: "How the winner is decided" });
    expect(steps).toHaveTextContent("Our server keeps the clock, not your phone.");
    expect(steps).toHaveTextContent("The last bid that reaches us before zero wins.");
    expect(steps).toHaveTextContent("A bid that arrives late is never charged.");
    expect(screen.getByRole("link", { name: "How it works" })).toHaveAttribute(
      "href",
      "/how-it-works/",
    );
  });

  it("every bid on record: the 3 latest finished drops, each with its bid log; the cancelled one all refunded (AC4)", async () => {
    const page = await open();
    const { mock } = page;
    // The results page, newest first: nobody bid (left out), cancelled, won 2 days ago, won 3 days ago (Addis days).
    expect(rows()).toEqual([
      [
        "cancelled",
        `${prize(mock, FIXTURE_IDS.cancelled)} · cancelled · all refunded`,
        "Bid log",
        `/drop/bids/?code=${code(mock, FIXTURE_IDS.cancelled)}`,
        prize(mock, FIXTURE_IDS.cancelled),
      ],
      [
        "won",
        `${prize(mock, FIXTURE_IDS.lost)} · won by Abel_77 · Nov 26`,
        "Bid log",
        `/drop/bids/?code=${code(mock, FIXTURE_IDS.lost)}`,
        prize(mock, FIXTURE_IDS.lost),
      ],
      [
        "won",
        `${prize(mock, FIXTURE_IDS.won)} · won by Selam_42 · Nov 25`,
        "Bid log",
        `/drop/bids/?code=${code(mock, FIXTURE_IDS.won)}`,
        prize(mock, FIXTURE_IDS.won),
      ],
    ]);
    // One read: the first page, no cursor, without the token.
    expect(
      mock.log
        .filter((entry) => entry.op === "GET /drops")
        .map((entry) => [entry.query, entry.authenticated]),
    ).toEqual([[{ status: "results" }, false]]);
  });

  it("a drop that ended today or yesterday says so (Addis days)", async () => {
    await open((mock) => {
      mock.db.drops[FIXTURE_IDS.lost]!.deadlineAt = new Date(Date.now() - HOUR).toISOString();
      mock.db.drops[FIXTURE_IDS.won]!.deadlineAt = new Date(Date.now() - DAY).toISOString();
    });
    const metas = rows().map((row) => row[1]);
    expect(metas[1]).toMatch(/won by Abel_77 · today$/);
    expect(metas[2]).toMatch(/won by Selam_42 · yesterday$/);
  });

  it("in am: the board's words, the day in the Ethiopian calendar", async () => {
    await open(() => {}, "am");
    const metas = rows().map((row) => [row[1], row[2]]);
    expect(metas[0]![0]).toMatch(/ · ተሰርዟል · ሁሉም ተመልሷል$/);
    expect(metas[1]![0]).toMatch(/ · አሸናፊ Abel_77 · \S+ 17$/); // 26 Nov is Hidar 17
    expect(metas.map((meta) => meta[1])).toEqual(["መዝገብ", "መዝገብ", "መዝገብ"]);
  });

  it("nothing finished to list: today's See recent drops › to Winners instead", async () => {
    await open((mock) => {
      for (const id of [FIXTURE_IDS.won, FIXTURE_IDS.lost, FIXTURE_IDS.cancelled])
        mock.db.drops[id]!.status = "NO_WINNER";
    });
    expect(rows()).toEqual([]);
    expect(screen.getByRole("link", { name: "See recent drops" })).toHaveAttribute(
      "href",
      "/winners/",
    );
  });

  it("a failed read (offline): See recent drops › to Winners, as with nothing to list (review Q2)", async () => {
    await open((mock) => {
      mock.handlers.unshift(mock.scenario("drops:NETWORK"));
    });
    await run(15_000);
    expect(document.querySelector("[data-recent-loading]")).toBeNull();
    expect(rows()).toEqual([]);
    expect(screen.getByRole("link", { name: "See recent drops" })).toHaveAttribute(
      "href",
      "/winners/",
    );
  });

  it("the rules: the cap with the default drop's max; Limits only with safer play on (AC3)", async () => {
    const off = await open((mock) => {
      mock.db.config.flags = { ...mock.db.config.flags, saferPlay: false };
    });
    expect(screen.getByRole("heading", { level: 2, name: "Rules that protect you" })).toBeVisible();
    expect(rules()).toEqual(["cap", "cancelled"]);
    expect(screen.queryByText("Limits you control")).toBeNull();
    expect(document.querySelector('[data-rule="cap"]')).toHaveTextContent(
      "Every drop has a maximum you can spend, shown before you join (for example ETB 168 for a phone). You can't go past it.",
    );
    expect(document.querySelector('[data-rule="cancelled"]')).toHaveTextContent(
      "Everyone gets every birr back to their DROP wallet.",
    );
    off.view.unmount();
    await open((mock) => {
      mock.db.config.flags = { ...mock.db.config.flags, saferPlay: true };
      mock.db.config.defaultDrop = { ...mock.db.config.defaultDrop, maxSpendSantim: 2_800 };
    });
    expect(rules()).toEqual(["cap", "limits", "cancelled"]);
    expect(document.querySelector('[data-rule="limits"]')).toHaveTextContent(
      "Set a daily spend limit or take a break from your account.",
    );
    expect(document.querySelector('[data-rule="cap"]')).toHaveTextContent(
      "(for example ETB 28 for a phone)",
    );
  });

  it("the code is read only once opened: yesterday's (Addis), named, with its note", async () => {
    const page = await open();
    expect(dailyReads(page.mock)).toHaveLength(0);
    expect(experts()).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(experts());
    await run(300);
    expect(experts()).toHaveAttribute("aria-expanded", "true");
    expect(dailyReads(page.mock).map((entry) => entry.path)).toEqual([
      "/public/hash/daily/2026-11-27",
    ]);
    await vi.waitFor(() => expect(screen.getByText("The hash of Nov 27")).toBeInTheDocument());
    expect(screen.getByText(/^([0-9a-f]{8} ){7}[0-9a-f]{8}$/)).toBeInTheDocument();
    expect(
      screen.getByText(
        "A SHA-256 fingerprint of that day's bid logs. If a log is changed later, the code won't match.",
      ),
    ).toBeInTheDocument();
  });

  it("in am the day is the Ethiopian month and day (27 Nov is Hidar 18)", async () => {
    await open(() => {}, "am");
    const am = PAGE_MESSAGES.fairness.fairness.am;
    fireEvent.click(screen.getByRole("button", { name: am.experts }));
    // The day's line alone (the root's hex could hold any digits): the month, then 18.
    const line = await vi.waitFor(() => screen.getByText(/ሃሽ$/));
    expect(line.textContent).toMatch(/^የ\S+ 18 ሃሽ$/);
    expect(line.textContent).not.toMatch(/Nov|27/);
  });

  it("not out yet (404): that day's hash comes after midnight; failed: its line and Try again", async () => {
    const pending = await open((mock) => {
      mock.handlers.unshift(mock.scenario("dailyHash:NOT_FOUND"));
    });
    fireEvent.click(experts());
    await run(300);
    expect(
      screen.getByText("That day's hash is published after midnight, Addis time."),
    ).toBeInTheDocument();
    // Every state names its day (design-match D3).
    expect(screen.getByText("The hash of Nov 27")).toBeInTheDocument();
    pending.view.unmount();
    const failed = await open((mock) => {
      mock.handlers.unshift(mock.scenario("dailyHash:NETWORK"));
    });
    fireEvent.click(experts());
    await run(10_000);
    expect(screen.getByRole("alert")).toHaveTextContent("We couldn't load that day's hash.");
    failed.mock.handlers.shift();
    expect(screen.getByText("The hash of Nov 27")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await vi.waitFor(() =>
      expect(screen.getByText(/^([0-9a-f]{8} ){7}[0-9a-f]{8}$/)).toBeInTheDocument(),
    );
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
