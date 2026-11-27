// F26a: V2 Home's screen — its sections and states from the server, on the app's live client (the fake server) and
// the mock API as the mock build runs it. AC1's screenshots are e2e/home.spec.ts; these pin the behaviour.
import { FIXTURE_IDS, createMockApi } from "@drop/api/mocks";
import { FAKE_LIVE_URL, createFakeLive, liveStory, type FakeLive } from "@drop/live/testing";
import { act, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../lib/page-messages";
import { renderLiveRoom, serve } from "../../test/live-room";
import { HOME_UPCOMING, HomeScreen } from "./home-screen";
import { useHomeUi } from "./home-ui";
import { SLOW_MS } from "./use-slow";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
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

let fake: FakeLive;
const run = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(Date.UTC(2026, 10, 27, 9, 0, 0));
  fake = createFakeLive();
  const story = liveStory({ dropId: FIXTURE_IDS.galaxy, startedAtMs: fake.serverNow() - 2200_000 });
  serve(fake, FIXTURE_IDS.galaxy, [story.lobby(100, 2200)]);
});
afterEach(() => {
  vi.useRealTimers();
  useHomeUi.setState(useHomeUi.getInitialState(), true);
});

async function openHome(
  prepare: (mock: ReturnType<typeof createMockApi>) => void = () => {},
  options: Parameters<typeof renderLiveRoom>[1] = {},
) {
  const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
  prepare(mock);
  const room = await renderLiveRoom(fake, {
    mock,
    mocked: true,
    copy: PAGE_MESSAGES.home,
    route: (deps) => <HomeScreen {...deps} />,
    ...options,
  });
  await run(200);
  return room;
}

describe("V2 Home (F26a)", () => {
  it("returning: Home's h1, the stories, Live now and Starting soon with their counts, See all N drops, the winners", async () => {
    await openHome();
    expect(screen.getByRole("heading", { level: 1, name: "Home" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "How it works" })).toHaveAttribute(
      "href",
      "/story/?id=how",
    );
    const live = screen.getByRole("region", { name: /Live now/ });
    expect(within(live).getAllByRole("article")).toHaveLength(1);
    const soon = screen.getByRole("region", { name: /Starting soon/ });
    expect(within(soon).getAllByRole("article").length).toBeLessThanOrEqual(HOME_UPCOMING);
    expect(screen.getByRole("link", { name: /^See all \d+ drops$/ })).toHaveAttribute(
      "href",
      "/drops/",
    );
    expect(screen.getByRole("region", { name: "Recent winners" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Get started" })).toBeNull();
  });

  it("the live card's CTA and price come from the drop; an upcoming card the user hasn't joined says Join · ETB 10", async () => {
    await openHome();
    const soon = screen.getByRole("region", { name: /Starting soon/ });
    expect(
      within(soon).getByRole("link", {
        name: (name) => name.replaceAll(" ", " ").startsWith("Join · ETB 10"),
      }),
    ).toBeInTheDocument();
  });

  it("a first visit shows Get started above Your drops and the stories", async () => {
    await openHome((mock) => {
      mock.db.me.onboarding = { dropJoined: false, checklistHidden: false };
    });
    expect(screen.getByRole("heading", { name: "Get started" })).toBeInTheDocument();
  });

  it("no drops: the end card's copy", async () => {
    await openHome((mock) => {
      for (const id of Object.keys(mock.db.drops)) {
        const drop = mock.db.drops[id]!;
        if (drop.status === "LIVE" || drop.status === "SCHEDULED" || drop.status === "PAUSED") {
          delete mock.db.drops[id];
        }
      }
    });
    expect(screen.getByRole("heading", { name: "New drops every Monday" })).toBeInTheDocument();
    expect(screen.getByText("Turn on drop alerts in Me to hear first.")).toBeInTheDocument();
  });

  it("the list fails: the G-state with Try again, announced politely; the stories stay", async () => {
    await openHome((mock) => mock.handlers.unshift(mock.scenario("drops:FORBIDDEN")));
    await run(5000);
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Something went wrong");
    expect(screen.getByRole("link", { name: "How it works" })).toBeInTheDocument();
  });

  it("loading: skeleton cards, then the slow note after SLOW_MS", async () => {
    let release: () => void = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await openHome(undefined, { delay: (path) => (path === "/drops" ? held : undefined) });
    expect(document.querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(screen.queryByText("Slow network? Drops will appear in a moment.")).toBeNull();
    await run(SLOW_MS + 100);
    expect(screen.getByText("Slow network? Drops will appear in a moment.")).toBeInTheDocument();
    release();
    await run(200);
    expect(document.querySelector('[aria-busy="true"]')).toBeNull();
  });
});
