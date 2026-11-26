// E1–E3 and G7, the claim (F09), on the app's real wiring: the session, the QueryClient, SessionGate and the shared mock
// API, whose sample claim is Selam_42's for FIXTURE_IDS.won (UNCLAIMED, Selam Tesfaye, the account's own number).
// Other statuses are set on `mock.db.claims`. Fake timers drive the 30 s ask-again and the queries' retries.
import type { Schemas } from "@drop/api";
import { FIXTURE_IDS, createMockApi, type MockApi } from "@drop/api/mocks";
import { FAKE_LIVE_URL, createFakeLive } from "@drop/live/testing";
import { act, fireEvent, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TAP_LATCH_MS } from "@drop/ui";
import { PAGE_MESSAGES } from "../../lib/page-messages";
import { renderLiveRoom } from "../../test/live-room";
import { ClaimRoute } from "./claim-screen";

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
  usePathname: () => "/claim/",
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

const { won: WON, lost: LOST } = FIXTURE_IDS;
type Claim = Schemas["Claim"];

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(Date.UTC(2026, 10, 24, 9, 0, 0));
});
afterEach(() => {
  vi.useRealTimers();
});

const run = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
/** Text with the no-break spaces that keep numbers whole read as spaces. */
const text = (node: Element | null | undefined) =>
  node?.textContent?.replaceAll("\u00a0", " ") ?? "";
const main = () => screen.getByRole("main");
const title = () => screen.getByRole("heading", { level: 2 });
const awardReads = (mock: MockApi) =>
  mock.log.filter((entry) => entry.op === "GET /awards/{dropId}").length;
const writes = (mock: MockApi, op: "claim" | "callback") =>
  mock.log.filter((entry) => entry.op === `POST /awards/{dropId}/${op}`);
const phoneField = () => screen.getByRole("textbox", { name: "Phone number to call" });

/** One page load of `/claim?id=`, with the sample claim changed first. */
async function open(
  id: string,
  change: Partial<Claim> = {},
  mock: MockApi = createMockApi({ liveUrl: FAKE_LIVE_URL }),
  options: { delay?: (path: string) => Promise<void> | undefined; locale?: "am" | "en" } = {},
) {
  if (mock.db.claims[WON]) Object.assign(mock.db.claims[WON]!, change);
  navigation.setUrl(`/claim/?id=${id}`);
  const page = await renderLiveRoom(createFakeLive(), {
    mock,
    delay: options.delay,
    locale: options.locale,
    route: ({ api, session }) => <ClaimRoute api={api} session={session} />,
    copy: PAGE_MESSAGES.claim,
  });
  await run(50);
  return page;
}

async function type(value: string) {
  fireEvent.change(phoneField(), { target: { value } });
}
/** Tap a button and let the answer land; then wait out the button's tap latch, so the next tap counts. */
async function submit(name: string | RegExp) {
  fireEvent.click(screen.getByRole("button", { name }));
  await run(TAP_LATCH_MS);
}

