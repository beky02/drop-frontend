// I5 Help & support (F34c AC 1) on the app's real wiring against the shared mock server: the board's page (search,
// Report a problem, Chat with us only for an https: link, Call us from `/config`, Common questions with `/config`'s
// amounts), and the report: from `?code=` it names the drop and, once the server sends them, the bid receipts; one
// Idempotency-Key per report, kept for Try again and for the busy 503's resend, new for a changed report; every answer
// its own line; "Sent" with the server's case id.
import { dropMeQuery, type ApiClient, type Schemas } from "@drop/api";
import { FIXTURE_IDS } from "@drop/api/mocks";
import { setupMockServer } from "@drop/api/mocks/node";
import { createTelebirrBridge } from "@drop/telebirr";
import { TAP_LATCH_MS } from "@drop/ui";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../lib/page-messages";
import { holdRequests, openScreen } from "../../test/screen";
import { HelpRoute } from "./help-screen";

let search = new URLSearchParams();
vi.mock("next/navigation", () => ({
  usePathname: () => "/help/",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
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

const mock = setupMockServer();
beforeAll(() => mock.listen());
afterEach(() => {
  mock.reset();
  search = new URLSearchParams();
});
afterAll(() => mock.close());

const open = (code: string | null = null, options: Parameters<typeof openScreen>[1] = {}) => {
  search = new URLSearchParams(code === null ? "" : { code });
  return openScreen((deps) => <HelpRoute {...deps} />, { copy: PAGE_MESSAGES.help, ...options });
};
/** Text with the no-break spaces that keep amounts whole read as spaces. */
const text = (node: Element | null | undefined) => node?.textContent?.replaceAll(" ", " ") ?? "";
const posts = () => mock.log.filter((entry) => entry.op === "POST /support/cases");
const reportRow = () => screen.getByText("Report a problem with a drop").closest("button, a")!;
const dialog = () => screen.getByRole("dialog");
/** The sheet's own button, last in it (a failed drop read adds its own Try again above). */
const primary = () =>
  within(dialog())
    .getAllByRole("button", { name: /^(Send|Try again)$/ })
    .at(-1)!;
const alertLine = () => within(dialog()).queryByRole("alert");
/** A Button ignores a second tap within its latch (F03a): wait it out before the next one. */
const latch = () => new Promise((resolve) => setTimeout(resolve, TAP_LATCH_MS + 50));
const galaxy = () => mock.db.drops[FIXTURE_IDS.galaxy]!;

/** Open the report and fill it in. */
async function fill(category = "A bid", message = "My bid didn't show up.") {
  await waitFor(() => expect(reportRow().tagName).toBe("BUTTON"));
  fireEvent.click(reportRow());
  const sheet = await screen.findByRole("dialog");
  fireEvent.click(within(sheet).getByRole("radio", { name: category }));
  fireEvent.change(within(sheet).getByRole("textbox", { name: "What happened?" }), {
    target: { value: message },
  });
}

/**
 * Two bid receipts (`MyDropState.bids`, B23b: what the server sends once built). The mock already sends the user's
 * own; the test's `answer` hook stages both servers, with them and without the field, in place of the mock.
 */
const RECEIPTS = ["3f1c2b4a-5d6e-4f70-8a91-b2c3d4e5f601", "3f1c2b4a-5d6e-4f70-8a91-b2c3d4e5f602"];
/** `MyDropState` with these receipts, or without the field (`null`: an API before 0.13.31). */
const myStateBody = (
  bids: string[] | null,
  paidWith: Schemas["MyBidReceipt"]["paidWith"] = "BALANCE",
) =>
  ({
    // Typed (contract review C1): `MyBidReceipt` holds exactly these fields. The receipt's own type is on the map's
    // callback: `satisfies` on the outer object doesn't check a literal built inside `.map()` (F12a C1).
    isRegistered: true,
    entryPaidSantim: 1000,
    bidsUsed: 2,
    // Entry + the BALANCE fees (200 + 300); a FREE_TOKEN receipt moved no money (review M4).
    spentSantim: paidWith === "BALANCE" ? 1500 : 1000,
    nextBidNumber: 3,
    nextFeeSantim: 500,
    isLeader: false,
    maxBids: 10,
    ...(bids === null
      ? {}
      : {
          bids: bids.map((bidId, i): Schemas["MyBidReceipt"] => ({
            bidId,
            seq: 10 + 2 * i, // never two in a row (ALREADY_LEADING)
            bidNumber: i + 1,
            feeSantim: i === 0 ? 200 : 300,
            paidWith,
            acceptedAt: "2026-11-28T09:00:00.000Z",
          })),
        }),
    // `bids: null` is an API before 0.13.31 (a deploy): the shape without the field (F51).
  }) satisfies Omit<Schemas["MyDropState"], "bids"> & { bids?: Schemas["MyBidReceipt"][] };
/** `GET /drops/{dropId}/me` answered with these receipts, or without the field (`null`: an API before 0.13.31). */
const myState =
  (bids: string[] | null, paidWith: Schemas["MyBidReceipt"]["paidWith"] = "BALANCE") =>
  (path: string) =>
    /^\/drops\/[^/]+\/me$/.test(path) ? Response.json(myStateBody(bids, paidWith)) : undefined;

describe("I5 Help & support (F34c AC 1)", () => {
  it("the page: the report row, Call us from /config, Common questions with the first answer open", async () => {
    await open();
    expect(screen.getByRole("heading", { level: 1, name: "Help & support" })).toBeInTheDocument();
    expect(screen.getByRole("searchbox", { name: "Search your question" })).toBeInTheDocument();
    expect(text(reportRow())).toContain("Tell us what went wrong.");
    expect(await screen.findByRole("link", { name: "Call us" })).toHaveAttribute(
      "href",
      "tel:+251110000000",
    );
    // The mock's `/config` has no chat link (`chatUrl: null`).
    expect(screen.queryByRole("link", { name: "Chat with us" })).toBeNull();
    const first = screen.getByRole("button", { name: "Why is there an entry fee?" });
    expect(first).toHaveAttribute("aria-expanded", "true");
    await waitFor(() =>
      expect(text(document.getElementById(first.getAttribute("aria-controls")!))).toBe(
        "The ETB 10 entry fee and bid fees are what let us give the product to the winner. The most one drop can cost you is ETB 168.",
      ),
    );
    expect(screen.getByRole("button", { name: "Lost your phone?" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  });

  it("the first answer's amounts are /config's defaultDrop (another default, other amounts)", async () => {
    mock.db.config.defaultDrop = {
      ...mock.db.config.defaultDrop,
      entryFeeSantim: 2000,
      maxSpendSantim: 30000,
    };
    await open();
    const first = screen.getByRole("button", { name: "Why is there an entry fee?" });
    await waitFor(() =>
      expect(text(document.getElementById(first.getAttribute("aria-controls")!))).toContain(
        "The ETB 20 entry fee",
      ),
    );
    expect(text(document.getElementById(first.getAttribute("aria-controls")!))).toContain(
      "can cost you is ETB 300.",
    );
  });

  it("Chat with us only for an https: chat link from /config", async () => {
    mock.db.config.support = { ...mock.db.config.support, chatUrl: "https://chat.drop.et/help" };
    await open();
    const chat = await screen.findByRole("link", { name: "Chat with us" });
    expect(chat).toHaveAttribute("href", "https://chat.drop.et/help");
    expect(chat).toHaveAttribute("rel", "noopener noreferrer");
  });

  it.each(["javascript:alert(1)", "http://chat.drop.et/help"])(
    "a chat link that isn't https: (%s) is no button",
    async (chatUrl) => {
      mock.db.config.support = { ...mock.db.config.support, chatUrl };
      await open();
      await screen.findByRole("link", { name: "Call us" });
      expect(screen.queryByRole("link", { name: "Chat with us" })).toBeNull();
    },
  );

  it("Call us waits for /config's answer (the fallback has no number)", async () => {
    const gate = holdRequests("/config");
    await open(null, { delay: gate.delay });
    expect(screen.getByRole("heading", { level: 1, name: "Help & support" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Call us" })).toBeNull();
    // Nor the demo-money question: the fallback's phase 1 isn't the server's word (review Q7).
    expect(screen.queryByRole("button", { name: "How do I get more demo money?" })).toBeNull();
    gate.release();
    expect(await screen.findByRole("link", { name: "Call us" })).toHaveAttribute(
      "href",
      "tel:+251110000000",
    );
    expect(
      screen.getByRole("button", { name: "How do I get more demo money?" }),
    ).toBeInTheDocument();
  });

  it("a free default entry has no entry-fee question (money review M1)", async () => {
    mock.db.config.defaultDrop = { ...mock.db.config.defaultDrop, entryFeeSantim: 0 };
    await open();
    await screen.findByRole("link", { name: "Call us" });
    expect(screen.queryByRole("button", { name: "Why is there an entry fee?" })).toBeNull();
    expect(
      screen.getByRole("button", { name: "Am I charged if my bid arrives late?" }),
    ).toBeInTheDocument();
  });

  it("in am the demo answer names the chip in its own words (F25b)", async () => {
    await open(null, { locale: "am" });
    fireEvent.click(await screen.findByRole("button", { name: "ተጨማሪ የሙከራ ገንዘብ እንዴት አገኛለሁ?" }));
    expect(screen.getByText(/“ቀሪ ሂሳቤ ወይም ክፍያ”ን ይምረጡ/)).toBeVisible();
  });

  it("in am the first answer reads the board's line with /config's amounts (money review M3)", async () => {
    await open(null, { locale: "am" });
    const first = screen.getByRole("button", { name: "የመግቢያ ክፍያ ለምን አለ?" });
    await waitFor(() =>
      expect(text(document.getElementById(first.getAttribute("aria-controls")!))).toBe(
        "የETB 10 መግቢያ እና የቢድ ክፍያዎች ዕቃውን ለአሸናፊው እንድንሰጥ ያስችሉናል። አንድ ጨረታ ቢበዛ ETB 168 ያስወጣዎታል።",
      ),
    );
  });

  it("before the session settles the row decides nothing: no link to A1, no form (review Q1)", async () => {
    const gate = holdRequests("/auth/telebirr");
    const opening = open(null, { delay: gate.delay });
    await waitFor(() => expect(reportRow()).toHaveAttribute("aria-busy", "true"));
    expect(reportRow().tagName).toBe("BUTTON");
    expect(screen.queryByText("Log in to report a problem.")).toBeNull();
    gate.release();
    await opening;
    await waitFor(() => expect(reportRow()).not.toHaveAttribute("aria-busy"));
    expect(reportRow().tagName).toBe("BUTTON");
  });

  it("the search keeps the questions that match and says when none does", async () => {
    await open();
    fireEvent.change(screen.getByRole("searchbox", { name: "Search your question" }), {
      target: { value: "  CANCELLED " },
    });
    expect(
      screen.getByRole("button", { name: "What if a drop is cancelled?" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Lost your phone?" })).toBeNull();
    // Each word is in another question ("fee" in the first, "prize" in the fifth): a question needs every word.
    fireEvent.change(screen.getByRole("searchbox", { name: "Search your question" }), {
      target: { value: "fee prize" },
    });
    expect(screen.getByRole("status")).toHaveTextContent("No questions match “fee prize”.");
    // The report and the contacts stay.
    expect(reportRow()).toBeInTheDocument();
  });

  it("phase 1's demo money has its own question (the owner, 29 Nov 2026)", async () => {
    await open();
    fireEvent.click(await screen.findByRole("button", { name: "How do I get more demo money?" }));
    expect(
      screen.getByText(
        // The chip's own words (the owner, 29 Nov 2026; F25b).
        "Report a problem and choose “My balance or a payment”, or call us. The DROP team can add more.",
      ),
    ).toBeVisible();
  });

  it("with real money (`money.demo` false) there is no demo-money question", async () => {
    mock.db.config.money = { ...mock.db.config.money, demo: false };
    await open();
    await screen.findByRole("link", { name: "Call us" });
    expect(screen.getByRole("button", { name: "Lost your phone?" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "How do I get more demo money?" })).toBeNull();
  });

  it("Lost your phone? opens the report with My account chosen", async () => {
    await open();
    fireEvent.click(screen.getByRole("button", { name: "Lost your phone?" }));
    fireEvent.click(screen.getByRole("button", { name: "Report a problem" }));
    const sheet = await screen.findByRole("dialog");
    expect(within(sheet).getByRole("radio", { name: "My account" })).toBeChecked();
  });

  it("signed out: the row asks to log in and goes to A1; no form", async () => {
    await open(null, { bridge: createTelebirrBridge(undefined) });
    await waitFor(() => expect(reportRow().tagName).toBe("A"));
    // A1 brings the visitor back to Help (F33's `next`).
    expect(reportRow()).toHaveAttribute("href", "/welcome/?next=%2Fhelp%2F");
    expect(text(reportRow())).toContain("Log in to report a problem.");
    expect(screen.queryByRole("dialog")).toBeNull();
  });
  it("signed out from a drop: A1 brings the visitor back to Help with that drop", async () => {
    await open(galaxy().code!, { bridge: createTelebirrBridge(undefined) });
    await waitFor(() => expect(reportRow().tagName).toBe("A"));
    expect(reportRow()).toHaveAttribute(
      "href",
      `/welcome/?next=${encodeURIComponent(`/help/?code=${galaxy().code}`)}`,
    );
  });
});

describe("Report a problem (F34c AC 1; F10d)", () => {
  it("from ?code= the report names the drop; served receipts go with it and are said", async () => {
    await open(galaxy().code!, { answer: myState(RECEIPTS) });
    await waitFor(() => expect(text(reportRow())).toContain("your bids attached"));
    expect(text(reportRow())).toContain(galaxy().product.name);
    await fill();
    expect(within(dialog()).getByText("2 bids attached")).toBeInTheDocument();
    expect(text(dialog())).toContain(`${galaxy().product.name} · ${galaxy().code}`);
    fireEvent.click(primary());
    await within(dialog()).findByText("Our team will look into it and may call you.");
    expect(posts()).toHaveLength(1);
    expect(posts()[0]!.body).toEqual({
      category: "BID",
      message: "My bid didn't show up.",
      dropId: FIXTURE_IDS.galaxy,
      bidIds: RECEIPTS,
    });
  });

  it("a cached /me is never quoted: Send waits for the read made after Help opened, and the newest receipt goes (F55, F51 L3)", async () => {
    // The room's /me from before the last bid (one receipt), still in the cache; the fresh read has both.
    const gate = holdRequests(`/drops/${FIXTURE_IDS.galaxy}/me`);
    await open(galaxy().code!, {
      answer: myState(RECEIPTS),
      delay: gate.delay,
      prepare: (client) =>
        client.setQueryData(
          dropMeQuery({} as ApiClient, FIXTURE_IDS.galaxy).queryKey, // the key alone: nothing is fetched here
          myStateBody(RECEIPTS.slice(0, 1)) as Schemas["MyDropState"], // with its receipt, as 0.13.31 sends
        ),
    });
    // The drop itself is read (its own answer draws the entry-fee question): only the held /me is still out (review M1).
    await screen.findByRole("button", { name: "Why is there an entry fee?" });
    await fill();
    // While the fresh read is out, the sheet says nothing about bids and can't send.
    expect(within(dialog()).queryByText(/bids? attached/)).toBeNull();
    expect(primary()).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(primary());
    await latch();
    expect(posts()).toHaveLength(0);
    gate.release();
    expect(await within(dialog()).findByText("2 bids attached")).toBeInTheDocument();
    fireEvent.click(primary());
    await within(dialog()).findByText("Our team will look into it and may call you.");
    expect(posts()).toHaveLength(1);
    expect(posts()[0]!.body).toMatchObject({ dropId: FIXTURE_IDS.galaxy, bidIds: RECEIPTS });
  });

  it("the fresh /me read fails while an older one is cached: the failed line and Try again, never the cached receipt (F55, review M3)", async () => {
    // The first /me read after Help opened gets no answer (a network error); the next one, both receipts.
    let reads = 0;
    const fresh = myState(RECEIPTS);
    await open(galaxy().code!, {
      answer: (path) => {
        if (!/^\/drops\/[^/]+\/me$/.test(path)) return undefined;
        reads += 1;
        return reads === 1 ? Response.error() : fresh(path);
      },
      prepare: (client) => {
        client.setDefaultOptions({ queries: { retry: false } });
        client.setQueryData(
          dropMeQuery({} as ApiClient, FIXTURE_IDS.galaxy).queryKey,
          myStateBody(RECEIPTS.slice(0, 1)) as Schemas["MyDropState"],
        );
      },
    });
    await waitFor(() => expect(text(reportRow())).toContain("Something went wrong"));
    await fill();
    expect(within(dialog()).queryByText(/bids? attached/)).toBeNull();
    expect(primary()).toHaveAttribute("aria-disabled", "true");
    // Try again reads it afresh: both receipts, and they go.
    fireEvent.click(within(dialog()).getAllByRole("button", { name: "Try again" })[0]!);
    expect(await within(dialog()).findByText("2 bids attached")).toBeInTheDocument();
    fireEvent.click(primary());
    await within(dialog()).findByText("Our team will look into it and may call you.");
    expect(posts()[0]!.body).toMatchObject({ dropId: FIXTURE_IDS.galaxy, bidIds: RECEIPTS });
  });

  it("receipts not served (an API before 0.13.31): the drop goes alone, and no bids are said to be attached", async () => {
    await open(galaxy().code!.toLowerCase(), { answer: myState(null) });
    await waitFor(() => expect(text(reportRow())).toContain(galaxy().product.name));
    expect(text(reportRow())).not.toContain("your bids attached");
    await fill();
    expect(within(dialog()).queryByText(/bids? attached/)).toBeNull();
    fireEvent.click(primary());
    await within(dialog()).findByText("Our team will look into it and may call you.");
    expect(posts()[0]!.body).toEqual({
      category: "BID",
      message: "My bid didn't show up.",
      dropId: FIXTURE_IDS.galaxy,
    });
  });

  it("no receipts (a cancelled drop: its refund ended the registration; or no bid yet): the drop goes alone (0.13.31; F51)", async () => {
    // A cancelled drop's /me as 0.13.31 answers it: not registered, zero counts, no receipts (review C4).
    const cancelled = (path: string) =>
      /^\/drops\/[^/]+\/me$/.test(path)
        ? Response.json({
            isRegistered: false,
            entryPaidSantim: 0,
            bidsUsed: 0,
            maxBids: 10,
            bids: [],
            spentSantim: 0,
            nextBidNumber: null,
            nextFeeSantim: null,
            isLeader: false,
          } satisfies Schemas["MyDropState"])
        : undefined;
    await open(galaxy().code!, { answer: cancelled });
    await waitFor(() => expect(text(reportRow())).toContain(galaxy().product.name));
    expect(text(reportRow())).not.toContain("your bids attached");
    await fill();
    expect(within(dialog()).queryByText(/bids? attached/)).toBeNull();
    fireEvent.click(primary());
    await within(dialog()).findByText("Our team will look into it and may call you.");
    expect(posts()[0]!.body).toEqual({
      category: "BID",
      message: "My bid didn't show up.",
      dropId: FIXTURE_IDS.galaxy,
    });
  });

  it("a FREE_TOKEN receipt (test data before 0.13.2, no money moved) is still a bid to quote: its id goes (F51)", async () => {
    await open(galaxy().code!, { answer: myState(RECEIPTS, "FREE_TOKEN") });
    await waitFor(() => expect(text(reportRow())).toContain("your bids attached"));
    await fill();
    fireEvent.click(primary());
    await within(dialog()).findByText("Our team will look into it and may call you.");
    expect(posts()[0]!.body).toMatchObject({ dropId: FIXTURE_IDS.galaxy, bidIds: RECEIPTS });
  });

  it("the row names the drop's day: a past day as the day (D10)", async () => {
    galaxy().startAt = "2026-11-20T07:00:00.000Z";
    await open(galaxy().code!);
    await waitFor(() => expect(text(reportRow())).toContain(`${galaxy().product.name} · Nov 20`));
  });

  it("a drop starting today reads today", async () => {
    galaxy().startAt = new Date().toISOString();
    await open(galaxy().code!);
    await waitFor(() => expect(text(reportRow())).toContain(`${galaxy().product.name} · today`));
  });

  it("the drop's read failed: the row says so, the sheet holds Send with Try again, and the report then names the drop (review Q2)", async () => {
    mock.use("dropByCode:NETWORK");
    await open(galaxy().code!, {
      prepare: (client) => client.setDefaultOptions({ queries: { retry: false } }),
    });
    await waitFor(() => expect(text(reportRow())).toContain("Something went wrong"));
    await fill();
    expect(within(dialog()).getByRole("alert")).toHaveTextContent("Something went wrong");
    expect(primary()).toHaveAttribute("aria-disabled", "true");
    mock.server.resetHandlers();
    fireEvent.click(within(dialog()).getAllByRole("button", { name: "Try again" })[0]!);
    await waitFor(() =>
      expect(text(dialog())).toContain(`${galaxy().product.name} · ${galaxy().code}`),
    );
    fireEvent.click(primary());
    await within(dialog()).findByRole("heading", { name: "Report sent" });
    expect(posts()[0]!.body).toMatchObject({ dropId: FIXTURE_IDS.galaxy });
  });

  it("from a drop, the first answer quotes that drop's own entry and max, not the default drop's (the owner, F25b)", async () => {
    Object.assign(galaxy(), { entryFeeSantim: 2000, maxSpendSantim: 30000 });
    await open(galaxy().code!);
    const first = screen.getByRole("button", { name: "Why is there an entry fee?" });
    await waitFor(() =>
      expect(text(document.getElementById(first.getAttribute("aria-controls")!))).toBe(
        "The ETB 20 entry fee and bid fees are what let us give the product to the winner. The most one drop can cost you is ETB 300.",
      ),
    );
  });

  it("while that drop is read the first answer waits: never the default's figures first", async () => {
    Object.assign(galaxy(), { entryFeeSantim: 2000, maxSpendSantim: 30000 });
    const gate = holdRequests(`/drops/by-code/${galaxy().code}`);
    await open(galaxy().code!, { delay: gate.delay });
    await screen.findByRole("link", { name: "Call us" }); // /config (the default drop) has answered
    const first = screen.getByRole("button", { name: "Why is there an entry fee?" });
    const answer = () => text(document.getElementById(first.getAttribute("aria-controls")!));
    expect(answer()).not.toContain("ETB");
    gate.release();
    await waitFor(() => expect(answer()).toContain("ETB 300"));
    expect(answer()).not.toContain("ETB 168");
  });

  it("the opened drop's read failed: no entry-fee answer at all, never the default drop's figures in its place (review Q1/M1)", async () => {
    Object.assign(galaxy(), { entryFeeSantim: 2000, maxSpendSantim: 30000 });
    mock.use("dropByCode:NETWORK");
    await open(galaxy().code!, {
      prepare: (client) => client.setDefaultOptions({ queries: { retry: false } }),
    });
    await screen.findByRole("link", { name: "Call us" }); // /config (the default drop) has answered
    await waitFor(() => expect(text(reportRow())).toContain("Something went wrong"));
    expect(screen.queryByRole("button", { name: "Why is there an entry fee?" })).toBeNull();
    expect(document.body.textContent).not.toContain("ETB 168");
  });

  it("a failed /me read keeps the opened drop's own figures (they come from its own answer, review Q1/M1)", async () => {
    Object.assign(galaxy(), { entryFeeSantim: 2000, maxSpendSantim: 30000 });
    mock.use("myDrop:NETWORK");
    await open(galaxy().code!, {
      prepare: (client) => client.setDefaultOptions({ queries: { retry: false } }),
    });
    const first = await screen.findByRole("button", { name: "Why is there an entry fee?" });
    await waitFor(() =>
      expect(text(document.getElementById(first.getAttribute("aria-controls")!))).toContain(
        "The ETB 20 entry fee",
      ),
    );
    expect(text(document.getElementById(first.getAttribute("aria-controls")!))).toContain(
      "ETB 300",
    );
  });

  it("an unknown code quotes the default drop's figures; a free drop has no entry-fee question", async () => {
    const unknown = await open("DR-ZZZZZ");
    const first = screen.getByRole("button", { name: "Why is there an entry fee?" });
    await waitFor(() =>
      expect(text(document.getElementById(first.getAttribute("aria-controls")!))).toContain(
        "The ETB 10 entry fee",
      ),
    );
    unknown.view.unmount();
    galaxy().entryFeeSantim = 0;
    await open(galaxy().code!);
    await waitFor(() => expect(text(reportRow())).toContain(galaxy().product.name));
    expect(screen.queryByRole("button", { name: "Why is there an entry fee?" })).toBeNull();
  });

  it("an unknown code is a report without a drop", async () => {
    await open("DR-ZZZZZ");
    await waitFor(() => expect(text(reportRow())).toContain("Tell us what went wrong."));
    await fill("Something else", "Hello");
    fireEvent.click(primary());
    await within(dialog()).findByText("Our team will look into it and may call you.");
    expect(posts()[0]!.body).toEqual({ category: "OTHER", message: "Hello" });
  });

  it("Send waits for a category and a message that isn't only spaces", async () => {
    await open();
    await waitFor(() => expect(reportRow().tagName).toBe("BUTTON"));
    fireEvent.click(reportRow());
    await screen.findByRole("dialog");
    expect(primary()).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(within(dialog()).getByRole("radio", { name: "A prize" }));
    fireEvent.change(within(dialog()).getByRole("textbox", { name: "What happened?" }), {
      target: { value: "   " },
    });
    expect(primary()).toHaveAttribute("aria-disabled", "true");
    fireEvent.change(within(dialog()).getByRole("textbox", { name: "What happened?" }), {
      target: { value: "It didn't arrive." },
    });
    expect(primary()).not.toHaveAttribute("aria-disabled");
  });

  it("Sent shows the server's case id; Back to Help closes, and the next report is a new one with a new key", async () => {
    await open();
    await fill();
    fireEvent.click(primary());
    await within(dialog()).findByRole("heading", { name: "Report sent" });
    const caseId = mock.db.supportCases[0]!.caseId;
    expect(within(dialog()).getByRole("status")).toHaveTextContent(`Reference: ${caseId}`);
    // The id in one piece (design review D1).
    expect(within(dialog()).getByText(caseId)).toHaveClass("whitespace-nowrap");
    // The message is never echoed back.
    expect(text(dialog())).not.toContain("My bid didn't show up.");
    fireEvent.click(within(dialog()).getByRole("button", { name: "Back to Help" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await fill();
    fireEvent.click(primary());
    await within(dialog()).findByRole("heading", { name: "Report sent" });
    expect(posts()).toHaveLength(2);
    expect(posts()[1]!.idempotencyKey).not.toBe(posts()[0]!.idempotencyKey);
  });

  it("no answer: resent once on its own, then Try again with the same key; a changed report gets a new key", async () => {
    await open();
    mock.use("support:NETWORK");
    await fill();
    fireEvent.click(primary());
    await waitFor(() =>
      expect(alertLine()).toHaveTextContent(
        "We couldn't confirm your report was sent. Try again: it won't be sent twice.",
      ),
    );
    // The automatic resend went with the same key.
    expect(posts()).toHaveLength(2);
    expect(posts()[1]!.idempotencyKey).toBe(posts()[0]!.idempotencyKey);
    // The form keeps what was typed.
    expect(within(dialog()).getByRole("textbox", { name: "What happened?" })).toHaveValue(
      "My bid didn't show up.",
    );
    await latch();
    fireEvent.click(primary());
    await waitFor(() => expect(posts()).toHaveLength(4));
    expect(posts()[2]!.idempotencyKey).toBe(posts()[0]!.idempotencyKey);
    await latch();
    fireEvent.change(within(dialog()).getByRole("textbox", { name: "What happened?" }), {
      target: { value: "My bid didn't show up at 9:00." },
    });
    mock.server.resetHandlers();
    fireEvent.click(primary());
    await within(dialog()).findByRole("heading", { name: "Report sent" });
    expect(posts()).toHaveLength(5);
    expect(posts()[4]!.idempotencyKey).not.toBe(posts()[0]!.idempotencyKey);
  });

  it("503 INTERNAL + Retry-After (the busy key, 0.13.22) goes again after the wait with the same key, and lands", async () => {
    await open();
    mock.use("support:INTERNAL", { once: true });
    await fill();
    fireEvent.click(primary());
    await within(dialog()).findByRole("heading", { name: "Report sent" }, { timeout: 4000 });
    expect(posts()).toHaveLength(2);
    expect(posts()[0]!.status).toBe(503);
    expect(posts()[1]!.idempotencyKey).toBe(posts()[0]!.idempotencyKey);
  });

  it("still busy after the resend: its line, and Try again keeps the key", async () => {
    await open();
    mock.use("support:INTERNAL");
    await fill();
    fireEvent.click(primary());
    await waitFor(
      () => expect(alertLine()).toHaveTextContent("We're busy right now. Try again in a moment."),
      { timeout: 4000 },
    );
    mock.server.resetHandlers();
    await latch();
    fireEvent.click(primary());
    await within(dialog()).findByRole("heading", { name: "Report sent" });
    expect(new Set(posts().map((post) => post.idempotencyKey)).size).toBe(1);
  });

  it.each([
    ["support:FORBIDDEN", "Your account can't send reports right now. Call us instead."],
    ["support:VALIDATION", "We couldn't send this report. Check your message and try again."],
  ] as const)("%s: its own line, and the next send is a new key", async (scenario, line) => {
    await open();
    mock.use(scenario, { once: true });
    await fill();
    fireEvent.click(primary());
    await waitFor(() => expect(alertLine()).toHaveTextContent(line));
    expect(posts()).toHaveLength(1);
    await latch();
    fireEvent.click(primary());
    await within(dialog()).findByRole("heading", { name: "Report sent" });
    expect(posts()[1]!.idempotencyKey).not.toBe(posts()[0]!.idempotencyKey);
  });

  it("a short 429 (Retry-After 1 s) is resent once on its own with the same key, and lands (D4)", async () => {
    await open();
    mock.use("support:RATE_LIMITED", { once: true, retryAfterS: 1 });
    await fill();
    fireEvent.click(primary());
    await within(dialog()).findByRole("heading", { name: "Report sent" }, { timeout: 4000 });
    expect(posts()).toHaveLength(2);
    expect(posts()[1]!.idempotencyKey).toBe(posts()[0]!.idempotencyKey);
  });

  it("the case stored, its answer lost: the kept key's resend gets that case back, and there is one (review Q3)", async () => {
    await open();
    mock.use("support:LOST", { once: true });
    await fill();
    fireEvent.click(primary());
    await within(dialog()).findByRole("heading", { name: "Report sent" });
    expect(mock.db.supportCases).toHaveLength(1);
    expect(within(dialog()).getByText(mock.db.supportCases[0]!.caseId)).toBeInTheDocument();
    expect(new Set(posts().map((post) => post.idempotencyKey)).size).toBe(1);
  });

  it("429 with a long wait: its line with Retry-After's time, and Try again keeps the key", async () => {
    await open();
    mock.use("support:RATE_LIMITED", { once: true, retryAfterS: 30 });
    await fill();
    fireEvent.click(primary());
    await waitFor(() =>
      expect(alertLine()).toHaveTextContent("Too many reports for now. Try again in 0:30."),
    );
    expect(posts()).toHaveLength(1);
    await latch();
    fireEvent.click(primary());
    await within(dialog()).findByRole("heading", { name: "Report sent" });
    expect(posts()[1]!.idempotencyKey).toBe(posts()[0]!.idempotencyKey);
  });
});
