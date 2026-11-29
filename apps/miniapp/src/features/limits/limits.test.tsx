// F5 My limits and G6 (F10a) on the app's real wiring against the shared mock API: Selam_42 signed in through the mock
// telebirr bridge, with the default limits (ETB 300 a day, ETB 2,000 a month), or a browser outside telebirr.
import { isIdempotencyKey, queryKeys } from "@drop/api";
import { setupMockServer } from "@drop/api/mocks/node";
import { TIME_ZONE } from "@drop/i18n";
import { createTelebirrBridge } from "@drop/telebirr";
import { TAP_LATCH_MS } from "@drop/ui";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  onTestFinished,
  vi,
} from "vitest";
import { PAGE_MESSAGES } from "../../lib/page-messages";
import { holdRequests, openScreen } from "../../test/screen";
import { LimitsScreen } from "./limits-screen";

vi.mock("next/navigation", () => ({
  usePathname: () => "/me/limits/",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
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
// The screen is drawn only with safer play on (`/me/limits`, F34b), and the mock writes the limits and the break only
// then (0.13.23, B20c: 409 FLAG_OFF while it is off).
beforeEach(() => void (mock.db.config.flags.saferPlay = true));
afterEach(() => mock.reset());
afterAll(() => mock.close());

const open = (options: Parameters<typeof openScreen>[1] = {}) =>
  openScreen((deps) => <LimitsScreen {...deps} />, { copy: PAGE_MESSAGES.limits, ...options });
/** Text with the no-break spaces that keep amounts whole read as spaces. */
const text = (node: Element | null | undefined) => node?.textContent?.replaceAll(" ", " ") ?? "";
const addis = (iso: string) =>
  new Intl.DateTimeFormat("en", {
    timeZone: TIME_ZONE,
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
type CardTitle = "Daily limit" | "Monthly limit";
const card = (title: CardTitle) => screen.getByRole("heading", { name: title }).closest("section")!;
/** The card's limit in force, as its big number shows it. */
const limitOf = (title: CardTitle) => text(card(title).querySelector(".text-display"));
const puts = () => mock.log.filter((entry) => entry.op === "PUT /me/limits");
const breaks = () => mock.log.filter((entry) => entry.op === "POST /me/break");
const sheet = () => screen.getByRole("dialog");
const field = () => within(sheet()).getByRole("textbox", { name: "New limit" });
const primary = () => within(sheet()).getAllByRole("button")[0]!;
const status = () => screen.getByRole("status");
/** A Button ignores a second tap within its latch (F03a): wait it out before the next one. */
const latch = () => new Promise((resolve) => setTimeout(resolve, TAP_LATCH_MS + 50));

/** Open the daily or monthly sheet and type an amount in whole birr. */
async function change(title: CardTitle, typed: string) {
  await screen.findByRole("heading", { name: title });
  fireEvent.click(within(card(title)).getByRole("button", { name: "Change" }));
  fireEvent.change(field(), { target: { value: typed } });
}

describe("F5 — limits (F10a AC 1)", () => {
  it("the limits and the spend against them, from /me", async () => {
    mock.db.me.limits.todaySpentSantim = 8000;
    mock.db.me.limits.monthSpentSantim = 125000;
    await open();
    expect(await screen.findByRole("heading", { level: 1, name: "My limits" })).toBeInTheDocument();
    await screen.findByRole("heading", { name: "Daily limit" });
    expect(limitOf("Daily limit")).toBe("ETB 300");
    expect(text(card("Daily limit"))).toContain("ETB 80 of ETB 300 today");
    expect(limitOf("Monthly limit")).toBe("ETB 2,000");
    expect(text(card("Monthly limit"))).toContain("ETB 1,250 of ETB 2,000 this month");
    expect(
      screen.getByText("Lowering a limit applies now. Raising one takes effect 24 h later."),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back" })).toHaveAttribute("href", "/me/");
  });

  it("lowering applies at once: the sheet says so, and the page shows the server's new limit", async () => {
    await open();
    await change("Daily limit", "200");
    expect(primary()).toHaveTextContent("Lower to ETB 200");
    expect(within(sheet()).getByText("Applies now.")).toBeInTheDocument();
    fireEvent.click(primary());
    await waitFor(() => expect(text(status())).toBe("Your daily limit is now ETB 200."));
    expect(limitOf("Daily limit")).toBe("ETB 200");
    expect(text(card("Daily limit"))).not.toContain("Rises to");
    expect(puts().map((entry) => entry.body)).toEqual([{ dailyLimitSantim: 20000 }]);
    expect(isIdempotencyKey(puts()[0]!.idempotencyKey)).toBe(true);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("a raise shows the pending value and when it takes effect; the limit stays until then", async () => {
    mock.db.me.limits.dailyLimitSantim = 20000;
    await open();
    await change("Daily limit", "300");
    expect(primary()).toHaveTextContent("Raise to ETB 300");
    expect(text(sheet())).toContain("Takes effect in 24 h. Until then your limit stays ETB 200.");
    fireEvent.click(primary());
    await waitFor(() => expect(text(status())).toMatch(/^Your daily limit rises to ETB 300 on /));
    const effective = addis(mock.db.me.limits.pendingEffectiveAt!);
    expect(text(status())).toBe("Your daily limit rises to ETB 300 on " + effective + ".");
    expect(limitOf("Daily limit")).toBe("ETB 200");
    expect(text(card("Daily limit"))).toContain("Rises to ETB 300 on " + effective);
    expect(puts().map((entry) => entry.body)).toEqual([{ dailyLimitSantim: 30000 }]);
  });

  it("nothing changes before the server answers and /me is read again", async () => {
    const gate = holdRequests();
    await open({ delay: gate.delay });
    gate.hold("/me/limits");
    await change("Daily limit", "200");
    fireEvent.click(primary());
    await waitFor(() => expect(primary()).toHaveAttribute("aria-busy", "true"));
    expect(limitOf("Daily limit")).toBe("ETB 300");
    gate.hold("/me");
    gate.release();
    await waitFor(() => expect(puts().map((entry) => entry.status)).toEqual([200]));
    // Answered, not yet read again: the page still shows /me as it was, the sheet still busy.
    expect(limitOf("Daily limit")).toBe("ETB 300");
    expect(primary()).toHaveAttribute("aria-busy", "true");
    expect(text(status())).toBe("");
    gate.release();
    await waitFor(() => expect(limitOf("Daily limit")).toBe("ETB 200"));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("a raise at most the pending one says that one's time; a new raise says it restarts the other's wait", async () => {
    const effective = "2026-11-25T17:00:00.000Z";
    Object.assign(mock.db.me.limits, {
      dailyLimitSantim: 20000,
      monthlyLimitSantim: 150000,
      pendingDailyLimitSantim: 30000,
      pendingEffectiveAt: effective,
    });
    await open();
    await change("Daily limit", "250");
    expect(text(sheet())).toContain(
      "Takes effect " + addis(effective) + ", with your pending raise.",
    );
    expect(text(sheet())).not.toContain("in 24 h");
    fireEvent.change(field(), { target: { value: "150" } });
    expect(text(sheet())).toContain("This cancels your pending raise to ETB 300.");
    fireEvent.click(within(sheet()).getByRole("button", { name: "Not now" }));

    await change("Monthly limit", "1800");
    expect(text(sheet())).toContain("Takes effect in 24 h.");
    expect(text(sheet())).toContain("This also restarts the 24 h for your pending daily raise.");
  });

  it("an amount that isn't whole or is above the maximum says the range and sends nothing", async () => {
    await open();
    await change("Daily limit", "400");
    expect(within(sheet()).getByRole("alert")).toHaveTextContent(
      /^Enter a whole amount from ETB\s0 to ETB\s300\.$/,
    );
    expect(primary()).toHaveTextContent("Enter an amount");
    fireEvent.click(primary());
    fireEvent.change(field(), { target: { value: "2.5" } });
    expect(within(sheet()).getByRole("alert")).toHaveTextContent(/^Enter a whole amount/);
    fireEvent.click(primary());
    expect(puts()).toHaveLength(0);
  });

  it("the server's 422 says the range, and ends the action: the same amount again is a new key", async () => {
    await open();
    mock.use("limits:VALIDATION", { once: true });
    await change("Daily limit", "100");
    fireEvent.click(primary());
    await waitFor(() =>
      expect(within(sheet()).getByRole("alert")).toHaveTextContent(/^Enter a whole amount/),
    );
    expect(mock.db.me.limits.dailyLimitSantim).toBe(30000);
    await latch();
    fireEvent.click(primary());
    await waitFor(() => expect(text(status())).toBe("Your daily limit is now ETB 100."));
    const [refused, again] = puts();
    expect(again!.idempotencyKey).not.toBe(refused!.idempotencyKey);
  });

  it("lowering while a raise is pending applies at once and cancels the raise", async () => {
    Object.assign(mock.db.me.limits, {
      dailyLimitSantim: 20000,
      pendingDailyLimitSantim: 30000,
      pendingEffectiveAt: "2026-11-25T17:00:00.000Z",
    });
    await open();
    await screen.findByRole("heading", { name: "Daily limit" });
    expect(text(card("Daily limit"))).toContain("Rises to ETB 300");
    await change("Daily limit", "150");
    fireEvent.click(primary());
    await waitFor(() => expect(text(status())).toBe("Your daily limit is now ETB 150."));
    expect(limitOf("Daily limit")).toBe("ETB 150");
    expect(text(card("Daily limit"))).not.toContain("Rises to");
    expect(mock.db.me.limits.pendingDailyLimitSantim).toBeNull();
  });

  it("no answer and a failed re-read of /me: the page and the sheet stay, and the same amount again sends the same key", async () => {
    await open({ prepare: (client) => client.setQueryDefaults(queryKeys.me, { retryDelay: 0 }) });
    await screen.findByRole("heading", { name: "Daily limit" });
    mock.use("limits:NETWORK", { once: true });
    // The re-read after the write fails too, with both its retries (the connection is gone).
    for (let attempt = 0; attempt < 3; attempt++) mock.use("me:NETWORK", { once: true });
    await change("Daily limit", "200");
    fireEvent.click(primary());
    expect(await within(sheet()).findByText(/We couldn't save this/)).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "You're offline" })).toBeNull();
    expect(limitOf("Daily limit")).toBe("ETB 300");
    await latch();
    fireEvent.click(primary());
    await waitFor(() => expect(text(status())).toBe("Your daily limit is now ETB 200."));
    const [lost, again] = puts();
    expect(again!.idempotencyKey).toBe(lost!.idempotencyKey);
  });

  it("/me can't be read at all: G3, and Try again reads it again", async () => {
    mock.use("me:NETWORK");
    await open({ prepare: (client) => client.setQueryDefaults(queryKeys.me, { retryDelay: 0 }) });
    expect(await screen.findByRole("heading", { name: "You're offline" })).toBeInTheDocument();
    mock.reset();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { name: "Daily limit" })).toBeInTheDocument();
  });

  it("no answer: says so; confirming the same amount again sends the same key, another amount a new one", async () => {
    await open();
    mock.use("limits:NETWORK", { once: true });
    await change("Daily limit", "200");
    fireEvent.click(primary());
    expect(await within(sheet()).findByText(/We couldn't save this/)).toBeInTheDocument();
    expect(limitOf("Daily limit")).toBe("ETB 300");
    await latch();
    fireEvent.click(primary());
    await waitFor(() => expect(text(status())).toBe("Your daily limit is now ETB 200."));
    const [lost, again] = puts();
    expect(again!.idempotencyKey).toBe(lost!.idempotencyKey);

    await latch();
    await change("Daily limit", "150");
    await latch();
    fireEvent.click(primary());
    await waitFor(() => expect(text(status())).toBe("Your daily limit is now ETB 150."));
    expect(puts()[2]!.idempotencyKey).not.toBe(lost!.idempotencyKey);
  });
});

describe("a busy key (contract 0.13.22, B21e: a same-key repeat while the first still runs)", () => {
  it("PUT /me/limits answered 503 INTERNAL + Retry-After goes again after it, with the same key, and lands", async () => {
    await open();
    mock.use("limits:INTERNAL", { once: true });
    await change("Daily limit", "200");
    fireEvent.click(primary());
    await waitFor(() => expect(text(status())).toBe("Your daily limit is now ETB 200."), {
      timeout: 4000,
    });
    const [busy, again] = puts();
    expect(again!.idempotencyKey).toBe(busy!.idempotencyKey);
    expect(puts()).toHaveLength(2);
  });

  it("POST /me/break answered 503 INTERNAL + Retry-After goes again after it, with the same key", async () => {
    await open();
    fireEvent.click(await screen.findByRole("button", { name: "7 days" }));
    mock.use("break:INTERNAL", { once: true });
    fireEvent.click(within(sheet()).getByRole("button", { name: "Start my break" }));
    await screen.findByRole("heading", { name: "You're on a break" }, { timeout: 4000 });
    expect(breaks()).toHaveLength(2);
    expect(breaks()[1]!.idempotencyKey).toBe(breaks()[0]!.idempotencyKey);
  });
});

describe("F5 — breaks and the self-exclusion (F10a AC 3, AC 4)", () => {
  it("a break is taken only from its sheet, with one key (the same on Try again); then G6 with the server's end", async () => {
    // A browser queues a dialog's close event (the test shim fires it at once): so does this test, so the sheet's focus
    // return comes after G6 has taken focus, as on a phone (review A1).
    const close = HTMLDialogElement.prototype.close;
    vi.spyOn(HTMLDialogElement.prototype, "close").mockImplementation(function (
      this: HTMLDialogElement,
    ) {
      if (!this.hasAttribute("open")) return;
      this.removeAttribute("open");
      setTimeout(() => this.dispatchEvent(new Event("close")), 0);
    });
    onTestFinished(() => {
      HTMLDialogElement.prototype.close = close;
    });
    await open();
    // Focused as a tap focuses it in a browser, so the sheet has an opener to give focus back to (review A1).
    const sevenDays = await screen.findByRole("button", { name: "7 days" });
    sevenDays.focus();
    fireEvent.click(sevenDays);
    expect(
      within(sheet()).getByRole("heading", { name: "Take a 7-day break?" }),
    ).toBeInTheDocument();
    expect(text(sheet())).toContain(
      "Until it ends you can't join drops, bid or top up. A break can't be ended early.",
    );
    expect(breaks()).toHaveLength(0);
    mock.use("break:NETWORK", { once: true });
    fireEvent.click(within(sheet()).getByRole("button", { name: "Start my break" }));
    expect(await within(sheet()).findByText(/We couldn't save this/)).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "You're on a break" })).toBeNull();
    await latch();
    fireEvent.click(within(sheet()).getByRole("button", { name: "Start my break" }));

    const g6 = await screen.findByRole("heading", { name: "You're on a break" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(
      screen.getByText("Your break ends " + addis(mock.db.me.breakUntil!)),
    ).toBeInTheDocument();
    expect(screen.queryByRole("timer")).toBeNull();
    // Past the queued close event: focus stays on G6's title, not on "7 days".
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(document.activeElement).toBe(g6);
    expect(breaks().map((entry) => entry.body)).toEqual([{ duration: "7d" }, { duration: "7d" }]);
    expect(breaks()[1]!.idempotencyKey).toBe(breaks()[0]!.idempotencyKey);
  });

  it("the self-exclusion asks first in a caution sheet; Not now sends nothing; the confirm sends 6m", async () => {
    await open();
    fireEvent.click(await screen.findByRole("button", { name: "Exclude me for 6 months" }));
    expect(
      within(sheet()).getByRole("heading", { name: "Exclude yourself for 6 months?" }),
    ).toBeInTheDocument();
    expect(text(sheet())).toContain(
      "For 6 months you can't join drops, bid or top up. This can't be undone early.",
    );
    fireEvent.click(within(sheet()).getByRole("button", { name: "Not now" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(breaks()).toHaveLength(0);

    await latch();
    fireEvent.click(screen.getByRole("button", { name: "Exclude me for 6 months" }));
    fireEvent.click(within(sheet()).getByRole("button", { name: "Exclude me for 6 months" }));
    expect(await screen.findByRole("heading", { name: "You're on a break" })).toBeInTheDocument();
    expect(breaks().map((entry) => entry.body)).toEqual([{ duration: "6m" }]);
  });

  it("on a break: G6 at the top with its end, and a new break never shortens it", async () => {
    mock.db.me.breakUntil = "2026-12-01T17:00:00.000Z";
    await open();
    expect(await screen.findByRole("heading", { name: "You're on a break" })).toBeInTheDocument();
    expect(screen.getByText("Your break ends Dec 1, 8:00 PM")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "See my limits" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "24 hours" }));
    expect(
      within(sheet()).getByText("A new break never shortens the one you're on."),
    ).toBeInTheDocument();
  });

  it("excluded by DROP: G6 for a paused account with its end", async () => {
    mock.db.me.excludedUntil = "2027-01-15T17:00:00.000Z";
    await open();
    expect(
      await screen.findByRole("heading", { name: "Your account is paused" }),
    ).toBeInTheDocument();
    expect(screen.getByText("The pause ends Jan 15, 8:00 PM")).toBeInTheDocument();
  });

  it("outside telebirr (no session): never shown — /me/limits is protected (F33), the gate sends the user to A1 — and nothing read for a user", async () => {
    const { session } = await open({ bridge: createTelebirrBridge(undefined) });
    await waitFor(() => expect(session.getSnapshot().status).toBe("anonymous"));
    expect(screen.queryByText("Open DROP in telebirr to see and change your limits.")).toBeNull();
    expect(mock.log.filter((entry) => entry.op === "GET /me")).toHaveLength(0);
  });
});
