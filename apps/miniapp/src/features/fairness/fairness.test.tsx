// F4 Fairness (F10b) on the app's real wiring against the shared mock API: the general page with the recent drops
// (D1–D4), and one drop's bid log, final hash, day hash, files and verifier commands. Public reads, never a token.
import { MOCK_BASE_URL, queryKeys } from "@drop/api";
import { FIXTURE_IDS } from "@drop/api/mocks";
import { setupMockServer } from "@drop/api/mocks/node";
import { TAP_LATCH_MS } from "@drop/ui";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { publicLinks } from "../../lib/public-links";
import { openScreen } from "../../test/screen";
import { FairnessRoute } from "./fairness-screen";
import { addisDay } from "./fairness-view";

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

const {
  won: WON,
  lost: LOST,
  cancelled: CANCELLED,
  noWinner: NO_WINNER,
  galaxy,
  lgTv,
} = FIXTURE_IDS;

/** The links on the test app's API base (the app builds them on the client's own `API_BASE_URL`). */
const links = publicLinks(MOCK_BASE_URL);

function open(href: string, options: Parameters<typeof openScreen>[1] = {}) {
  navigation.setUrl(href);
  return openScreen((deps) => <FairnessRoute api={deps.api} links={links} />, options);
}
/** Past the button's tap latch (F03a), so the next tap counts. */
const pastLatch = () => new Promise((resolve) => setTimeout(resolve, TAP_LATCH_MS + 50));
/** Every read the page sent, as `op`, `authenticated`. */
const reads = () =>
  mock.log
    .filter((entry) => !entry.op.startsWith("POST /auth") && entry.op !== "GET /me")
    .map((entry) => [entry.op, entry.authenticated] as const);
