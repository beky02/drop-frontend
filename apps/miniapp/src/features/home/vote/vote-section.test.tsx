// F81: "You pick the next prize" on both Homes — no poll, no section; a guest's percents and Sign in to vote; a
// signed-in vote locked until the server answers, its 201 written into the caches (no re-read), one key per tap reused
// by Try again; each error answer (401, 403, 409, 410, 404, 422/429/503/network); a choice for another poll not shown.
import { queryKeys, type Schemas } from "@drop/api";
import { POLL_IDS } from "@drop/api/mocks";
import { setupMockServer } from "@drop/api/mocks/node";
import { createMockTelebirr } from "@drop/telebirr/mock";
import type { QueryClient } from "@tanstack/react-query";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { holdRequests, openScreen } from "../../../test/screen";
import { LiveSlotsProvider } from "../../drops/live-slots";
import { VoteSection } from "./vote-section";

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

const mock = setupMockServer();
beforeAll(() => mock.listen());
afterEach(() => {
  mock.reset();
  window.history.replaceState(null, "", "/");
});
afterAll(() => mock.close());

/** Outside telebirr with no session: the guest (F23a). */
const asGuest = {
  bridge: Object.assign(createMockTelebirr(), { isInTelebirr: () => false }),
};

type Options = Parameters<typeof openScreen>[1];
/** The read without the app's query retries (two after a 5xx), so a test reaches its error state. */
const noRetry = (client: QueryClient) =>
  client.setQueryDefaults(queryKeys.currentPoll, { retry: false });
const open = (guest: boolean | Options = false, options: Options = {}) =>
  typeof guest === "object" ? openAs(false, guest) : openAs(guest, options);
const openAs = (guest: boolean, options: Options) =>
  openScreen(
    (deps) => (
      // Home's provider: the guest's end day reads the server minute through it.
      <LiveSlotsProvider>
        <VoteSection guest={guest} deps={deps} />
      </LiveSlotsProvider>
    ),
    {
      mocked: true,
      ...(guest ? asGuest : {}),
      ...options,
    },
  );

const section = () => screen.queryByRole("region", { name: "You pick the next prize" });
const ops = (op: string) => mock.log.filter((entry) => entry.op === op);
const votes = () => ops("POST /polls/{pollId}/votes");
const keys = () => votes().map((entry) => entry.idempotencyKey);
const option = (name: string) => screen.getByRole("button", { name: new RegExp(`^${name}`) });
const tap = (name: string) => fireEvent.click(option(name));
const VOTED_IPHONE = "You voted for iPhone 17 · results update live";
/** Lets the query cache's batched notifications (and a queued mutation) reach the screen. */
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 100)));

describe("the read (F81 scope 2)", () => {
  it("{poll: null} draws no section", async () => {
    mock.db.currentPollId = null;
    await open();
    await waitFor(() => expect(ops("GET /polls/current")[0]?.status).toBe(200));
    await settle();
    expect(section()).toBeNull();
  });

  it("a failed read draws no section", async () => {
    mock.use("currentPoll:INTERNAL", { retryAfterS: 1 });
    const { client } = await open({ prepare: noRetry });
    // The read's own error state (no retry here), not a read still pending (review Q1).
    await waitFor(() => expect(client.getQueryState(queryKeys.currentPoll)?.status).toBe("error"));
    expect(ops("GET /polls/current").map((entry) => entry.status)).toEqual([503]);
    expect(section()).toBeNull();
  });

  it("read without a token, signed in too", async () => {
    await open();
    await screen.findByRole("region", { name: "You pick the next prize" });
    expect(ops("GET /polls/current").map((entry) => entry.authenticated)).toEqual([false]);
  });
});