describe("E1: confirm the details (F09 AC 1)", () => {
  it("E1 shows the KYC name as text, never a field, and sends only the contact phone", async () => {
    const page = await open(WON);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Your prize");
    expect(title()).toHaveTextContent("Confirm your details");
    expect(
      screen.getByText("We'll call you to arrange delivery of your Galaxy A17."),
    ).toBeInTheDocument();
    // The name is the API's KYC name, shown as text: the only field on the page is the phone.
    expect(screen.getByText("Selam Tesfaye")).toBeInTheDocument();
    expect(screen.getAllByRole("textbox")).toEqual([phoneField()]);
    expect(phoneField()).toHaveValue(page.mock.db.claims[WON]!.contactPhone);
    expect(screen.getByText("Confirm by Dec 5")).toBeInTheDocument();
    // The page's own load: focus stays where the page put it (review Q6).
    expect(document.activeElement).not.toBe(title());

    await type("0911 223 344");
    await submit("Confirm details");

    const [sent] = writes(page.mock, "claim");
    expect(Object.keys(sent!.body as object)).toEqual(["contactPhone"]);
    expect(page.mock.db.claims[WON]).toMatchObject({
      status: "DETAILS_CONFIRMED",
      contactPhone: "+251911223344",
      recipientName: "Selam Tesfaye",
    });
    // E2, with the number just confirmed (in full: E2 is the user's own).
    expect(title()).toHaveTextContent("We'll call you");
    expect(text(main())).toContain("+251 911 223 344");
  });

  it("refuses a number that isn't an Ethiopian mobile one, and sends nothing", async () => {
    const page = await open(WON);
    await type("12345");
    await submit("Confirm details");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Enter an Ethiopian mobile number, like 0912 345 678.",
    );
    expect(phoneField()).toHaveAttribute("aria-invalid", "true");
    expect(writes(page.mock, "claim")).toHaveLength(0);
    // Typing again clears it.
    await type("0912");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("a 422 from the server shows the same field error", async () => {
    const page = await open(WON);
    page.use("claim:VALIDATION", { once: true });
    await submit("Confirm details");
    expect(writes(page.mock, "claim")).toHaveLength(1);
    expect(screen.getByRole("alert")).toHaveTextContent("Enter an Ethiopian mobile number");
    expect(title()).toHaveTextContent("Confirm your details");
  });

  it("stays busy until the re-read lands, so E1's button never comes back before E2", async () => {
    let release: () => void = () => {};
    let hold = false;
    const page = await open(WON, {}, undefined, {
      delay: (path) =>
        hold && path === `/awards/${WON}`
          ? new Promise<void>((resolve) => (release = resolve))
          : undefined,
    });
    hold = true;
    await submit("Confirm details");
    expect(writes(page.mock, "claim")).toHaveLength(1);
    expect(page.mock.db.claims[WON]!.status).toBe("DETAILS_CONFIRMED");
    // The server answered; the re-read is held: still E1, its button busy.
    expect(title()).toHaveTextContent("Confirm your details");
    expect(screen.getByRole("button", { name: /Confirm details/ })).toHaveAttribute(
      "aria-busy",
      "true",
    );
    hold = false;
    release();
    await run(50);
    expect(title()).toHaveTextContent("We'll call you");
  });
});

describe("one Idempotency-Key per action", () => {
  it("a lost answer is resent with the same key; a new number gets a new key", async () => {
    const page = await open(WON);
    page.use("claim:LOST", { once: true });
    await submit("Confirm details");
    const [first, resent] = writes(page.mock, "claim");
    expect(resent?.idempotencyKey).toBe(first?.idempotencyKey);
    expect(resent?.replayed).toBe(true);
    expect(title()).toHaveTextContent("We'll call you");

    fireEvent.click(screen.getByRole("button", { name: "Change phone number" }));
    await type("0711 223 389");
    await submit("Save number");
    const third = writes(page.mock, "claim")[2];
    expect(third?.idempotencyKey).not.toBe(first?.idempotencyKey);
    expect(page.mock.db.claims[WON]!.contactPhone).toBe("+251711223389");
  });

  it("after no answer, the next tap of the same number sends the same key; another number a new one", async () => {
    const page = await open(WON);
    page.use("claim:NETWORK");
    await submit("Confirm details");
    // Sent, resent once, then no answer: say so; the button stays.
    expect(writes(page.mock, "claim")).toHaveLength(2);
    expect(screen.getByRole("alert")).toHaveTextContent("You're offline.");
    const key = writes(page.mock, "claim")[0]!.idempotencyKey;

    await submit("Confirm details");
    expect(writes(page.mock, "claim").map((entry) => entry.idempotencyKey)).toEqual([
      key,
      key,
      key,
      key,
    ]);

    await type("0911 223 344");
    await submit("Confirm details");
    expect(writes(page.mock, "claim")[4]!.idempotencyKey).not.toBe(key);
  });

  it("a 503 says it couldn't save; the next tap resends the same key and lands", async () => {
    const page = await open(WON);
    page.use("claim:INTERNAL", { once: true });
    await submit("Confirm details");
    expect(screen.getByRole("alert")).toHaveTextContent("We couldn't save this. Please try again.");
    await submit("Confirm details");
    const [first, second] = writes(page.mock, "claim");
    expect(second?.idempotencyKey).toBe(first?.idempotencyKey);
    expect(title()).toHaveTextContent("We'll call you");
  });
});

describe("each claim status (F09 AC 2)", () => {
  it("E2 for DETAILS_CONFIRMED and CALLBACK_REQUESTED: the number, the steps, the support line", async () => {
    for (const status of ["DETAILS_CONFIRMED", "CALLBACK_REQUESTED"] as const) {
      const page = await open(WON, { status, contactPhone: "+251912345142" });
      expect(title()).toHaveTextContent("We'll call you");
      expect(
        screen.getByText(
          "Our team will call Selam Tesfaye on this number to arrange delivery of your Galaxy A17.",
        ),
      ).toBeInTheDocument();
      expect(text(main())).toContain("+251 912 345 142");
      const steps = within(screen.getByRole("list")).getAllByRole("listitem");
      expect(steps.map((step) => text(step.querySelector("p")))).toEqual([
        "We call you",
        "We agree a delivery time and place",
        "You show an ID matching your telebirr name and receive the prize",
      ]);
      expect(steps[0]).toHaveAttribute("aria-current", "step");
      expect(text(main())).toContain("Calls come from [SUPPORT NUMBER]");
      expect(screen.getByText("We'll never ask for your telebirr PIN.")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Change phone number" })).toBeInTheDocument();
      page.view.unmount();
    }
  });

  it.each([
    ["CALLING", "We're calling you", {}],
    [
      "DELIVERY_AGREED",
      "Delivery agreed",
      { agreedSlot: { at: "2026-11-26T08:00:00Z", place: "Bole, Addis Ababa" } },
    ],
    ["OUT_FOR_DELIVERY", "On its way", {}],
  ] as const)("E3 for %s: the timeline at its step", async (status, current, change) => {
    await open(WON, { status, attempts: 1, ...change });
    expect(title()).toHaveTextContent("Prize status");
    const steps = within(screen.getByRole("list")).getAllByRole("listitem");
    expect(steps).toHaveLength(5);
    expect(steps.find((step) => step.getAttribute("aria-current") === "step")).toHaveTextContent(
      current,
    );
    expect(
      screen.getByText("Have an ID ready that matches your telebirr name."),
    ).toBeInTheDocument();
    if (status === "DELIVERY_AGREED") {
      // The place on its own line under the time (review D3).
      const [time, place] = [...steps[2]!.querySelectorAll("span.block")].map((line) => text(line));
      expect([time, place]).toEqual(["Nov 26, 11:00 AM", "Bole, Addis Ababa"]);
    }
    // E3 is not E1/E2: no phone number (rule 9).
    expect(text(main())).not.toMatch(/\d{3}/);
  });

  it("E3 for DELIVERED: every step done, with the date; the slot's time alone once its place was deleted", async () => {
    await open(WON, {
      status: "DELIVERED",
      agreedSlot: { at: "2026-11-26T08:00:00Z", place: null },
      deliveredAt: "2026-11-26T08:20:00Z",
      contactPhone: null,
    });
    expect(title()).toHaveTextContent("Prize status");
    const steps = within(screen.getByRole("list")).getAllByRole("listitem");
    expect(steps.every((step) => step.dataset.state === "done")).toBe(true);
    expect(text(steps[2])).toContain("Nov 26, 11:00 AM");
    expect(text(steps[2])).not.toContain("·");
    expect(text(steps[4])).toContain("Nov 26, 11:20 AM");
    expect(screen.queryByText("Have an ID ready that matches your telebirr name.")).toBeNull();
    expect(text(main())).toContain("Questions? Call [SUPPORT NUMBER]");
    expect(text(main())).not.toContain("Calls come from");
  });

  it("forfeited: the claim has ended", async () => {
    // Forfeited after a confirm, the number is still kept (90 days): never on this screen (rule 9).
    await open(WON, { status: "FORFEITED", contactPhone: "+251711223389" });
    expect(text(main())).not.toMatch(/\d{3}/);
    expect(title()).toHaveTextContent("This prize can't be claimed any more");
    expect(screen.getByText("The claim for your Galaxy A17 has ended.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "See upcoming drops" })).toHaveAttribute(
      "href",
      "/?tab=upcoming",
    );
  });

  it("asks again every 30 s while on the page and follows the new status", async () => {
    const page = await open(WON, { status: "DETAILS_CONFIRMED" });
    expect(awardReads(page.mock)).toBe(1);
    await run(29_900);
    expect(awardReads(page.mock)).toBe(1);
    page.mock.db.claims[WON]!.status = "CALLING";
    await run(100);
    expect(awardReads(page.mock)).toBe(2);
    expect(title()).toHaveTextContent("Prize status");
    expect(document.activeElement).toBe(title()); // the screen changed under the user (review Q6)
    await run(30_000);
    expect(awardReads(page.mock)).toBe(3);
  });

  it.each(["DELIVERED", "FORFEITED"] as const)(
    "stops asking once %s (it never changes)",
    async (status) => {
      const page = await open(WON, { status });
      await run(90_000);
      expect(awardReads(page.mock)).toBe(1);
    },
  );
});

describe("G7: we couldn't reach you", () => {
  it("shows the called number masked, not the telebirr one (rule 9, F03c)", async () => {
    await open(WON, { status: "UNREACHABLE", attempts: 2, contactPhone: "+251711223389" });
    expect(screen.getByText(/We tried calling/)).toHaveTextContent(
      "We tried calling +251 7•• ••• •89 twice.",
    );
    // `Me.phoneMasked` (•42) is the telebirr number, not the one that was called.
    expect(text(main())).not.toContain("•42");
    expect(text(main()).replace(/\D/g, "")).toBe("251789");
  });

  it("Call me again sends one callback and shows E2", async () => {
    const page = await open(WON, { status: "UNREACHABLE", attempts: 2 });
    fireEvent.click(screen.getByRole("button", { name: "Call me again" }));
    await run(50);
    expect(writes(page.mock, "callback")).toHaveLength(1);
    expect(writes(page.mock, "callback")[0]!.idempotencyKey).toMatch(/^[0-9a-f-]{36}$/);
    expect(page.mock.db.claims[WON]!.status).toBe("CALLBACK_REQUESTED");
    expect(title()).toHaveTextContent("We'll call you");
    expect(document.activeElement).toBe(title());
  });

  it("Change phone number from G7: the name stays read-only, and the new number asks for a call", async () => {
    const page = await open(WON, { status: "UNREACHABLE", attempts: 2 });
    fireEvent.click(screen.getByRole("button", { name: "Change phone number" }));
    await run(0);
    expect(title()).toHaveTextContent("Change phone number");
    expect(screen.getAllByRole("textbox")).toEqual([phoneField()]);
    expect(screen.getByText("Selam Tesfaye")).toBeInTheDocument();
    await type("0711223389");
    const focused: string[] = [];
    const onFocus = (event: FocusEvent) => focused.push(text(event.target as Element));
    document.addEventListener("focusin", onFocus);
    await submit("Save number");
    document.removeEventListener("focusin", onFocus);
    // Straight to E2: never a frame of G7 between the answer and the re-read (focus would land twice).
    expect(focused).toEqual(["We'll call you"]);
    expect(Object.keys(writes(page.mock, "claim")[0]!.body as object)).toEqual(["contactPhone"]);
    expect(page.mock.db.claims[WON]).toMatchObject({
      status: "CALLBACK_REQUESTED",
      contactPhone: "+251711223389",
    });
    expect(title()).toHaveTextContent("We'll call you");
  });

  it("Cancel closes the form and sends nothing", async () => {
    const page = await open(WON, { status: "DETAILS_CONFIRMED" });
    fireEvent.click(screen.getByRole("button", { name: "Change phone number" }));
    await run(0);
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await run(0);
    expect(title()).toHaveTextContent("We'll call you");
    expect(writes(page.mock, "claim")).toHaveLength(0);
  });
});

describe("refusals", () => {
  it("403 reads as not the winner, never as not found", async () => {
    await open(LOST);
    expect(title()).toHaveTextContent("Only the winner can see this prize");
    expect(screen.queryByText("This drop isn't available")).toBeNull();
  });

  it("an id that isn't one asks nothing and shows the same", async () => {
    const page = await open("demo-drop");
    expect(title()).toHaveTextContent("Only the winner can see this prize");
    expect(awardReads(page.mock)).toBe(0);
  });

  it("409 re-reads the claim and shows where it stands, with a notice", async () => {
    const page = await open(WON, { status: "DETAILS_CONFIRMED" });
    fireEvent.click(screen.getByRole("button", { name: "Change phone number" }));
    await run(0);
    page.use("claim:INVALID_STATE", { once: true });
    page.mock.db.claims[WON]!.status = "DELIVERY_AGREED";
    await type("0711223389");
    await submit("Save number");
    expect(awardReads(page.mock)).toBe(2);
    expect(title()).toHaveTextContent("Prize status");
    expect(screen.getByRole("status")).toHaveTextContent(
      "This can't be changed in the app any more. Here's where your claim stands.",
    );
  });

  it("the read offline shows G3, and Try again reads it", async () => {
    const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
    // The read and its two retries get no answer.
    for (let n = 0; n < 3; n++)
      mock.handlers.unshift(mock.scenario("award:NETWORK", { once: true }));
    await open(WON, {}, mock);
    await run(10_000);
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("You're offline");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await run(50);
    expect(title()).toHaveTextContent("Confirm your details");
  });
});

describe("review fixes", () => {
  it("A1: a 409 notice follows the new screen's title and is read with it when the title takes focus", async () => {
    const page = await open(WON, { status: "DETAILS_CONFIRMED" });
    fireEvent.click(screen.getByRole("button", { name: "Change phone number" }));
    await run(0);
    page.use("claim:INVALID_STATE", { once: true });
    page.mock.db.claims[WON]!.status = "DELIVERY_AGREED";
    await type("0711223389");
    // What a screen reader reads when the new title takes focus: the title and, at that moment, its description.
    const readOnFocus: string[] = [];
    const onFocus = (event: FocusEvent) => {
      const target = event.target as HTMLElement;
      if (target.tagName !== "H2") return;
      const described = document.getElementById(target.getAttribute("aria-describedby") ?? "");
      readOnFocus.push(`${text(target)} | ${text(described)}`);
    };
    document.addEventListener("focusin", onFocus);
    await submit("Save number");
    document.removeEventListener("focusin", onFocus);
    expect(readOnFocus).toEqual([
      "Prize status | This can't be changed in the app any more. Here's where your claim stands.",
    ]);
    expect(title()).toHaveTextContent("Prize status");
    expect(document.activeElement).toBe(title());
    const notice = document.getElementById(title().getAttribute("aria-describedby") ?? "");
    expect(notice).toHaveTextContent(
      "This can't be changed in the app any more. Here's where your claim stands.",
    );
    expect(
      title().compareDocumentPosition(notice!) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("A1: on G7 the notice fills a status region that was already there (announced without a focus move)", async () => {
    const page = await open(WON, { status: "UNREACHABLE", attempts: 2 });
    const region = screen.getByRole("status");
    expect(text(region)).toBe("");
    page.use("callback:INVALID_STATE", { once: true });
    await submit("Call me again");
    expect(screen.getByRole("status")).toBe(region);
    expect(region).toHaveTextContent("This can't be changed in the app any more.");
  });

  it("A2: the support line is one message, so Amharic keeps its grammar", async () => {
    await open(WON, { status: "DETAILS_CONFIRMED" }, undefined, { locale: "am" });
    expect(text(main())).toContain("ጥሪው የሚመጣው ከ[SUPPORT NUMBER] ነው።");
  });

  it("A3: a second invalid submit moves focus to the field, which reads the error", async () => {
    await open(WON);
    await type("12345");
    await submit("Confirm details");
    expect(document.activeElement).toBe(phoneField());
    expect(phoneField().getAttribute("aria-describedby")).toContain(screen.getByRole("alert").id);
  });

  it("A4: the server's 422 clears once the number is edited", async () => {
    const page = await open(WON);
    page.use("claim:VALIDATION", { once: true });
    await submit("Confirm details");
    expect(phoneField()).toHaveAttribute("aria-invalid", "true");
    await type("0911223344");
    expect(phoneField()).not.toHaveAttribute("aria-invalid");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("A5: after G3's Try again lands, the claim's title takes focus", async () => {
    const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
    for (let n = 0; n < 3; n++)
      mock.handlers.unshift(mock.scenario("award:NETWORK", { once: true }));
    await open(WON, {}, mock);
    await run(10_000);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await run(50);
    expect(title()).toHaveTextContent("Confirm your details");
    expect(document.activeElement).toBe(title());
  });

  it("A5: a later 403 replaces the screen with 'only the winner', which takes focus; asking stops", async () => {
    const page = await open(WON, { status: "DETAILS_CONFIRMED" });
    page.use("award:FORBIDDEN");
    await run(30_000);
    expect(title()).toHaveTextContent("Only the winner can see this prize");
    expect(document.activeElement).toBe(title());
    const reads = awardReads(page.mock);
    await run(90_000);
    expect(awardReads(page.mock)).toBe(reads);
  });

  it("C1: a 422 on Call me again says it couldn't save", async () => {
    const page = await open(WON, { status: "UNREACHABLE", attempts: 2 });
    page.use("callback:VALIDATION", { once: true });
    await submit("Call me again");
    expect(within(main()).getByRole("alert")).toHaveTextContent(
      "We couldn't save this. Please try again.",
    );
  });

  it("S1: Call me again after no answer: the next tap sends the same key", async () => {
    const page = await open(WON, { status: "UNREACHABLE", attempts: 2 });
    page.use("callback:NETWORK");
    await submit("Call me again");
    expect(within(main()).getByRole("alert")).toHaveTextContent("You're offline.");
    page.mock.handlers.shift(); // the network is back
    await submit("Call me again");
    const keys = writes(page.mock, "callback").map((entry) => entry.idempotencyKey);
    expect(keys).toHaveLength(3);
    expect(new Set(keys).size).toBe(1);
    expect(title()).toHaveTextContent("We'll call you");
  });

  it("S1: a write answered 403 re-reads, and the claim isn't shown any more", async () => {
    const page = await open(WON);
    page.use("claim:FORBIDDEN", { once: true });
    page.use("award:FORBIDDEN");
    await submit("Confirm details");
    expect(title()).toHaveTextContent("Only the winner can see this prize");
  });

  it("SEC1: a resend never goes out for the next identity", async () => {
    let sends = 0;
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    const page = await open(WON, {}, undefined, {
      delay: (path) => (path === `/awards/${WON}/claim` && ++sends === 1 ? held : undefined),
    });
    page.use("claim:NETWORK", { once: true }); // the first send gets no answer: TanStack resends it
    fireEvent.click(screen.getByRole("button", { name: "Confirm details" }));
    await run(10);
    const done = page.handOver({ userId: "00000000-0000-4000-8000-0000000000aa" });
    await run(500);
    await act(() => done);
    await run(100);
    act(() => release());
    await run(1_000);
    const claims = page.sent.filter((request) => request.path === `/awards/${WON}/claim`);
    expect(claims).toHaveLength(1);
    expect(claims[0]!.authorization).toBe("Bearer mock-access-1");
  });

  it("Q1: a key whose outcome was unknown is not reused once a read shows the claim moved on", async () => {
    const page = await open(WON, { status: "UNREACHABLE", attempts: 2 });
    page.use("callback:NETWORK");
    await submit("Call me again"); // sent and resent, no answer: the key is kept
    page.mock.handlers.shift();
    const db = page.mock.db.claims[WON]!;
    db.status = "CALLBACK_REQUESTED"; // it had landed: the poll shows E2
    await run(30_000);
    expect(title()).toHaveTextContent("We'll call you");
    db.status = "UNREACHABLE"; // two more calls unanswered: G7 again
    await run(30_000);
    expect(title()).toHaveTextContent("We couldn't reach you");
    await submit("Call me again");
    const keys = writes(page.mock, "callback").map((entry) => entry.idempotencyKey);
    expect(keys).toHaveLength(3);
    expect(keys[2]).not.toBe(keys[0]);
    expect(db.status).toBe("CALLBACK_REQUESTED");
  });

  it("Q3: a 409 on E1 (past the deadline) shows the notice, and Confirm can't be tapped again", async () => {
    const page = await open(WON);
    page.use("claim:INVALID_STATE", { once: true });
    await submit("Confirm details");
    expect(title()).toHaveTextContent("Confirm your details");
    expect(screen.getByRole("status")).toHaveTextContent(
      "This can't be changed in the app any more.",
    );
    const confirm = screen.getByRole("button", { name: /Confirm details/ });
    expect(confirm).toHaveAttribute("aria-disabled", "true");
    await submit("Confirm details");
    expect(writes(page.mock, "claim")).toHaveLength(1);
  });

  it("Q7: a form a poll closed stays closed when the claim comes back to a status that allows a change", async () => {
    const page = await open(WON, { status: "DETAILS_CONFIRMED" });
    fireEvent.click(screen.getByRole("button", { name: "Change phone number" }));
    await run(0);
    const db = page.mock.db.claims[WON]!;
    db.status = "DELIVERY_AGREED";
    await run(30_000);
    expect(title()).toHaveTextContent("Prize status");
    db.status = "UNREACHABLE";
    await run(30_000);
    expect(title()).toHaveTextContent("We couldn't reach you");
  });
});