/** The page's links into the API. */
const apiLinks = () =>
  screen
    .queryAllByRole("link")
    .map((link) => link.getAttribute("href") ?? "")
    .filter((href) => href.startsWith(MOCK_BASE_URL));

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
    expect(screen.getByRole("link", { name: "Back" })).toHaveAttribute("href", "/settings/");
  });

  it("lists the recent drops with their winner or outcome, each opening its log, read without a token", async () => {
    await open("/settings/fairness/");
    const recent = await screen.findByRole("region", { name: "Recent drops" });
    const rows = await within(recent).findAllByRole("link");
    const byHref = Object.fromEntries(
      rows.map((row) => [row.getAttribute("href"), row.textContent]),
    );
    expect(byHref[`/settings/fairness/?id=${WON}`]).toBe("Galaxy A17Winner: Selam_42");
    expect(byHref[`/settings/fairness/?id=${LOST}`]).toBe('LG 55" TVWinner: Abel_77');
    expect(byHref[`/settings/fairness/?id=${CANCELLED}`]).toBe("Galaxy A17Cancelled");
    expect(byHref[`/settings/fairness/?id=${NO_WINNER}`]).toBe('LG 55" TVNo winner');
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

describe("F4 Fairness, one drop's log", () => {
  it("links the log CSV, the terms and the day hash to the API with the result's dropId and its Addis day (AC 2)", async () => {
    await open(`/settings/fairness/?id=${LOST}`);
    expect(await screen.findByText("This drop is in that day's hash.")).toBeInTheDocument();
    const result = mock.db.results[LOST]!;
    const day = addisDay(result.closedAt!);
    expect(apiLinks()).toEqual([
      `${MOCK_BASE_URL}/public/drops/${LOST}/log.csv`,
      `${MOCK_BASE_URL}/drops/${LOST}`,
      `${MOCK_BASE_URL}/public/hash/daily/${day}`,
    ]);
    // Plain links that tell the API nothing about this page.
    expect(
      screen.getAllByRole("link").filter((a) => a.getAttribute("rel") === "noopener noreferrer"),
    ).toHaveLength(3);
    // The final hash, the day's root and the verifier anchored with --final.
    expect(
      screen.getByRole("heading", { level: 2, name: 'Bid log · LG 55" TV' }),
    ).toBeInTheDocument();
    expect(screen.getByText("412 bids")).toBeInTheDocument();
    expect(screen.getAllByText(result.finalHash!)[0]).toBeInTheDocument();
    expect(
      screen.getByText(
        `python verify_hash_chain.py log.csv --terms drop.json --final ${result.finalHash}`,
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("python verify_daily_root.py root.json")).toBeInTheDocument();
    // Every read without a token, the day's root for the drop's own day.
    await waitFor(() =>
      expect(new Set(reads().map(([op]) => op))).toEqual(
        new Set([
          "GET /drops/{dropId}",
          "GET /drops/{dropId}/result",
          "GET /public/hash/daily/{date}",
          "GET /drops/{dropId}/bids",
        ]),
      ),
    );
    expect(reads().every(([, authenticated]) => !authenticated)).toBe(true);
    expect(mock.log.find((entry) => entry.op === "GET /public/hash/daily/{date}")?.path).toBe(
      `/public/hash/daily/${day}`,
    );
  });

  it("an id that isn't a UUID reads nothing and links nothing", async () => {
    await open("/settings/fairness/?id=../../admin");
    expect(
      await screen.findByRole("heading", { level: 2, name: "This drop isn't available" }),
    ).toBeInTheDocument();
    expect(reads()).toEqual([]);
    expect(apiLinks()).toEqual([]);
  });

  it("an unknown drop (404) is not available", async () => {
    await open("/settings/fairness/?id=d0000000-0000-4000-8000-00000000ffff");
    expect(
      await screen.findByRole("heading", { level: 2, name: "This drop isn't available" }),
    ).toBeInTheDocument();
    expect(apiLinks()).toEqual([]);
  });

  it("the day's hash not published yet (404) says when it will be", async () => {
    mock.use("dailyHash:NOT_FOUND");
    await open(`/settings/fairness/?id=${WON}`);
    expect(
      await screen.findByText("That day's hash is published after midnight, Addis time."),
    ).toBeInTheDocument();
    expect(screen.queryByText("This drop is in that day's hash.")).not.toBeInTheDocument();
  });

  it("a cancelled drop: its final hash and log, but no day (no cancel time in any read; plan D6)", async () => {
    await open(`/settings/fairness/?id=${CANCELLED}`);
    expect(
      await screen.findByText("This drop was cancelled. Its day's hash can't be shown here yet."),
    ).toBeInTheDocument();
    expect(apiLinks()).toEqual([
      `${MOCK_BASE_URL}/public/drops/${CANCELLED}/log.csv`,
      `${MOCK_BASE_URL}/drops/${CANCELLED}`,
    ]);
    expect(screen.queryByText("python verify_daily_root.py root.json")).not.toBeInTheDocument();
    expect(reads().some(([op]) => op === "GET /public/hash/daily/{date}")).toBe(false);
  });

  it("a drop that ended without bids: its genesis hash, 0 bids, nobody bid", async () => {
    await open(`/settings/fairness/?id=${NO_WINNER}`);
    expect(await screen.findByText("Nobody bid in this drop.")).toBeInTheDocument();
    expect(screen.getByText("0 bids")).toBeInTheDocument();
  });

  it("a drop that isn't over shows the log so far, without a final hash, linked by the drop's own id", async () => {
    await open(`/settings/fairness/?id=${galaxy}`);
    expect(
      await screen.findByText("This drop hasn't ended. Here is the log so far."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Final hash" })).not.toBeInTheDocument();
    expect(screen.queryByText(/--final/)).not.toBeInTheDocument();
    expect(apiLinks()).toEqual([
      `${MOCK_BASE_URL}/public/drops/${galaxy}/log.csv`,
      `${MOCK_BASE_URL}/drops/${galaxy}`,
    ]);
    // The live feed's rows so far (seq 301 onwards in the mock).
    expect((await screen.findAllByText("Meron_19", { selector: "span" })).length).toBeGreaterThan(
      0,
    );
  });

  it("an upcoming drop hasn't started: no log, no links", async () => {
    await open(`/settings/fairness/?id=${lgTv}`);
    expect(await screen.findByText("This drop hasn't started yet.")).toBeInTheDocument();
    expect(apiLinks()).toEqual([]);
  });

  it("the bid log pages on from the last seq: 100, Show more, … until a short page", async () => {
    await open(`/settings/fairness/?id=${LOST}`);
    const log = await screen.findByRole("list", { name: 'Bid log · LG 55" TV' });
    await waitFor(() => expect(within(log).getAllByRole("listitem")).toHaveLength(100));
    for (const shown of [200, 300, 400, 412]) {
      await pastLatch();
      fireEvent.click(screen.getByRole("button", { name: "Show more" }));
      await waitFor(() => expect(within(log).getAllByRole("listitem")).toHaveLength(shown));
    }
    expect(screen.queryByRole("button", { name: "Show more" })).not.toBeInTheDocument();
    const pages = mock.log.filter((entry) => entry.op === "GET /drops/{dropId}/bids");
    expect(pages.map((entry) => entry.query.afterSeq)).toEqual(["0", "100", "200", "300", "400"]);
    // The last row is the winner's.
    expect(within(log).getAllByRole("listitem").at(-1)?.textContent).toMatch(/^#412Abel_77Bid 1/);
  });

  it("phone numbers: the API's mask for a bidder who opted in, else number hidden (rule 9)", async () => {
    await open(`/settings/fairness/?id=${LOST}`);
    const log = await screen.findByRole("list", { name: 'Bid log · LG 55" TV' });
    await waitFor(() => expect(within(log).getAllByRole("listitem")).toHaveLength(100));
    const rows = within(log)
      .getAllByRole("listitem")
      .map((row) => row.textContent?.replaceAll("\u00a0", " ") ?? "");
    const almaz = rows.find((row) => row.includes("Almaz_23"));
    const abebe = rows.find((row) => row.includes("Abebe_11"));
    expect(almaz).toContain("+251 9•• ••• •23");
    expect(abebe).toContain("Verified telebirr user · number hidden");
    expect(rows.join("\n")).not.toMatch(/\+2519\d{8}/);
  });

  it("is in Amharic when the locale is am", async () => {
    navigation.setUrl(`/settings/fairness/?id=${LOST}`);
    await openScreen((deps) => <FairnessRoute api={deps.api} links={links} />, { locale: "am" });
    expect(await screen.findByText("ይህ ጨረታ በዚያ ቀን ሃሽ ውስጥ አለ።")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "ፍትሃዊነት" })).toBeInTheDocument();
  });
});
