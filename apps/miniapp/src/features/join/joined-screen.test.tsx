// F27c AC 2: C4 You're in says only what the server said after it opened. The cache holds what Detail read before the
// join (the join's refetches go out fire and forget), so the balance is the wallet read made here, the entry paid is
// `GET /drops/{id}/me`'s, the SMS line shows only with drop alerts on, and a player the server doesn't list as joined
// goes back to Detail — never on the cache's word.
import { createMockApi, FIXTURE_IDS } from "@drop/api/mocks";
import { queryKeys, type Schemas } from "@drop/api";
import { FAKE_LIVE_URL, createFakeLive, type FakeLive } from "@drop/live/testing";
import { act, screen } from "@testing-library/react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dropHref } from "../../lib/links";
import { PAGE_MESSAGES } from "../../lib/page-messages";
import { renderLiveRoom } from "../../test/live-room";
import { JoinedRoute } from "./joined-screen";

let search = new URLSearchParams();
const push = vi.fn();
const replace = vi.fn();
vi.mock("next/navigation", () => ({
  usePathname: () => "/drop/joined/",
  useRouter: () => ({ push, replace, back: vi.fn() }),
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

type Mock = ReturnType<typeof createMockApi>;
const { lgTv, galaxy } = FIXTURE_IDS;
let fake: FakeLive;
const run = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => {
  window.sessionStorage.clear();
  vi.useFakeTimers();
  vi.setSystemTime(Date.UTC(2026, 10, 28, 9, 0, 0));
  fake = createFakeLive();
  push.mockReset();
  replace.mockReset();
});
afterEach(() => vi.useRealTimers());

/** What Detail's cache held before the join: what C4 finds when it mounts. */
function Seeded({ seed, children }: { seed: (client: QueryClient) => void; children: ReactNode }) {
  const client = useQueryClient();
  useState(() => seed(client));
  return children;
}

const joinedIn = (mock: Mock, id: string, entryPaidSantim = mock.db.drops[id]!.entryFeeSantim) => {
  mock.db.myDrops[id] = {
    registeredAt: new Date().toISOString(),
    entryPaidSantim,
    bidsUsed: 0,
    spentSantim: entryPaidSantim,
  };
};

const notJoined: Schemas["MyDropState"] = {
  isRegistered: false,
  entryPaidSantim: 0,
  bidsUsed: 0,
  spentSantim: 0,
  nextBidNumber: 1,
  nextFeeSantim: 200,
  isLeader: false,
};

/** One page load of `/drop/joined?id=`, the mock set up first; `hold` keeps a path's answer back until released. */
async function open(
  id: string,
  {
    prepare = () => {},
    seed = () => {},
    hold = [],
    locale = "en",
  }: {
    prepare?: (mock: Mock) => void;
    seed?: (client: QueryClient, mock: Mock) => void;
    hold?: string[];
    locale?: "en" | "am";
  } = {},
) {
  search = new URLSearchParams({ id });
  const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
  prepare(mock);
  const held = new Map<string, () => void>();
  const gates = new Map(
    hold.map((path) => [path, new Promise<void>((resolve) => held.set(path, resolve))]),
  );
  const room = await renderLiveRoom(fake, {
    mock,
    mocked: true,
    locale,
    copy: PAGE_MESSAGES.joined,
    delay: (path) => gates.get(path),
    route: (deps) => (
      <Seeded seed={(client) => seed(client, mock)}>
        <JoinedRoute api={deps.api} session={deps.session} />
      </Seeded>
    ),
  });
  await run(300);
  return { ...room, mock, release: (path: string) => held.get(path)!() };
}

const title = () => screen.queryByRole("heading", { level: 1, name: "You're in!" });

describe("You're in (C4, F27c AC 2)", () => {
  it("the balance is a wallet read made after You're in opened, never the cached one", async () => {
    const page = await open(lgTv, {
      prepare: (mock) => {
        joinedIn(mock, lgTv);
        mock.db.wallet.balanceSantim = 7500; // the server's, after the entry
      },
      // Detail read ETB 85 before the join; the join's refetch hasn't landed.
      seed: (client, mock) =>
        client.setQueryData(queryKeys.wallet, { ...mock.db.wallet, balanceSantim: 8500 }),
      hold: ["/wallet"],
    });
    expect(title()).toBeInTheDocument();
    expect(screen.queryByText("ETB 85")).toBeNull();
    expect(screen.queryByText("ETB 75")).toBeNull();
    expect(screen.getByTestId("balance-pending")).toBeInTheDocument();
    page.release("/wallet");
    await run(300);
    expect(screen.getByText("ETB 75")).toBeInTheDocument();
    expect(screen.queryByText("ETB 85")).toBeNull();
  });

  it("entry paid is the server's (`entryPaidSantim`), not the drop's fee", async () => {
    await open(lgTv, { prepare: (mock) => joinedIn(mock, lgTv, 1500) });
    expect(title()).toBeInTheDocument();
    expect(screen.getByText("Entry paid").parentElement).toHaveTextContent("ETB 15");
    expect(screen.queryByText("ETB 10")).toBeNull(); // the drop's own fee
  });

  it("the SMS line only with drop alerts on; otherwise when it starts", async () => {
    await open(lgTv, {
      prepare: (mock) => {
        joinedIn(mock, lgTv);
        mock.db.me.preferences.smsReminders = true;
      },
    });
    expect(screen.getByText("We'll text you 15 minutes before it starts.")).toBeInTheDocument();
    expect(screen.queryByText(/^The drop starts/)).toBeNull();
  });

  it("with drop alerts off: no SMS promise, the start instead", async () => {
    await open(lgTv, {
      prepare: (mock) => {
        joinedIn(mock, lgTv);
        mock.db.me.preferences.smsReminders = false;
      },
    });
    expect(screen.getByText(/^The drop starts .+\.$/)).toBeInTheDocument();
    expect(screen.queryByText("We'll text you 15 minutes before it starts.")).toBeNull();
  });

  it("not joined → back to Detail, and You're in never shows", async () => {
    const { mock } = await open(lgTv, { prepare: (mock) => delete mock.db.myDrops[lgTv] });
    expect(replace).toHaveBeenCalledWith(dropHref("/drop", mock.db.drops[lgTv]!));
    expect(title()).toBeNull();
  });

  it("a cached `isRegistered: false` from before the join doesn't bounce a joiner: only the read made here decides", async () => {
    const page = await open(lgTv, {
      prepare: (mock) => joinedIn(mock, lgTv),
      seed: (client) => client.setQueryData(queryKeys.dropMe(lgTv), notJoined),
      hold: [`/drops/${lgTv}/me`],
    });
    expect(replace).not.toHaveBeenCalled();
    expect(title()).toBeNull(); // nothing says joined before the server does (rule 2)
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Drop details");
    page.release(`/drops/${lgTv}/me`);
    await run(300);
    expect(title()).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });

  it("a drop that is already running goes to the room", async () => {
    await open(galaxy, { prepare: (mock) => joinedIn(mock, galaxy) });
    expect(replace).toHaveBeenCalledWith(`/drop/live/?id=${galaxy}`);
    expect(title()).toBeNull();
  });
});
