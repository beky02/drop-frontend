// F4 Fairness (F10b) on the app's real wiring against the shared mock API: the general page with the recent drops
// (D1–D4), and one drop's bid log, final hash, day hash, files and verifier commands. Public reads, never a token.
import { queryKeys } from "@drop/api";
import { FIXTURE_IDS } from "@drop/api/mocks";
import { setupMockServer } from "@drop/api/mocks/node";
import { screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../lib/page-messages";
import { openScreen } from "../../test/screen";
import { FairnessRoute } from "./fairness-screen";

const navigation = vi.hoisted(() => {
  let search = new URLSearchParams();
  return {
    search: () => search,
    setUrl(href: string) {
      search = new URL(href, "https://app.test").searchParams;
    },
  };
});
vi.mock("next/navigation", () => ({
  usePathname: () => "/settings/fairness/",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
  useSearchParams: () => navigation.search(),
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
beforeAll(() => mock.listen());
afterEach(() => mock.reset());
afterAll(() => mock.close());

const { won: WON, lost: LOST, cancelled: CANCELLED, noWinner: NO_WINNER } = FIXTURE_IDS;

function open(href: string, options: Parameters<typeof openScreen>[1] = {}) {
  navigation.setUrl(href);
  return openScreen((deps) => <FairnessRoute api={deps.api} />, {
    copy: PAGE_MESSAGES.fairness,
    ...options,
  });
}
/** Every read the page sent, as `op`, `authenticated`. */
const reads = () =>
  mock.log
    .filter((entry) => !entry.op.startsWith("POST /auth") && entry.op !== "GET /me")
    .map((entry) => [entry.op, entry.authenticated] as const);

describe("F4 Fairness, the general page", () => {
  it("says the pledge, how the winner is decided and how the log is kept, under one h1", async () => {
    await open("/settings/fairness/");
    expect(screen.getByRole("heading", { level: 1, name: "Fairness" })).toBeInTheDocument();
    for (const name of [
      "Our pledge",
      "How the winner is decided",
      "The public bid log",
      "Recent drops",
    ]) {
      expect(screen.getByRole("heading", { level: 2, name })).toBeInTheDocument();
    }
    expect(screen.getByText(/^No house bidding\./)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back" })).toHaveAttribute("href", "/me/");
  });

  it("lists the recent drops with their winner or outcome, each opening its bid log by code (G5, F31a), read without a token", async () => {
    await open("/settings/fairness/");
    const recent = await screen.findByRole("region", { name: "Recent drops" });
    const rows = await within(recent).findAllByRole("link");
    const byHref = Object.fromEntries(
      rows.map((row) => [row.getAttribute("href"), row.textContent]),
    );
    const bids = (id: string) => `/drop/bids/?code=${mock.db.drops[id]!.code}`;
    expect(byHref[bids(WON)]).toBe("Galaxy A17Winner: Selam_42");
    expect(byHref[bids(LOST)]).toBe('LG 55" TVWinner: Abel_77');
    expect(byHref[bids(CANCELLED)]).toBe("Galaxy A17Cancelled");
    expect(byHref[bids(NO_WINNER)]).toBe('LG 55" TVNo winner');
    expect(reads()).toEqual([["GET /drops", false]]);
  });

  it("the list offline shows G3 with Try again; the rest of the page stays", async () => {
    mock.use("drops:NETWORK");
    await open("/settings/fairness/", {
      prepare: (client) => client.setQueryDefaults(queryKeys.allDrops, { retryDelay: 0 }),
    });
    expect(await screen.findByRole("heading", { name: "You're offline" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Our pledge" })).toBeInTheDocument();
  });
});

describe("no per-drop log here any more (F31a AC6: G5 /drop/bids took it)", () => {
  it("`?id=` shows the general page and reads no bid log", async () => {
    await open(`/settings/fairness/?id=${LOST}`);
    expect(await screen.findByRole("region", { name: "Recent drops" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: /^Bid log/ })).toBeNull();
    expect(mock.log.some((entry) => entry.op === "GET /drops/{dropId}/bids")).toBe(false);
    expect(mock.log.some((entry) => entry.op === "GET /drops/{dropId}/result")).toBe(false);
  });

  it("is in Amharic when the locale is am", async () => {
    navigation.setUrl("/settings/fairness/");
    await openScreen((deps) => <FairnessRoute api={deps.api} />, {
      locale: "am",
      copy: PAGE_MESSAGES.fairness,
    });
    expect(screen.getByRole("heading", { level: 1, name: "ፍትሃዊነት" })).toBeInTheDocument();
  });
});
