// I3 My limits (F34b; F34 AC 6): with `flags.saferPlay` off (phase 1) `/me/limits` sends to Me and shows no limits;
// with it on, today's limits screen renders.
import { createMockApi } from "@drop/api/mocks";
import { FAKE_LIVE_URL, createFakeLive, type FakeLive } from "@drop/live/testing";
import { act, fireEvent, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../lib/page-messages";
import { renderLiveRoom } from "../../test/live-room";
import { LimitsRoute } from "./limits-route";

const replace = vi.fn();
vi.mock("next/navigation", () => ({
  usePathname: () => "/me/limits/",
  useRouter: () => ({ push: vi.fn(), replace, back: vi.fn() }),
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
  vi.setSystemTime(Date.UTC(2026, 10, 28, 9, 0, 0));
  fake = createFakeLive();
  replace.mockReset();
});
afterEach(() => vi.useRealTimers());

async function open(prepare: (mock: Mock) => void = () => {}) {
  const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
  prepare(mock);
  const room = await renderLiveRoom(fake, {
    mock,
    mocked: true,
    copy: PAGE_MESSAGES.limits,
    route: (deps) => <LimitsRoute api={deps.api} session={deps.session} />,
  });
  await run(500);
  return { ...room, mock };
}

describe("I3 /me/limits (F34 AC 6)", () => {
  it("safer play off (phase 1): it sends to Me, with no limits shown", async () => {
    await open();
    expect(replace).toHaveBeenCalledWith("/me/");
    expect(screen.queryByRole("heading", { name: "My limits" })).toBeNull();
  });

  it("no /config answer: the offline state, not a redirect; Try again brings the screen", async () => {
    const page = await open((mock) => {
      mock.db.config.flags.saferPlay = true;
      mock.handlers.unshift(mock.scenario("config:NETWORK"));
    });
    await run(10_000);
    expect(screen.getByText(/You're offline/)).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
    page.mock.handlers.shift();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await run(500);
    expect(screen.getByRole("heading", { level: 1, name: "My limits" })).toBeInTheDocument();
  });

  it("safer play on: today's limits screen, and no redirect", async () => {
    await open((mock) => {
      mock.db.config.flags.saferPlay = true;
    });
    expect(screen.getByRole("heading", { level: 1, name: "My limits" })).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });
});
