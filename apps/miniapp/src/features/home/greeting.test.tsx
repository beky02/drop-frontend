// F80 AC1: the greeting — the time of day by the device's hour, the handle from `/me`, the counts from the live list and
// `/me/drops?tab=active` (each part alone when the other is 0, none when both are), and the first visit's line.
import { queryKeys, type Schemas } from "@drop/api";
import { setupMockServer } from "@drop/api/mocks/node";
import { screen, waitFor } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { openScreen } from "../../test/screen";
import type { DropList } from "./drop-list";
import { Greeting, greetingKey, useGreeting } from "./greeting";
import type { HomeDeps } from "./home-data";
import { LiveSlotsProvider } from "../drops/live-slots";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

const mock = setupMockServer();
beforeAll(() => mock.listen());
afterEach(() => {
  mock.reset();
  vi.useRealTimers();
});

/** The device's clock at `hour`:00 local time (only Date is faked: the reads' timers run). */
const at = (hour: number) => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 5, hour, 0, 0));
};
afterAll(() => mock.close());

/** A loaded live list of `count` drops (only its length and statuses are read). */
const liveList = (count: number) =>
  ({
    data: { items: Array.from({ length: count }, (_, i) => ({ id: `d${i}`, status: "LIVE" })) },
    isPending: false,
  }) as unknown as DropList;

/** `/me/drops?tab=active` answering `count` upcoming rows, after `running` live ones. */
const activeRows =
  (count: number, running = 0) =>
  (path: string): Response | undefined =>
    path === "/me/drops"
      ? Response.json(
          {
            items: Array.from(
              { length: running + count },
              (_, i) =>
                ({
                  dropId: `e0000000-0000-4000-8000-00000000000${i}`,
                  status: i < running ? "LIVE" : "SCHEDULED",
                }) as Schemas["MyDropRow"],
            ),
            nextCursor: null,
          },
          { headers: { "X-Server-Time": String(Date.now()) } },
        )
      : undefined;

async function greet(live: number, mine: number, running = 0) {
  const { client } = await openScreen(
    (deps) => (
      <LiveSlotsProvider>
        <Greeting live={liveList(live)} deps={deps} />
      </LiveSlotsProvider>
    ),
    { mocked: true, answer: activeRows(mine, running) },
  );
  const line = await screen.findByText(/^Good (morning|afternoon|evening), Selam_42$/);
  // The counts' read has answered (a missing line is then the rule, not a read still on its way; review Q7).
  await waitFor(() =>
    expect(client.getQueryState(queryKeys.myDrops("active"))?.status).toBe("success"),
  );
  return line;
}

describe("the greeting (F80)", () => {
  it("morning 05:00–11:59, afternoon 12:00–16:59, else evening, by the device's hour", () => {
    expect([4, 5, 11, 12, 16, 17, 23, 0].map(greetingKey)).toEqual([
      "greetEvening",
      "greetMorning",
      "greetMorning",
      "greetAfternoon",
      "greetAfternoon",
      "greetEvening",
      "greetEvening",
      "greetEvening",
    ]);
  });

  it("the handle from /me and both counts: 1 drop is live · you're in 2 more", async () => {
    at(9);
    const line = await greet(1, 2);
    expect(line.textContent).toBe("Good morning, Selam_42");
    expect(await screen.findByText("1 drop is live · you're in 2 more")).toBeInTheDocument();
  });

  it.each([
    [14, "Good afternoon, Selam_42"],
    [20, "Good evening, Selam_42"],
  ])("at %i:00 the device's hour says %s", async (hour, text) => {
    at(hour);
    expect((await greet(0, 0)).textContent).toBe(text);
  });

  it("'more' leaves out the live drop the player is in (the board: in the live one and 2 others → 2 more)", async () => {
    await greet(1, 2, 1);
    expect(await screen.findByText("1 drop is live · you're in 2 more")).toBeInTheDocument();
  });

  it("in only the live drop: 1 drop is live, nothing more", async () => {
    await greet(1, 0, 1);
    expect(await screen.findByText("1 drop is live")).toBeInTheDocument();
  });

  it("plural, and each part alone when the other is 0", async () => {
    await greet(3, 0);
    expect(await screen.findByText("3 drops are live")).toBeInTheDocument();
  });

  it("no live drop: only what the player is in", async () => {
    await greet(0, 1);
    expect(await screen.findByText("You're in 1 drop")).toBeInTheDocument();
  });

  it("nothing live and nothing joined: no line under the greeting", async () => {
    const line = await greet(0, 0);
    expect(line.nextElementSibling).toBeNull();
  });

  it("the line's place while a count is still on its way (F98: the desktop greeting holds it, nothing jumps)", async () => {
    let seen: ReturnType<typeof useGreeting> = null;
    function Probe({ live, deps }: { live: DropList; deps: HomeDeps }) {
      seen = useGreeting(live, deps);
      return null;
    }
    const pendingList = { data: undefined, isPending: true, isError: false } as unknown as DropList;
    await openScreen((deps) => <Probe live={pendingList} deps={deps} />, {
      mocked: true,
      answer: activeRows(1),
    });
    await waitFor(() => expect(seen).not.toBeNull());
    expect(seen).toMatchObject({ sub: null, subPending: true });
  });

  it("a failed live list: no line and nothing held", async () => {
    let seen: ReturnType<typeof useGreeting> = null;
    function Probe({ live, deps }: { live: DropList; deps: HomeDeps }) {
      seen = useGreeting(live, deps);
      return null;
    }
    const failed = { data: undefined, isPending: false, isError: true } as unknown as DropList;
    const { client } = await openScreen((deps) => <Probe live={failed} deps={deps} />, {
      mocked: true,
      answer: activeRows(0),
    });
    await waitFor(() =>
      expect(client.getQueryState(queryKeys.myDrops("active"))?.status).toBe("success"),
    );
    await waitFor(() => expect(seen).toMatchObject({ sub: null, subPending: false }));
  });

  it("a first visit (no drop joined): Welcome to DROP. Here's a good first step.", async () => {
    mock.db.me.onboarding = { dropJoined: false, checklistHidden: false };
    mock.db.me.stats = { ...mock.db.me.stats, dropsJoined: 0 };
    await greet(2, 0);
    expect(
      await screen.findByText("Welcome to DROP. Here's a good first step."),
    ).toBeInTheDocument();
    expect(screen.queryByText(/drops are live/)).toBeNull();
  });
});