describe("a guest (FRONTEND §2 item 9)", () => {
  it("the prizes with their percents, no choice, Sign in to vote to the sign-in sheet, the votes so far and the end day", async () => {
    await open(true);
    const card = await screen.findByRole("region", { name: "You pick the next prize" });
    expect(card).toHaveTextContent("Most votes drops next month. One vote each.");
    const rows = within(card).getAllByRole("listitem");
    expect(rows).toHaveLength(3);
    for (const [row, [label, percent]] of rows.map(
      (row, i) =>
        [
          row,
          [
            ["iPhone 17", "42%"],
            ["Bajaj three-wheeler", "31%"],
            ["Juice bar kit", "27%"],
          ][i]!,
        ] as const,
    )) {
      expect(within(row).getByText(label!)).toBeInTheDocument();
      expect(within(row).getByText(percent!)).toBeInTheDocument();
    }
    expect(rows.map((row) => row.querySelector<HTMLElement>("[data-bar]")?.style.width)).toEqual([
      "42%",
      "31%",
      "27%",
    ]);
    expect(card.querySelector("[aria-current]")).toBeNull();
    expect(within(card).queryAllByRole("button")).toEqual([]);
    expect(within(card).getByRole("link", { name: "Sign in to vote" })).toHaveAttribute(
      "href",
      "/?sheet=signin&step=start&reason=general",
    );
    // The mock's poll ends in 3 days: its weekday, in Addis time.
    const day = new Intl.DateTimeFormat("en", {
      weekday: "long",
      timeZone: "Africa/Addis_Ababa",
    }).format(Date.parse(mock.db.polls[POLL_IDS.poll]!.endsAt));
    expect(card).toHaveTextContent(`2,318 votes so far · voting ends ${day}`);
    expect(votes()).toEqual([]);
  });
});

