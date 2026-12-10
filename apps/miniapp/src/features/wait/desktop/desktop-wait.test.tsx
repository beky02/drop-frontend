// F107: the waiting room on desktop. From 1024 px WaitRoute shows the owner's board (the stage card with the big
// countdown, Before it starts, What your bids cost, How the clock works, Practice and Leave) fed the same values as the
// phone body: the countdown on the server's clock (the pong offset), the entry, the cover line, the first fee, the most
// the drop can cost and the ladder all from the server; phase 1 shows no Top up and no reminder line. Narrower, or with a
// failed desktop chunk, the phone body. On the app's real wiring with the fake live server (wait-room.test's harness);
// every state on screen in e2e/desktop-wait.spec.ts.
import { createMockApi, FIXTURE_IDS, type MockApi, dropCode } from "@drop/api/mocks";
import { formatCountdown, remainingMs } from "@drop/core-ts";
import {
  FAKE_LIVE_URL,
  createFakeLive,
  liveStory,
  type FakeLive,
  type LiveStory,
} from "@drop/live/testing";
import { act, fireEvent, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../../lib/page-messages";
import { resetDesktopFailure } from "../../../shell/desktop-pages";
import { DESKTOP_QUERY } from "../../../shell/use-desktop";
import { useDevicePrefs } from "../../../state/device-prefs";
import { renderLiveRoom, serve } from "../../../test/live-room";
import { WaitRoute } from "../wait-screen";

/**
 * While `on`, the desktop chunk throws as it renders: a chunk that failed (F94 D19). While `hold`, it never arrives: a
 * chunk still on its way (the boundary's holding skeleton stays).
 */
const boom = vi.hoisted(() => ({ on: false, hold: false }));
vi.mock("./desktop-wait", async (importOriginal) => {
  const real = await importOriginal<typeof import("./desktop-wait")>();
  function DesktopWait(props: Parameters<typeof real.DesktopWait>[0]) {
    if (boom.on) throw new Error("the desktop chunk failed");
    if (boom.hold) throw new Promise(() => {});
    return <real.DesktopWait {...props} />;
  }
  return { ...real, DesktopWait };
});

let search = new URLSearchParams();
const navigation = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/drop/wait/",
  useRouter: () => ({ push: vi.fn(), replace: navigation.replace, prefetch: vi.fn() }),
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

// The desktop chunk and the top-up sheet, loaded up front: their first import is real time, which the fake clock can't
// wait for.
beforeAll(async () => {
  await import("./desktop-wait");
  await import("../../topup/topup-sheet");
});

const TV = FIXTURE_IDS.lgTv;
/** The fixtures' start: 5:14:30 after the test's clock. */
const TO_START_MS = (5 * 3600 + 14 * 60 + 30) * 1000;

let fake: FakeLive;
let story: LiveStory;
let wide = true;
const native = window.matchMedia;
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(Date.UTC(2026, 10, 23, 17, 36, 40));
  search = new URLSearchParams({ code: dropCode(TV) });
  boom.on = false;
  boom.hold = false;
  navigation.replace.mockReset();
  wide = true;
  window.matchMedia = ((media: string) => ({
    get matches() {
      return media === DESKTOP_QUERY && wide;
    },
    media,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
});
afterEach(() => {
  window.matchMedia = native;
  resetDesktopFailure();
  vi.useRealTimers();
});

function world(serverOffsetMs = 0, toStartMs = TO_START_MS) {
  fake = createFakeLive({ serverOffsetMs });
  story = liveStory({ dropId: TV, startedAtMs: Date.now() + toStartMs });
}
const nowS = () => Math.round((fake.serverNow() - story.startedAtMs) / 1000);
/** The user's private state before the start: entry paid, no bids, ETB 75 (wait-room.test's). */
const youBefore = (overrides: Parameters<LiveStory["you"]>[2] = {}) =>
  story.you(0, nowS(), {
    bidsUsed: 0,
    spentSantim: 1000,
    nextBidNumber: 1,
    nextFeeSantim: 200,
    balanceSantim: 7500,
    isLeader: false,
    todaySpentSantim: 3800,
    monthSpentSantim: 7500,
    ...overrides,
  });

/** Selam_42 registered in the TV (entry paid), ETB 75 left. */
function joinedMock(): MockApi {
  const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
  mock.db.myDrops[TV] = {
    registeredAt: new Date().toISOString(),
    entryPaidSantim: 1000,
    bidsUsed: 0,
    spentSantim: 1000,
  };
  mock.db.wallet.balanceSantim = 7500;
  return mock;
}

const run = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const text = (node: Element | null | undefined) =>
  node?.textContent?.replaceAll("\u00a0", " ") ?? null;
const board = () => document.querySelector<HTMLElement>("[data-desktop-wait]");
const clock = () => board()?.querySelector("[data-clock]")?.getAttribute("data-clock") ?? null;
const row = (id: string) => text(board()?.querySelector(`[data-row="${id}"] > span:nth-child(2)`));

async function open({
  mock = joinedMock(),
  locale,
}: { mock?: MockApi; locale?: "en" | "am" } = {}) {
  const app = await renderLiveRoom(fake, {
    mock,
    route: (deps) => <WaitRoute api={deps.api} session={deps.session} />,
    copy: PAGE_MESSAGES.wait,
    ...(locale ? { locale } : {}),
  });
  await run(50); // the drop, the ticket, the socket, the sub, its reply, the first pong
  return app;
}

describe("F107 — the waiting room on desktop", () => {
  it("from 1024 px the board: the countdown on the server's clock, the name, the price and the people in", async () => {
    world(-90_000); // the server's clock is 90 s behind this computer's
    serve(fake, TV, [story.scheduled(nowS()), youBefore()]);
    await open();
    expect(board()).not.toBeNull();
    // The phone body isn't drawn beside it.
    expect(document.querySelector("[data-waiting]")).toBeNull();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Waiting room");
    // 5:14:30 on this computer's clock is 5:16:00 on the server's.
    expect(clock()).toBe("5:16:00");
    expect(clock()).toBe(
      formatCountdown(
        remainingMs({
          deadlineMs: story.startedAtMs,
          clientNowMs: Date.now(),
          serverOffsetMs: -90_000,
        }),
      ),
    );
    expect(within(board()!).getByRole("timer")).toHaveAccessibleName("5 hrs 16 min 0 sec");
    await run(1000);
    expect(clock()).toBe("5:15:59");
    expect(within(board()!).getByText('LG 55" TV')).toBeInTheDocument();
    expect(text(board()!.querySelector("[data-counts]"))).toMatch(/^2,140 players are in/);
  });

  it("the server's money: the entry paid, the cover line, the first fee, the most the drop can cost and the ladder", async () => {
    world();
    const scheduled = story.scheduled(nowS());
    serve(fake, TV, [scheduled, youBefore()]);
    await open();
    expect(row("entry")).toBe("Entry paid · ETB 10");
    expect(row("cover")).toBe("Your ETB 75 covers 7 of your 10 bids");
    expect(board()!.querySelector('[data-row="cover"]')).toHaveAttribute("data-tone", "warn");
    // Rule 7 before the first bid: the snapshot's own worst case and first fee, formatted here.
    expect(scheduled.maxSpendSantim).toBe(16800);
    expect(text(board()!.querySelector("[data-max-spend]"))).toBe(
      "Your first bid is ETB 2, then a little more each time. Never more than ETB 168 for this drop.",
    );
    const chips = [...board()!.querySelectorAll("[data-ladder] li")].map((chip) => text(chip));
    expect(chips).toEqual(
      scheduled.ladderSantim.slice(0, 10).map((fee) => `ETB ${(fee / 100).toLocaleString("en")}`),
    );
    // A later you moves the cover line: the server's balance, never a local deduction.
    fake.push(youBefore({ balanceSantim: 20000 }));
    await run(10);
    expect(row("cover")).toBe("Your ETB 200 covers 10 of your 10 bids");
    expect(board()!.querySelector('[data-row="cover"]')).toHaveAttribute("data-tone", "ok");
  });

  it("phase 1: no Top up, no reminder line, nothing that charges; the demo line when nothing is covered", async () => {
    world();
    serve(fake, TV, [story.scheduled(nowS()), youBefore({ balanceSantim: 100 })]);
    const mock = joinedMock();
    mock.db.me.preferences.smsReminders = true; // the phone's reminder line: not on the desktop board
    await open({ mock });
    const before = board()!.querySelector<HTMLElement>("[data-before]")!;
    expect(row("cover")).toBe("Your ETB 1 covers 0 of your 10 bids");
    expect(within(before).queryByRole("button")).toBeNull();
    expect(screen.queryByRole("button", { name: /Top up/ })).toBeNull();
    expect(board()!.querySelector('[data-row="sms"]')).toBeNull();
    expect(text(board()!.querySelector("[data-demo-low]"))).toBe(
      "Your demo balance is used up. Ask the DROP team for more.",
    );
    expect(screen.queryByRole("button", { name: /ETB/ })).toBeNull();
    expect(board()!.textContent).not.toMatch(/telebirr/i);
  });

  it("phase 2 (top-ups on): Top up under the cover line while it is short", async () => {
    world();
    serve(fake, TV, [story.scheduled(nowS()), youBefore()]);
    const mock = joinedMock();
    mock.db.config.flags.topup = true;
    await open({ mock });
    const before = board()!.querySelector<HTMLElement>("[data-before]")!;
    expect(board()!.querySelector("[data-demo-low]")).toBeNull();
    // It opens the sheet on the shortfall's preset: ETB 158 of bids − ETB 75 = ETB 83 short → ETB 100 (the phone's rule).
    fireEvent.click(within(before).getByRole("button", { name: "Top up" }));
    await run(50);
    const sheet = screen.getByRole("dialog", { name: "Top up with telebirr" });
    const pressed = within(sheet)
      .getAllByRole("button", { pressed: true })
      .map((chip) => text(chip));
    expect(pressed).toEqual(["ETB 100"]);
  });

  it("How the clock works: the drop's own phases, their resets and colours", async () => {
    world();
    const scheduled = story.scheduled(nowS());
    serve(fake, TV, [scheduled, youBefore()]);
    await open();
    // The snapshot's own resets (not the board's sample 1:00 · 0:45 · 0:30 · 0:20 · 0:10).
    expect(scheduled.phases.map((phase) => phase.resetS)).toEqual([300, 180, 60, 30, 10]);
    const steps = [...board()!.querySelectorAll("[data-clock-steps] li")];
    // The time in bold, then the sentence (which says it again: the bold one is hidden from screen readers).
    expect(steps.map((step) => text(step))).toEqual([
      "5:00 at the start, each bid puts the clock back to 5:00",
      "3:00 later, back to 3:00",
      "1:00 then back to 1:00",
      "0:30 then back to 0:30",
      "0:10 at the end, back to 0:10",
    ]);
    expect(steps[0]!.querySelector("b")).toHaveAttribute("aria-hidden", "true");
  });

  it("Sound on/off writes the device's preference the live room follows", async () => {
    world();
    serve(fake, TV, [story.scheduled(nowS()), youBefore()]);
    act(() => useDevicePrefs.getState().setSound(true));
    await open();
    const toggle = within(board()!).getByRole("switch");
    expect(toggle).toHaveAttribute("aria-checked", "true");
    expect(toggle).toHaveTextContent("Sound on");
    fireEvent.click(toggle);
    expect(useDevicePrefs.getState().sound).toBe(false);
    expect(toggle).toHaveAttribute("aria-checked", "false");
    expect(toggle).toHaveTextContent("Sound off");
  });

  it("the ways out: Practice while you wait and Leave the waiting room", async () => {
    world();
    serve(fake, TV, [story.scheduled(nowS()), youBefore()]);
    await open();
    expect(within(board()!).getByRole("link", { name: /Practice/ })).toHaveAttribute(
      "href",
      "/practice/",
    );
    expect(board()!.querySelector("[data-leave]")).toHaveAttribute("href", "/drops/");
  });

  it("launch mode hides the people in below the minimum (the contract's rule)", async () => {
    world();
    serve(fake, TV, [story.scheduled(nowS(), { registeredCount: 12 }), youBefore()]);
    const mock = joinedMock();
    mock.db.drops[TV]!.registeredCount = 12;
    mock.db.config.display = { ...mock.db.config.display, launchMode: true, minPlayersToShow: 50 };
    await open({ mock });
    expect(board()!.querySelector("[data-counts]")).toBeNull();
  });

  it("with launch mode off (the server's /config), a small count shows", async () => {
    world();
    serve(fake, TV, [story.scheduled(nowS(), { registeredCount: 12 }), youBefore()]);
    const mock = joinedMock();
    mock.db.drops[TV]!.registeredCount = 12;
    mock.db.config.display = { ...mock.db.config.display, launchMode: false, minPlayersToShow: 50 };
    await open({ mock });
    expect(text(board()!.querySelector("[data-counts]"))).toMatch(/^12 players are in/);
  });

  it("before the first pong: a quiet Connecting… in the clock's line, never the computer's own time (F107b, Answered 5)", async () => {
    world(-90_000);
    serve(fake, TV, [story.scheduled(nowS()), youBefore()]);
    fake.refuse(60_000);
    await open();
    const box = () => board()!.querySelector("[data-clock]");
    expect(clock()).toBe("placeholder");
    expect(box()).toHaveTextContent(/^Connecting…$/);
    expect(box()).toHaveAttribute("role", "status");
    expect(text(box())).not.toMatch(/[–\d]/); // no "–:––", no digits from this computer's clock
    // The socket comes in: the first pong's offset, the server's time to the start.
    await run(70_000);
    expect(clock()).toBe(
      formatCountdown(
        remainingMs({
          deadlineMs: story.startedAtMs,
          clientNowMs: Date.now(),
          serverOffsetMs: -90_000,
        }),
      ),
    );
    expect(box()).toHaveAttribute("role", "timer");
  });

  it("two days out: the days line above the clock, and in the timer's name", async () => {
    world(0, 2 * 86_400_000 + 5 * 3_600_000);
    serve(fake, TV, [story.scheduled(nowS()), youBefore()]);
    await open();
    expect(text(board()!.querySelector("[data-days]"))).toBe("2 days");
    expect(within(board()!).getByRole("timer")).toHaveAccessibleName(/^2 days 5 hrs 0 min 0 sec$/);
  });

  it("started while the desktop chunk is still on its way: the page leaves for the live room once, on its own skeleton", async () => {
    world();
    serve(fake, TV, [story.scheduled(-10), youBefore()]);
    vi.setSystemTime(story.startedAtMs - 10_000);
    boom.hold = true;
    await open();
    expect(board()).toBeNull();
    expect(document.querySelector('[data-desktop-skeleton="wait"]')).not.toBeNull();
    fake.push(story.started());
    await run(10);
    fake.push(story.started());
    await run(5000);
    expect(navigation.replace).toHaveBeenCalledTimes(1);
    expect(navigation.replace).toHaveBeenCalledWith(`/drop/live/?code=${dropCode(TV)}`);
    // This page's desktop shape with the live room's heading (plan D16), never the phone's waiting room.
    const skeleton = document.querySelector('[data-desktop-skeleton="wait"]');
    expect(skeleton?.querySelector("h1")).toHaveTextContent("Live drop");
    expect(document.querySelector("[data-waiting]")).toBeNull();
  });

  it("narrower than 1024 px: the phone body, no board", async () => {
    wide = false;
    world();
    serve(fake, TV, [story.scheduled(nowS()), youBefore()]);
    await open();
    expect(board()).toBeNull();
    expect(document.querySelector("[data-waiting]")).not.toBeNull();
  });

  it("a desktop chunk that fails: the phone body, shown at every width", async () => {
    boom.on = true;
    world();
    serve(fake, TV, [story.scheduled(nowS()), youBefore()]);
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    await open();
    spy.mockRestore();
    expect(board()).toBeNull();
    const phone = document.querySelector("[data-waiting]");
    expect(phone).not.toBeNull();
    expect(phone!.closest(".lg\\:hidden")).toBeNull();
  });
});