describe("signed in (FRONTEND §4 item 8)", () => {
  it("before the vote: each prize a button, no bars or percents, Tap a prize to vote", async () => {
    await open();
    const card = await screen.findByRole("region", { name: "You pick the next prize" });
    expect(
      within(card)
        .getAllByRole("button")
        .map((button) => button.textContent),
    ).toEqual(["iPhone 17", "Bajaj three-wheeler", "Juice bar kit"]);
    expect(card.querySelector("[data-bar]")).toBeNull();
    expect(card).not.toHaveTextContent("%");
    expect(card).toHaveTextContent("Tap a prize to vote · 2,318 votes so far");
  });

  it("a vote locks every row until the 201 (the tapped one busy), then writes poll and choice with no re-read", async () => {
    const gate = holdRequests();
    const { client } = await open(false, { delay: gate.delay });
    await screen.findByRole("region", { name: "You pick the next prize" });
    gate.hold(`/polls/${POLL_IDS.poll}/votes`);
    tap("iPhone 17");
    await waitFor(() => expect(option("iPhone 17")).toHaveAttribute("aria-busy", "true"));
    for (const name of ["iPhone 17", "Bajaj three-wheeler", "Juice bar kit"]) {
      expect(option(name)).toHaveAttribute("aria-disabled", "true");
    }
    // Nothing shows the vote before the server says so; a second tap sends nothing.
    expect(screen.queryByText(VOTED_IPHONE)).toBeNull();
    tap("Bajaj three-wheeler");
    // Not even queued behind the first (a scoped second mutate would be in the cache at once: review Q5).
    expect(client.getMutationCache().getAll()).toHaveLength(1);
    // Later requests to the path go at once: a second tap that got through would be sent after the first's answer.
    gate.unhold(`/polls/${POLL_IDS.poll}/votes`);
    gate.release();
    expect(await screen.findByText(VOTED_IPHONE)).toBeInTheDocument();
    await settle(); // a second tap that got through would go now, after the first's answer
    const card = section()!;
    const mine = card.querySelector('[aria-current="true"]')!;
    expect(mine).toHaveTextContent("iPhone 17");
    expect(within(card).queryAllByRole("button")).toEqual([]);
    // The 201's totals (975 of 2,319) written over the poll: percents now, and the bars (review Q6).
    expect(
      client.getQueryData<{ poll: Schemas["Poll"] }>(queryKeys.currentPoll)?.poll.totalVotes,
    ).toBe(2319);
    expect(card).toHaveTextContent("42%");
    expect(card.querySelectorAll("[data-bar]")).toHaveLength(3);
    expect(votes()).toHaveLength(1);
    expect(votes()[0]!.body).toEqual({ optionId: POLL_IDS.iphone });
    expect(ops("GET /polls/current")).toHaveLength(1);
    expect(ops("GET /me")).toHaveLength(1);
  });

  it("one key per tap: Try again sends the same key; another prize after an error is a new key", async () => {
    mock.use("pollVote:NETWORK", { once: true });
    await open();
    await screen.findByRole("region", { name: "You pick the next prize" });
    tap("iPhone 17");
    expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText(VOTED_IPHONE)).toBeInTheDocument();
    const [first, again] = keys();
    expect(again).toBe(first);
    expect(keys()).toHaveLength(2);
  });

  it("a new tap on the same prize after no answer reuses its key; another prize makes a new one", async () => {
    mock.use("pollVote:VALIDATION", { once: true });
    mock.use("pollVote:NETWORK", { once: true });
    await open();
    await screen.findByRole("region", { name: "You pick the next prize" });
    tap("Juice bar kit"); // NETWORK
    await screen.findByRole("alert");
    tap("Juice bar kit"); // VALIDATION, same key
    await waitFor(() => expect(votes()).toHaveLength(2));
    await screen.findByRole("alert");
    tap("Bajaj three-wheeler"); // a new action
    expect(await screen.findByText(/You voted for Bajaj three-wheeler/)).toBeInTheDocument();
    const [a, b, c] = keys();
    expect(b).toBe(a);
    expect(c).not.toBe(a);
  });

  it.each([
    ["422", "pollVote:VALIDATION", {}],
    ["429 (a wait too long to resend alone)", "pollVote:RATE_LIMITED", { retryAfterS: 30 }],
    ["503 (busy, too long to resend alone)", "pollVote:INTERNAL", { retryAfterS: 30 }],
    ["no answer", "pollVote:NETWORK", {}],
  ] as const)(
    "%s: the usual inline error, the key kept for Try again",
    async (_, scenario, options) => {
      mock.use(scenario, { once: true, ...options });
      await open();
      await screen.findByRole("region", { name: "You pick the next prize" });
      tap("iPhone 17");
      expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong");
      expect(option("iPhone 17")).not.toHaveAttribute("aria-busy");
      fireEvent.click(screen.getByRole("button", { name: "Try again" }));
      expect(await screen.findByText(VOTED_IPHONE)).toBeInTheDocument();
      expect(new Set(keys()).size).toBe(1);
    },
  );

  it("401: the sign-in sheet over this page (general, no next); no inline error", async () => {
    mock.use("pollVote:UNAUTHENTICATED");
    await open();
    await screen.findByRole("region", { name: "You pick the next prize" });
    tap("iPhone 17");
    await waitFor(() => expect(window.location.search).toContain("sheet=signin"));
    const params = new URLSearchParams(window.location.search);
    expect([params.get("reason"), params.get("next")]).toEqual(["general", null]);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("403 CONSENT_REQUIRED: the app asks for consent again (A1); no inline error, nothing counted", async () => {
    mock.use("pollVote:CONSENT_REQUIRED", { once: true });
    const { session } = await open();
    await screen.findByRole("region", { name: "You pick the next prize" });
    tap("iPhone 17");
    await waitFor(() => expect(session.getSnapshot().consentRequired).toBe(true));
    expect(mock.db.pollVotes).toEqual({});
    act(() => session.markConsented());
    await screen.findByRole("region", { name: "You pick the next prize" });
    expect(screen.queryByRole("alert")).toBeNull();
    // The vote after consent is a new action with a new key (plan D8; A1 replaced the page, so the section is new too).
    tap("iPhone 17");
    expect(await screen.findByText(VOTED_IPHONE)).toBeInTheDocument();
    const [refused, accepted] = keys();
    expect(accepted).not.toBe(refused);
  });

  it("409 ALREADY_VOTED: your first vote shows, /me read once because our copy had none", async () => {
    await open();
    await screen.findByRole("region", { name: "You pick the next prize" });
    // Voted on another phone meanwhile: the server has it, our /me doesn't.
    mock.db.pollVotes[POLL_IDS.poll] = POLL_IDS.bajaj;
    tap("iPhone 17");
    expect(
      await screen.findByText("You voted for Bajaj three-wheeler · results update live"),
    ).toBeInTheDocument();
    expect(votes().map((entry) => entry.status)).toEqual([409]);
    expect(ops("GET /me")).toHaveLength(2);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("403 FORBIDDEN (a suspended account): the usual inline error; it ended the action, so Try again is a new key (review Q7)", async () => {
    mock.use("pollVote:FORBIDDEN", { once: true });
    await open();
    await screen.findByRole("region", { name: "You pick the next prize" });
    tap("iPhone 17");
    expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText(VOTED_IPHONE)).toBeInTheDocument();
    const [refused, accepted] = keys();
    expect(accepted).not.toBe(refused);
  });

  it("a short 429 goes again once by itself after its Retry-After, with the same key; no error shown (review Q7)", async () => {
    mock.use("pollVote:RATE_LIMITED", { once: true, retryAfterS: 1 });
    await open();
    await screen.findByRole("region", { name: "You pick the next prize" });
    tap("iPhone 17");
    expect(await screen.findByText(VOTED_IPHONE, undefined, { timeout: 3000 })).toBeInTheDocument();
    expect(votes().map((entry) => entry.status)).toEqual([429, 201]);
    expect(new Set(keys()).size).toBe(1);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it.each([
    ["410 POLL_CLOSED", "pollVote:POLL_CLOSED"],
    ["404 NOT_FOUND", "pollVote:NOT_FOUND"],
  ] as const)(
    "%s: the section goes at once, stays gone while a shared copy still shows the poll; nothing read",
    async (_, scenario) => {
      mock.use(scenario, { once: true });
      const { client } = await open();
      await screen.findByRole("region", { name: "You pick the next prize" });
      tap("iPhone 17");
      await waitFor(() => expect(section()).toBeNull());
      expect(ops("GET /polls/current")).toHaveLength(1);
      // A shared copy up to 30 s old still shows it: still no section.
      const poll = mock.db.polls[POLL_IDS.poll]!;
      act(() => client.setQueryData(queryKeys.currentPoll, { poll }));
      await settle();
      expect(client.getQueryData(queryKeys.currentPoll)).toEqual({ poll });
      expect(section()).toBeNull();
    },
  );

  it("a choice for another poll isn't shown: Tap a prize, the buttons", async () => {
    const { client } = await open();
    await screen.findByRole("region", { name: "You pick the next prize" });
    act(() =>
      client.setQueryData<Schemas["Me"]>(queryKeys.me, (me) =>
        me
          ? {
              ...me,
              openPollChoice: {
                pollId: "90110000-0000-4000-8000-0000000000ee",
                optionId: POLL_IDS.iphone,
              },
            }
          : me,
      ),
    );
    await settle();
    expect(client.getQueryData<Schemas["Me"]>(queryKeys.me)?.openPollChoice?.optionId).toBe(
      POLL_IDS.iphone,
    );
    expect(section()).toHaveTextContent("Tap a prize to vote");
    expect(within(section()!).getAllByRole("button")).toHaveLength(3);
    expect(screen.queryByText(VOTED_IPHONE)).toBeNull();
  });

  it("a choice for this poll from /me: after the vote at once, no button", async () => {
    mock.db.pollVotes[POLL_IDS.poll] = POLL_IDS.iphone;
    await open();
    expect(await screen.findByText(VOTED_IPHONE)).toBeInTheDocument();
    expect(within(section()!).queryAllByRole("button")).toEqual([]);
  });
});
