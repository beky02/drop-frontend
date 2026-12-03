// F04b: the join flow — A4 pay, A4b low balance → top-up → re-join with the same key, the Joined sheet, and the pages a
// join's answer leads to (G3, the generic error, G6) — against the shared mock API through the app's real wiring, as
// Selam_42 (ETB 85). Nothing is optimistic: every assertion on money waits for the server's answer.
import { FIXTURE_IDS } from "@drop/api/mocks";
import { setupMockServer } from "@drop/api/mocks/node";
import { TIME_ZONE } from "@drop/i18n";
import type { MockTelebirr } from "@drop/telebirr/mock";
import { TAP_LATCH_MS } from "@drop/ui";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { memoryStorage } from "../../test/app";
import { renderDetail } from "../../test/detail";

const navigation = vi.hoisted(() => {
  let search = new URLSearchParams();
  return {
    push: vi.fn(),
    replace: vi.fn(),
    search: () => search,
    setUrl(href: string) {
      search = new URL(href, "https://app.test").searchParams;
    },
  };
});
vi.mock("next/navigation", () => ({
  usePathname: () => "/drop/",
  useRouter: () => ({ push: navigation.push, replace: navigation.replace }),
  useSearchParams: () => navigation.search(),
}));
// next/link needs Next's router; a plain anchor keeps the href the app built (and drops `prefetch`).
vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: ReactNode;
    prefetch?: boolean;
  }) => {
    const attributes: Record<string, unknown> = { ...rest };
    delete attributes.prefetch;
    return (
      <a href={href} {...attributes}>
        {children}
      </a>
    );
  },
}));

/** An element's text with the no-break spaces that keep amounts whole read as spaces. */
const text = (node: Element | null | undefined) =>
  node?.textContent?.replaceAll("\u00a0", " ") ?? null;

const mock = setupMockServer();
beforeAll(() => mock.listen());
beforeEach(() => {
  navigation.push.mockReset();
  navigation.replace.mockReset();
});
afterEach(() => mock.reset());
afterAll(() => mock.close());

const { lgTv } = FIXTURE_IDS;
const REGISTRATIONS = `/drops/${lgTv}/registrations`;

/** One page load of the LG 55" TV's Detail, ready once its heading shows. */
async function openLgTv(
  boot: Parameters<typeof renderDetail>[0] = {},
  options: Parameters<typeof renderDetail>[1] = {},
) {
  mock.db.me.preferences.locale = options.locale ?? "en";
  navigation.setUrl(`/drop/?id=${lgTv}`);
  const opened = await renderDetail(boot, options);
  await screen.findByRole("heading", { level: 1, name: 'LG 55" TV' });
  return opened;
}

const joins = () => mock.log.filter((entry) => entry.op === "POST /drops/{dropId}/registrations");
const topups = () => mock.log.filter((entry) => entry.op === "POST /wallet/topups");
const ops = () => mock.log.map((entry) => entry.op);
const keysOf = (entries: { idempotencyKey: string | null }[]) =>
  entries.map((entry) => entry.idempotencyKey);
const dialog = (name: string) => screen.findByRole("dialog", { name });
const pastLatch = () => act(() => new Promise((resolve) => setTimeout(resolve, TAP_LATCH_MS + 50)));
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
/** The mock's order ids are UUID-shaped, not v4. */
const UUID_V4_LIKE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/** What the mock telebirr bridge's `pay()` was given. */
const bridgePays = (bridge: unknown) => (bridge as MockTelebirr).calls.pay;
const rows = (sheet: HTMLElement) =>
  [...sheet.querySelectorAll("dl > div")].map((row) => [...row.children].map((cell) => text(cell)));
const addis = (iso: string) =>
  new Intl.DateTimeFormat("en", {
    timeZone: TIME_ZONE,
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));

/** Taps the pinned bar's join and returns A4. */
async function openA4(name = "Join drop · ETB 10", title = "Pay the entry fee to join") {
  fireEvent.click(await screen.findByRole("button", { name }));
  return dialog(title);
}

describe("A4: pay the entry fee", () => {
  it("shows the fee, the balance before → after and each bid's range; Pay sends one join with a key; Joined after the 201", async () => {
    await openLgTv();
    const a4 = await openA4();
    await waitFor(() =>
      expect(rows(a4)).toEqual([
        ["Entry fee", "ETB 10"],
        ["From your balance", "ETB 85 →then ETB 75"],
        ["Each bid during the drop", "ETB 2 to ETB 40"],
      ]),
    );
    expect(
      within(a4).getByText(
        "The ETB 10 entry fee is non-refundable once paid. With bids, the most this drop can cost is ETB 168.",
      ),
    ).toBeInTheDocument();
    expect(joins()).toEqual([]);

    fireEvent.click(within(a4).getByRole("button", { name: "Pay ETB 10 & join" }));
    expect(await dialog("You're in!")).toBeInTheDocument();
    expect(joins()).toHaveLength(1);
    expect(joins()[0]!.idempotencyKey).toMatch(UUID_V4);
    expect(joins()[0]!.status).toBe(201);
    expect(mock.db.wallet.balanceSantim).toBe(7500);
  });

  it("a double tap on Pay ETB 10 & join sends one request; the button stays busy until the 201", async () => {
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    const opened = await openLgTv({
      delay: (path) => (path === REGISTRATIONS ? held : undefined),
    });
    const a4 = await openA4();
    const pay = within(a4).getByRole("button", { name: "Pay ETB 10 & join" });
    fireEvent.click(pay);
    fireEvent.click(pay);
    await waitFor(() => expect(pay).toHaveAttribute("aria-busy", "true"));
    await pastLatch();
    fireEvent.click(pay); // still busy: nothing
    expect(opened.sent.filter((entry) => entry.path === REGISTRATIONS)).toHaveLength(1);
    // Nothing optimistic while the answer is on its way.
    expect(screen.queryByRole("dialog", { name: "You're in!" })).toBeNull();
    expect(mock.db.wallet.balanceSantim).toBe(8500);

    release();
    expect(await dialog("You're in!")).toBeInTheDocument();
    expect(opened.sent.filter((entry) => entry.path === REGISTRATIONS)).toHaveLength(1);
    expect(joins()).toHaveLength(1);
    expect(mock.db.wallet.balanceSantim).toBe(7500);
  });

  it("a lost answer is resent with the same key and gets the stored 201: charged once", async () => {
    mock.use("join:LOST", { once: true });
    await openLgTv();
    fireEvent.click(within(await openA4()).getByRole("button", { name: "Pay ETB 10 & join" }));
    expect(await dialog("You're in!")).toBeInTheDocument();
    expect(joins().map((entry) => [entry.status, entry.replayed])).toEqual([
      [201, false],
      [201, true],
    ]);
    expect(new Set(keysOf(joins())).size).toBe(1);
    expect(mock.db.wallet.balanceSantim).toBe(7500);
  });

  it("after two lost answers G3 offers Try again · ETB 10 with the same key, and the replay joins once", async () => {
    // The first request is carried out and its answer lost; the resend never arrives.
    mock.use("join:LOST", { once: true });
    mock.use("join:NETWORK", { once: true });
    const opened = await openLgTv();
    fireEvent.click(within(await openA4()).getByRole("button", { name: "Pay ETB 10 & join" }));
    expect(await screen.findByRole("heading", { name: "You're offline" })).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).toBeNull();
    // No new join from here: the pinned bar's button is gone while the outcome is unknown.
    expect(screen.queryByRole("button", { name: "Join drop · ETB 10" })).toBeNull();
    const [first] = keysOf(joins());
    expect(opened.keys.get(lgTv)).toBe(first);

    fireEvent.click(screen.getByRole("button", { name: "Try again · ETB 10" }));
    expect(await dialog("You're in!")).toBeInTheDocument();
    // The carried-out join and the resend that never arrived (the mock logs a lost answer once it is done), then
    // "Try again" — answered with the stored 201.
    expect(
      joins()
        .slice(0, 2)
        .map((entry) => String(entry.status))
        .sort(),
    ).toEqual(["201", "NETWORK"]);
    expect(joins().map((entry) => entry.replayed)).toEqual([false, false, true]);
    expect(new Set(keysOf(joins()))).toEqual(new Set([first]));
    expect(mock.db.wallet.balanceSantim).toBe(7500);
    expect(opened.keys.get(lgTv)).toBeNull(); // joined: the next join would be a new action
  });

  it("the answer shows at once: the refetches after it never hold the button (review Q1)", async () => {
    let slow = false;
    const never = new Promise<void>(() => {});
    // After the tap, the wallet's refetch hangs (a 3G stall): the join's own answer must not wait for it.
    await openLgTv({ delay: (path) => (slow && path === "/wallet" ? never : undefined) });
    const a4 = await openA4();
    await waitFor(() => expect(ops()).toContain("GET /wallet"));
    slow = true;
    fireEvent.click(within(a4).getByRole("button", { name: "Pay ETB 10 & join" }));
    expect(await dialog("You're in!")).toBeInTheDocument();
  });

  it("a lost answer shows G3 at once, whatever the refetches do (review Q1)", async () => {
    let slow = false;
    const never = new Promise<void>(() => {});
    mock.use("join:NETWORK");
    await openLgTv({ delay: (path) => (slow && path === "/wallet" ? never : undefined) });
    const a4 = await openA4();
    await waitFor(() => expect(ops()).toContain("GET /wallet"));
    slow = true;
    fireEvent.click(within(a4).getByRole("button", { name: "Pay ETB 10 & join" }));
    expect(await screen.findByRole("heading", { name: "You're offline" })).toBeInTheDocument();
  });

  it("a 429 waits Retry-After, busy, and resends the same key", async () => {
    mock.use("join:RATE_LIMITED", { once: true, retryAfterS: 1 });
    const sentAt: number[] = [];
    await openLgTv({ delay: (path) => void (path === REGISTRATIONS && sentAt.push(Date.now())) });
    const a4 = await openA4();
    const pay = within(a4).getByRole("button", { name: "Pay ETB 10 & join" });
    fireEvent.click(pay);
    await waitFor(() => expect(joins().map((entry) => entry.status)).toEqual([429]));
    expect(pay).toHaveAttribute("aria-busy", "true");
    // The wait itself takes findBy's default second, so it needs longer.
    expect(
      await screen.findByRole("dialog", { name: "You're in!" }, { timeout: 5000 }),
    ).toBeInTheDocument();
    expect(joins().map((entry) => entry.status)).toEqual([429, 201]);
    expect(new Set(keysOf(joins())).size).toBe(1);
    // It waited the server's Retry-After (1 s), not less (F04a M3).
    expect(sentAt[1]! - sentAt[0]!).toBeGreaterThanOrEqual(950);
  });

  it("a final 429 keeps the key: the error page's Try again · ETB 10, and the next tap after a reload, send it again", async () => {
    mock.use("join:RATE_LIMITED", { once: true, retryAfterS: 30 }); // too long to wait for on its own
    const storage = memoryStorage();
    const opened = await openLgTv({ storage });
    fireEvent.click(within(await openA4()).getByRole("button", { name: "Pay ETB 10 & join" }));
    expect(
      await screen.findByText(
        "We couldn't confirm that you joined. Try again — you can't be charged twice.",
      ),
    ).toBeInTheDocument();
    const [first] = keysOf(joins());
    expect(opened.keys.get(lgTv)).toBe(first);
    // F27a: Try again waits for the 429's Retry-After (30 s): the button is busy until then.
    expect(screen.getByRole("button", { busy: true })).toBeInTheDocument();

    // A reload (the same tab's storage): a new tap on the bar is the same join, with the same key.
    opened.view.unmount();
    await openLgTv({ storage });
    fireEvent.click(within(await openA4()).getByRole("button", { name: "Pay ETB 10 & join" }));
    expect(await dialog("You're in!")).toBeInTheDocument();
    expect(keysOf(joins())).toEqual([first, first]);
  });

  it("leaving and coming back during a 429's wait keeps the button's key: the in-flight join and the new tap are one", async () => {
    mock.use("join:RATE_LIMITED", { once: true, retryAfterS: 1 });
    const storage = memoryStorage();
    const first = await openLgTv({ storage });
    fireEvent.click(within(await openA4()).getByRole("button", { name: "Pay ETB 10 & join" }));
    await waitFor(() => expect(joins().map((entry) => entry.status)).toEqual([429]));
    first.view.unmount(); // e.g. Back, then the drop again, while the resend waits
    await openLgTv({ storage });
    fireEvent.click(within(await openA4()).getByRole("button", { name: "Pay ETB 10 & join" }));
    expect(await dialog("You're in!")).toBeInTheDocument();
    // The first page's resend still goes out once its Retry-After (1 s) is over.
    await waitFor(() => expect(joins()).toHaveLength(3), { timeout: 3000 });
    expect(new Set(keysOf(joins())).size).toBe(1);
    expect(mock.db.wallet.balanceSantim).toBe(7500);
    expect(mock.db.drops[lgTv]!.registeredCount).toBe(2141);
  });

  /** The query keys a join's answer invalidated (wallet, every list, this drop: never patched). */
  const invalidatedKeys = (spy: { mock: { calls: unknown[][] } }) =>
    spy.mock.calls.map(([filters]) => (filters as { queryKey?: unknown } | undefined)?.queryKey);

  it("a join's 201 refetches the wallet, the drop and the lists; afterwards the bar reads Go to waiting room", async () => {
    const opened = await openLgTv();
    const a4 = await openA4();
    await waitFor(() => expect(ops()).toContain("GET /wallet"));
    const invalidate = vi.spyOn(opened.client, "invalidateQueries");
    const before = mock.log.length;
    fireEvent.click(within(a4).getByRole("button", { name: "Pay ETB 10 & join" }));
    const joined = await dialog("You're in!");
    // My drops gains the drop and `/me` its onboarding (F57: a lifetime no longer re-reads them on the next screen).
    expect(invalidatedKeys(invalidate)).toEqual(
      expect.arrayContaining([["wallet"], ["drops"], ["drop", lgTv], ["myDrops"], ["me"]]),
    );
    await waitFor(() =>
      expect(mock.log.slice(before + 1).map((entry) => entry.op)).toEqual(
        expect.arrayContaining(["GET /wallet", "GET /drops/{dropId}"]),
      ),
    );
    // The refetched drop says isRegistered: the bar now goes to the waiting room.
    fireEvent(joined, new Event("cancel", { cancelable: true }));
    expect(
      await within(document.querySelector("[data-action-bar]") as HTMLElement).findByRole("link", {
        name: "Go to waiting room",
      }),
    ).toHaveAttribute("href", `/drop/wait/?id=${lgTv}`);
  });

  it("See other drops goes to Home's Upcoming tab", async () => {
    await openLgTv();
    fireEvent.click(within(await openA4()).getByRole("button", { name: "Pay ETB 10 & join" }));
    const joined = await dialog("You're in!");
    await pastLatch();
    fireEvent.click(within(joined).getByRole("button", { name: "See other drops" }));
    expect(navigation.push).toHaveBeenCalledWith("/?tab=upcoming");
  });

  it("200 ALREADY_JOINED (another device joined) is joined too: the same refetches, and nothing more is charged", async () => {
    const opened = await openLgTv();
    const a4 = await openA4();
    // Joined elsewhere meanwhile, with another key.
    mock.db.myDrops[lgTv] = {
      registeredAt: new Date().toISOString(),
      entryPaidSantim: 1000,
      bidsUsed: 0,
      spentSantim: 1000,
    };
    const invalidate = vi.spyOn(opened.client, "invalidateQueries");
    fireEvent.click(within(a4).getByRole("button", { name: "Pay ETB 10 & join" }));
    expect(await dialog("You're in!")).toBeInTheDocument();
    expect(joins().map((entry) => entry.status)).toEqual([200]);
    expect(invalidatedKeys(invalidate)).toEqual(
      expect.arrayContaining([["wallet"], ["drops"], ["drop", lgTv]]),
    );
    expect(mock.db.wallet.balanceSantim).toBe(8500);
  });

  it("A4 for a free drop has no entry or balance row and reads Join drop · Free (design-spec §8.5)", async () => {
    mock.db.drops[lgTv]!.entryFeeSantim = 0;
    mock.db.drops[lgTv]!.maxSpendSantim = 15800;
    await openLgTv();
    const a4 = await openA4("Join drop · Free", "Join this drop");
    await waitFor(() => expect(ops()).toContain("GET /wallet"));
    expect(rows(a4)).toEqual([["Each bid during the drop", "ETB 2 to ETB 40"]]);
    expect(text(a4)).not.toMatch(/Entry fee|From your balance|ETB 0/);
    expect(
      within(a4).getByText("Joining is free. With bids, the most this drop can cost is ETB 158."),
    ).toBeInTheDocument();
    fireEvent.click(within(a4).getByRole("button", { name: "Join drop · Free" }));
    expect(await dialog("You're in!")).toBeInTheDocument();
    expect(mock.db.wallet.balanceSantim).toBe(8500);
  });

  it("LIMIT_REACHED_DAILY says the limit from /me and offers See my limits; MONTHLY says the monthly one", async () => {
    mock.use("join:LIMIT_REACHED_DAILY", { once: true });
    const opened = await openLgTv();
    const a4 = await openA4();
    fireEvent.click(within(a4).getByRole("button", { name: "Pay ETB 10 & join" }));
    expect(
      await within(a4).findByText("You've reached your daily limit (ETB 300)"),
    ).toBeInTheDocument();
    expect(opened.keys.get(lgTv)).toBeNull(); // a definitive no: the next tap is a new join
    await pastLatch(); // the sheet's one button: the Pay tap's latch still holds it
    fireEvent.click(within(a4).getByRole("button", { name: "See my limits" }));
    expect(navigation.push).toHaveBeenCalledWith("/me/limits/");

    mock.use("join:LIMIT_REACHED_MONTHLY", { once: true });
    fireEvent.click(within(a4).getByRole("button", { name: "Not now" }));
    const again = await openA4();
    fireEvent.click(within(again).getByRole("button", { name: "Pay ETB 10 & join" }));
    expect(
      await within(again).findByText("You've reached your monthly limit (ETB 2,000)"),
    ).toBeInTheDocument();
    expect(new Set(keysOf(joins())).size).toBe(2);
  });

  it("ON_BREAK shows G6 with the problem's breakUntil as a date in Addis (no server clock here) and a way to the limits", async () => {
    mock.use("join:ON_BREAK", { once: true, breakUntil: "2026-11-25T17:00:00.000Z" });
    await openLgTv();
    fireEvent.click(within(await openA4()).getByRole("button", { name: "Pay ETB 10 & join" }));
    expect(await screen.findByRole("heading", { name: "You're on a break" })).toBeInTheDocument();
    expect(screen.getByText("Your break ends Nov 25, 8:00 PM")).toBeInTheDocument();
    expect(screen.queryByRole("timer")).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("button", { name: "See my limits" })).toBeInTheDocument();
  });

  it("EXCLUDED shows the paused account with /me.excludedUntil, read again after the answer (F10a D3)", async () => {
    await openLgTv();
    const a4 = await openA4();
    // Set after the page read /me: only a re-read after the answer can show it.
    mock.db.me.excludedUntil = "2026-12-24T17:00:00.000Z";
    mock.use("join:EXCLUDED", { once: true });
    fireEvent.click(within(a4).getByRole("button", { name: "Pay ETB 10 & join" }));
    expect(
      await screen.findByRole("heading", { name: "Your account is paused" }),
    ).toBeInTheDocument();
    expect(await screen.findByText("The pause ends Dec 24, 8:00 PM")).toBeInTheDocument();
    expect(screen.queryByText(/break/i)).toBeNull();
    expect(screen.queryByRole("timer")).toBeNull();
  });

  it("EXCLUDED without an end time: the paused account with no end line — not the user's own break's end", async () => {
    // A break of the user's own is running too: its end must not stand in for the exclusion's (review Q7).
    mock.db.me.breakUntil = "2026-12-01T17:00:00.000Z";
    mock.use("join:EXCLUDED", { once: true });
    await openLgTv();
    fireEvent.click(within(await openA4()).getByRole("button", { name: "Pay ETB 10 & join" }));
    expect(
      await screen.findByRole("heading", { name: "Your account is paused" }),
    ).toBeInTheDocument();
    // The re-read of /me has been answered (not only sent) before asserting what isn't there.
    await waitFor(() =>
      expect(
        mock.log.filter((entry) => entry.op === "GET /me" && entry.status === 200).length,
      ).toBeGreaterThan(1),
    );
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    expect(screen.queryByText(/The pause ends|Your break ends/)).toBeNull();
  });

  it("FLAG_OFF (or any other refusal) says so in the sheet; nothing was charged", async () => {
    mock.use("join:FLAG_OFF", { once: true });
    await openLgTv();
    const a4 = await openA4();
    fireEvent.click(within(a4).getByRole("button", { name: "Pay ETB 10 & join" }));
    expect(
      await within(a4).findByText("We couldn't add you to this drop. Please try again later."),
    ).toBeInTheDocument();
    expect(mock.db.wallet.balanceSantim).toBe(8500);
  });

  it("in Amharic: the sheet's rows and price", async () => {
    await openLgTv({}, { locale: "am" });
    const a4 = await openA4("ጨረታውን ይቀላቀሉ · ETB 10", "ለመቀላቀል የመግቢያ ክፍያ ይክፈሉ");
    await waitFor(() =>
      expect(rows(a4)).toEqual([
        ["የመግቢያ ክፍያ", "ETB 10"],
        ["ከቀሪ ሂሳብዎ", "ETB 85 →ከዚያ ETB 75"],
        ["በጨረታው ጊዜ እያንዳንዱ ቢድ", "ከETB 2 እስከ ETB 40"],
      ]),
    );
    expect(within(a4).getByRole("button", { name: "ETB 10 ከፍዬ ልቀላቀል" })).toBeInTheDocument();
  });
});

describe("A4b: top up the shortfall and join with the same key (AC 3)", () => {
  /** ETB 6: the pay sheet's answer is INSUFFICIENT_FUNDS with ETB 4 short. */
  async function openShort(boot: Parameters<typeof renderDetail>[0] = {}, options = {}) {
    mock.db.wallet.balanceSantim = 600;
    const opened = await openLgTv(boot, options);
    const a4 = await openA4();
    await waitFor(() => expect(rows(a4)[1]).toEqual(["From your balance", "ETB 6"]));
    fireEvent.click(within(a4).getByRole("button", { name: "Pay ETB 10 & join" }));
    const a4b = await dialog("Top up to join");
    // A4b's button is A4's (one sheet): a second tap within the latch never tops up (the double-tap guard).
    await pastLatch();
    return { ...opened, a4b };
  }

  it("ETB 6 tops up ETB 50 (the shortfall rounded up) and joins with the first Idempotency-Key", async () => {
    const { a4b, bridge } = await openShort();
    expect(rows(a4b)).toEqual([
      ["Entry fee", "ETB 10"],
      ["Your balance", "ETB 6"],
      ["You need", "ETB 4 more"],
    ]);
    expect(within(a4b).getByRole("button", { name: "ETB 50", pressed: true })).toBeInTheDocument();
    expect(
      within(a4b).getByRole("button", { name: "ETB 100", pressed: false }),
    ).toBeInTheDocument();
    const [first] = keysOf(joins());
    expect(joins().map((entry) => entry.status)).toEqual([409]);

    fireEvent.click(within(a4b).getByRole("button", { name: "Top up ETB 50 & join" }));
    expect(await dialog("You're in!")).toBeInTheDocument();
    // The re-join after the server said PAID carries the first join's key.
    expect(joins().map((entry) => [entry.status, entry.idempotencyKey])).toEqual([
      [409, first],
      [201, first],
    ]);
    expect(topups()).toHaveLength(1);
    expect(topups()[0]!.body).toEqual({ amountSantim: 5000 });
    expect(topups()[0]!.idempotencyKey).not.toBe(first); // the top-up is its own action
    // telebirr got the server's payload for that order, as it came, once (review Q2).
    expect(bridgePays(bridge)).toEqual([
      { mock: "true", orderId: expect.stringMatching(UUID_V4_LIKE), amountSantim: "5000" },
    ]);
    const created = mock.log.indexOf(topups()[0]!);
    const paid = mock.log.findIndex(
      (entry, i) => i > created && entry.op === "GET /wallet/topups/{orderId}",
    );
    const rejoin = mock.log.indexOf(joins()[1]!);
    expect(paid).toBeGreaterThan(created);
    expect(rejoin).toBeGreaterThan(paid);
    expect(mock.db.wallet.balanceSantim).toBe(600 + 5000 - 1000);
  });

  it("the chips change the amount on the button; the shortfall picks the smallest that covers it", async () => {
    const { a4b } = await openShort();
    fireEvent.click(within(a4b).getByRole("button", { name: "ETB 200" }));
    expect(within(a4b).getByRole("button", { name: "Top up ETB 200 & join" })).toBeInTheDocument();
    fireEvent.click(within(a4b).getByRole("button", { name: "Top up ETB 200 & join" }));
    expect(await dialog("You're in!")).toBeInTheDocument();
    expect(topups()[0]!.body).toEqual({ amountSantim: 20000 });
  });

  it("a reload during the top-up keeps the key in sessionStorage: back on Detail, the next join sends it", async () => {
    const storage = memoryStorage();
    const opened = await openShort({ storage });
    const [first] = keysOf(joins());
    expect(storage.getItem(`drop.join.${FIXTURE_IDS.user}.${lgTv}`)).toBe(first);
    // telebirr took the user away and the WebView reloaded; the money arrived meanwhile.
    opened.view.unmount();
    mock.db.wallet.balanceSantim += 5000;
    await openLgTv({ storage });
    const a4 = await openA4();
    await waitFor(() => expect(rows(a4)[1]).toEqual(["From your balance", "ETB 56 →then ETB 46"]));
    fireEvent.click(within(a4).getByRole("button", { name: "Pay ETB 10 & join" }));
    expect(await dialog("You're in!")).toBeInTheDocument();
    expect(keysOf(joins())).toEqual([first, first]);
  });

  it("a FAILED top-up shows G4; Try again is a new top-up with a new key, and the join keeps its own", async () => {
    mock.db.topupOutcome = "FAILED";
    const { a4b } = await openShort();
    const [first] = keysOf(joins());
    fireEvent.click(within(a4b).getByRole("button", { name: "Top up ETB 50 & join" }));
    const g4 = await dialog("Payment didn't go through");
    expect(
      within(g4).getByText("telebirr didn't confirm the payment. You weren't charged."),
    ).toBeInTheDocument();
    expect(joins()).toHaveLength(1); // no join after a failed top-up

    mock.db.topupOutcome = "PAID";
    fireEvent.click(within(g4).getByRole("button", { name: "Try again · ETB 50" }));
    expect(await dialog("You're in!")).toBeInTheDocument();
    expect(topups()).toHaveLength(2);
    expect(new Set(keysOf(topups())).size).toBe(2);
    expect(keysOf(joins())).toEqual([first, first]);
  });

  it("G4's Change amount goes back to A4b's chips", async () => {
    mock.db.topupOutcome = "EXPIRED";
    const { a4b } = await openShort();
    fireEvent.click(within(a4b).getByRole("button", { name: "Top up ETB 50 & join" }));
    const g4 = await dialog("Payment didn't go through");
    await pastLatch();
    fireEvent.click(within(g4).getByRole("button", { name: "Change amount" }));
    const back = await dialog("Top up to join");
    expect(within(back).getByRole("button", { name: "ETB 50", pressed: true })).toBeInTheDocument();
  });

  const PENDING_NOTE =
    "telebirr hasn't confirmed your top-up yet. It will show in your balance as soon as it does.";

  /** A top-up telebirr hasn't confirmed by the last poll: A4b shows the note and "Check again". */
  async function leavePending(boot: Parameters<typeof renderDetail>[0] = {}) {
    mock.db.topupPendingPolls = 1000;
    const opened = await openShort(boot, { pollLimit: 3 });
    fireEvent.click(within(opened.a4b).getByRole("button", { name: "Top up ETB 50 & join" }));
    expect(await within(opened.a4b).findByText(PENDING_NOTE)).toBeInTheDocument();
    await pastLatch();
    return opened;
  }

  it("still PENDING after the last poll: the note, and the button only checks the order — never a second one (review M1)", async () => {
    const opened = await leavePending();
    const [first] = keysOf(joins());
    const check = within(opened.a4b).getByRole("button", { name: "Check again" });
    expect(within(opened.a4b).queryByRole("button", { name: /Top up/ })).toBeNull();
    expect(within(opened.a4b).getByRole("button", { name: "ETB 100" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    expect(opened.keys.get(lgTv)).toBe(first);

    fireEvent.click(check);
    await waitFor(() =>
      expect(mock.log.filter((entry) => entry.op === "GET /wallet/topups/{orderId}")).toHaveLength(
        4,
      ),
    );
    expect(await within(opened.a4b).findByText(PENDING_NOTE)).toBeInTheDocument();
    expect(topups()).toHaveLength(1);
    expect(bridgePays(opened.bridge)).toHaveLength(1);
    expect(joins()).toHaveLength(1);
  });

  it("the pending order turns PAID: Check again shows A4, whose Pay joins with the first key; no second order or telebirr sheet", async () => {
    const opened = await leavePending();
    const [first] = keysOf(joins());
    mock.db.topupPendingPolls = 0; // telebirr's notify landed: the next look at the order says PAID
    fireEvent.click(within(opened.a4b).getByRole("button", { name: "Check again" }));
    const a4 = await dialog("Pay the entry fee to join");
    expect(joins()).toHaveLength(1); // nothing is charged from a button without an amount (F04d Q2)
    await pastLatch();
    fireEvent.click(await within(a4).findByRole("button", { name: "Pay ETB 10 & join" }));
    expect(await dialog("You're in!")).toBeInTheDocument();
    expect(topups()).toHaveLength(1);
    expect(bridgePays(opened.bridge)).toHaveLength(1);
    expect(keysOf(joins())).toEqual([first, first]);
  });

  it("the pending order FAILED: G4 (its retry is then a new top-up)", async () => {
    const opened = await leavePending();
    mock.db.topupPendingPolls = 0;
    mock.db.topupOutcome = "FAILED";
    fireEvent.click(within(opened.a4b).getByRole("button", { name: "Check again" }));
    expect(await dialog("Payment didn't go through")).toBeInTheDocument();
    expect(topups()).toHaveLength(1);
  });

  it("a reload keeps the pending order: back in A4b the button checks it, and the bar's join goes the same way", async () => {
    const storage = memoryStorage();
    const opened = await leavePending({ storage });
    opened.view.unmount();
    await openLgTv({ storage });
    const a4 = await openA4();
    await waitFor(() => expect(rows(a4)[1]).toEqual(["From your balance", "ETB 6"]));
    fireEvent.click(within(a4).getByRole("button", { name: "Pay ETB 10 & join" }));
    const a4b = await dialog("Top up to join");
    expect(within(a4b).getByText(PENDING_NOTE)).toBeInTheDocument();
    expect(within(a4b).getByRole("button", { name: "Check again" })).toBeInTheDocument();
    expect(topups()).toHaveLength(1);
  });

  it("a top-up left pending from one drop holds A4b on another: the wallet is one (money re-check)", async () => {
    const storage = memoryStorage();
    const opened = await leavePending({ storage });
    opened.view.unmount();
    // Another drop the user can join, ETB 10 entry; the balance is still ETB 6.
    const other = mock.db.drops[FIXTURE_IDS.won]!;
    other.status = "SCHEDULED";
    other.registrationOpensAt = new Date(Date.now() - 86_400_000).toISOString();
    other.startAt = new Date(Date.now() + 86_400_000).toISOString();
    other.registrationClosesAt = other.startAt;
    other.entryFeeSantim = 1000;
    delete mock.db.myDrops[FIXTURE_IDS.won];
    navigation.setUrl(`/drop/?id=${FIXTURE_IDS.won}`);
    await renderDetail({ storage });
    await screen.findByRole("heading", { level: 1, name: other.product.name });
    const a4 = await openA4();
    await waitFor(() => expect(rows(a4)[1]).toEqual(["From your balance", "ETB 6"]));
    fireEvent.click(within(a4).getByRole("button", { name: "Pay ETB 10 & join" }));
    const a4b = await dialog("Top up to join");
    expect(within(a4b).getByRole("button", { name: "Check again" })).toBeInTheDocument();
    await pastLatch();
    fireEvent.click(within(a4b).getByRole("button", { name: "Check again" }));
    expect(await within(a4b).findByText(PENDING_NOTE)).toBeInTheDocument();
    expect(topups()).toHaveLength(1);
  });

  it("a kept order the server doesn't know (404) no longer holds A4b: the priced button, and that tap creates nothing", async () => {
    const storage = memoryStorage();
    storage.setItem(
      `drop.topup.pending.${FIXTURE_IDS.user}`,
      JSON.stringify({ orderId: "f0000000-0000-4000-8000-00000000dead", amountSantim: 5000 }),
    );
    const { a4b } = await openShort({ storage });
    const check = within(a4b).getByRole("button", { name: "Check again" });
    fireEvent.click(check);
    expect(
      await within(a4b).findByRole("button", { name: "Top up ETB 50 & join" }),
    ).toBeInTheDocument();
    expect(topups()).toEqual([]); // the next tap has the price on it (F04d Q1)
    expect(storage.getItem(`drop.topup.pending.${FIXTURE_IDS.user}`)).toBeNull();
  });

  it("the balance covers the fee by the time of the tap (a late PAID): A4 again with the same key, no order", async () => {
    const opened = await leavePending();
    const [first] = keysOf(joins());
    mock.db.wallet.balanceSantim += 5000; // arrived some other way: the order itself still says PENDING
    fireEvent.click(within(opened.a4b).getByRole("button", { name: "Check again" }));
    const a4 = await dialog("Pay the entry fee to join");
    await pastLatch();
    fireEvent.click(within(a4).getByRole("button", { name: "Pay ETB 10 & join" }));
    expect(await dialog("You're in!")).toBeInTheDocument();
    expect(topups()).toHaveLength(1);
    expect(keysOf(joins())).toEqual([first, first]);
  });

  it("no pending order but the balance already covers the fee: A4, not a top-up the label didn't promise (review M2)", async () => {
    const { a4b } = await openShort();
    mock.db.wallet.balanceSantim += 5000;
    fireEvent.click(within(a4b).getByRole("button", { name: "Top up ETB 50 & join" }));
    expect(await dialog("Pay the entry fee to join")).toBeInTheDocument();
    expect(topups()).toEqual([]);
  });

  it("a wallet that can't be read before a top-up: no order, the sheet says so (review Q3)", async () => {
    const { a4b, bridge } = await openShort();
    mock.use("wallet:NETWORK");
    fireEvent.click(within(a4b).getByRole("button", { name: "Top up ETB 50 & join" }));
    expect(
      await within(a4b).findByText("We couldn't start the top-up. Please try again."),
    ).toBeInTheDocument();
    expect(topups()).toEqual([]);
    expect(bridgePays(bridge)).toEqual([]);
  });

  it("the top-up is busy from the tap to the server's last answer, with the chips locked", async () => {
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    const { a4b } = await openShort({
      delay: (path) => (path.startsWith("/wallet/topups/") ? held : undefined),
    });
    const button = within(a4b).getByRole("button", { name: "Top up ETB 50 & join" });
    fireEvent.click(button);
    await waitFor(() => expect(button).toHaveAttribute("aria-busy", "true"));
    expect(within(a4b).getByRole("button", { name: "ETB 100" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    release();
    expect(await dialog("You're in!")).toBeInTheDocument();
  });

  it("a refused top-up (BALANCE_CAP) says what fits in A4b; nothing was paid and the join key stays", async () => {
    mock.use("topup:BALANCE_CAP", { once: true });
    const opened = await openShort();
    const [first] = keysOf(joins());
    fireEvent.click(within(opened.a4b).getByRole("button", { name: "Top up ETB 50 & join" }));
    // ETB 1,000 cap − ETB 6: the room the wallet's new read says.
    expect(
      await within(opened.a4b).findByText(
        "Your balance can take ETB 994 more right now. Choose a smaller amount.",
      ),
    ).toBeInTheDocument();
    expect(bridgePays(opened.bridge)).toEqual([]); // nothing to pay: telebirr never opened
    expect(opened.keys.get(lgTv)).toBe(first);
  });

  it("F07b: A4b's chips stay within the server's room; the tap orders the amount the button shows", async () => {
    const opened = await openShort();
    fireEvent.click(within(opened.a4b).getByRole("button", { name: "ETB 200" }));
    expect(
      within(opened.a4b).getByRole("button", { name: "Top up ETB 200 & join" }),
    ).toBeInTheDocument();
    // The room shrinks under the sheet (payments waiting for room): only ETB 50 still fits.
    mock.db.wallet.waitingTopupSantim = 90000;
    await act(() => opened.client.invalidateQueries({ queryKey: ["wallet"] }));
    await waitFor(() =>
      expect(
        within(within(opened.a4b).getByRole("group"))
          .getAllByRole("button")
          .map((chip) => text(chip)),
      ).toEqual(["ETB 50"]),
    );
    const button = within(opened.a4b).getByRole("button", { name: "Top up ETB 50 & join" });
    await pastLatch();
    fireEvent.click(button);
    expect(await dialog("You're in!")).toBeInTheDocument();
    const creates = mock.log.filter((entry) => entry.op === "POST /wallet/topups");
    expect(creates.map((entry) => entry.body)).toEqual([{ amountSantim: 5000 }]);
  });

  it("F07b (review M2): a room under the shortfall offers no top-up, though a chip would fit the room", async () => {
    mock.db.drops[lgTv]!.entryFeeSantim = 15000; // ETB 150 against ETB 6: ETB 144 short
    mock.db.wallet.balanceSantim = 600;
    mock.db.wallet.waitingTopupSantim = 89000; // room ETB 104: ETB 50 and 100 fit, neither joins
    await openLgTv();
    fireEvent.click(await screen.findByRole("button", { name: "Join drop · ETB 150" }));
    const a4 = await dialog("Pay the entry fee to join");
    await pastLatch();
    fireEvent.click(within(a4).getByRole("button", { name: "Pay ETB 150 & join" }));
    const a4b = await dialog("Top up to join");
    expect(
      await within(a4b).findByText("Your balance can't take a top-up right now."),
    ).toBeInTheDocument();
    expect(within(a4b).queryByRole("group")).toBeNull();
    expect(
      within(a4b)
        .getAllByRole("button")
        .map((b) => text(b)),
    ).toEqual(["Not now"]);
  });

  it("F07b: no chip fits the room: A4b offers no top-up and says so", async () => {
    mock.db.wallet.waitingTopupSantim = 99000; // room ETB 4: under the smallest chip
    const opened = await openShort();
    expect(
      await within(opened.a4b).findByText("Your balance can't take a top-up right now."),
    ).toBeInTheDocument();
    expect(within(opened.a4b).queryByRole("group")).toBeNull();
    expect(
      within(opened.a4b)
        .getAllByRole("button")
        .map((b) => text(b)),
    ).toEqual(["Not now"]);
  });
});

describe("the Joined sheet", () => {
  async function joinLgTv() {
    const opened = await openLgTv();
    fireEvent.click(within(await openA4()).getByRole("button", { name: "Pay ETB 10 & join" }));
    const joined = await dialog("You're in!");
    await pastLatch(); // "Go to waiting room" is the Pay button's place in the same sheet
    return { ...opened, joined };
  }

  it("says when it starts, lists the reminders from /me; the SMS switch PATCHes smsReminders with a key and shows the server's value", async () => {
    const { joined } = await joinLgTv();
    expect(
      within(joined).getByText(
        `The drop starts ${addis(mock.db.drops[lgTv]!.startAt)}. We'll remind you before it starts.`,
      ),
    ).toBeInTheDocument();
    expect(rows(joined)).toEqual([
      ["15 min before", "In the app"],
      ["1 min before", "In the app"],
    ]);
    const sms = await within(joined).findByRole("switch", { name: "Also remind me by SMS" });
    expect(sms).toHaveAttribute("aria-checked", "false");
    fireEvent.click(sms);
    await waitFor(() => expect(sms).toHaveAttribute("aria-checked", "true"));
    const patch = mock.log.find((entry) => entry.op === "PATCH /me/preferences")!;
    expect(patch.body).toEqual({ smsReminders: true });
    expect(patch.idempotencyKey).toMatch(UUID_V4);
    expect(mock.db.me.preferences.smsReminders).toBe(true);
  });

  // F42 (F41 Q9): the busy answer (503 INTERNAL + Retry-After) goes again once with the tap's key.
  it("a busy 503 on the SMS switch goes again once after its Retry-After, with the same key, and lands", async () => {
    const { joined } = await joinLgTv();
    // 3 s: longer than TanStack's own first retry delay (1 s), so only the Retry-After explains the wait (review Q5).
    mock.use("preferences:INTERNAL", { once: true, retryAfterS: 3 });
    const sms = await within(joined).findByRole("switch", { name: "Also remind me by SMS" });
    const sent = () => mock.log.filter((entry) => entry.op === "PATCH /me/preferences");
    fireEvent.click(sms);
    await waitFor(() => expect(sent()).toHaveLength(1));
    await new Promise((resolve) => setTimeout(resolve, 2000));
    expect(sent()).toHaveLength(1);
    await waitFor(() => expect(sms).toHaveAttribute("aria-checked", "true"), { timeout: 6000 });
    const patches = sent();
    expect(patches.map((entry) => entry.status)).toEqual([503, 200]);
    expect(patches[1]!.idempotencyKey).toBe(patches[0]!.idempotencyKey);
  }, 15_000);

  it("the switch shows the saved value until the server answers (busy meanwhile)", async () => {
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    await openLgTv({ delay: (path) => (path === "/me/preferences" ? held : undefined) });
    fireEvent.click(within(await openA4()).getByRole("button", { name: "Pay ETB 10 & join" }));
    const joined = await dialog("You're in!");
    const sms = await within(joined).findByRole("switch", { name: "Also remind me by SMS" });
    fireEvent.click(sms);
    await waitFor(() => expect(sms).toHaveAttribute("aria-busy", "true"));
    expect(sms).toHaveAttribute("aria-checked", "false");
    release();
    await waitFor(() => expect(sms).toHaveAttribute("aria-checked", "true"));
  });

  it("a failed SMS save says so under the switch, which keeps the server's value (review C5)", async () => {
    const { joined } = await joinLgTv();
    mock.use("preferences:NETWORK");
    const sms = await within(joined).findByRole("switch", { name: "Also remind me by SMS" });
    fireEvent.click(sms);
    expect(
      await within(joined).findByText("We couldn't save that. Please try again."),
    ).toBeInTheDocument();
    expect(sms).toHaveAttribute("aria-checked", "false");
  });

  it("before /me answers, no promise to remind and no switch (review Q6)", async () => {
    let holdMe = false;
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    const never = new Promise<void>(() => {});
    mock.db.me.preferences.locale = "en";
    navigation.setUrl(`/drop/?id=${lgTv}`);
    const opened = await renderDetail({
      delay: (path) =>
        holdMe && path === "/me" ? never : path === REGISTRATIONS ? held : undefined,
    });
    await screen.findByRole("heading", { level: 1, name: 'LG 55" TV' });
    // The tap needs its owner (F04d D5), so /me goes while the join is out: drop it and hold the next read.
    fireEvent.click(within(await openA4()).getByRole("button", { name: "Pay ETB 10 & join" }));
    await waitFor(() =>
      expect(opened.sent.filter((entry) => entry.path === REGISTRATIONS)).toHaveLength(1),
    );
    holdMe = true;
    opened.client.removeQueries({ queryKey: ["me"] });
    release();
    const joined = await dialog("You're in!");
    expect(
      within(joined).getByText(`The drop starts ${addis(mock.db.drops[lgTv]!.startAt)}.`),
    ).toBeInTheDocument();
    expect(within(joined).queryByText("15 min before")).toBeNull();
    expect(within(joined).queryByRole("switch")).toBeNull();
  });

  it("with reminders off in /me, no reminder rows and no promise to remind", async () => {
    mock.db.me.preferences.remindersEnabled = false;
    const { joined } = await joinLgTv();
    await waitFor(() =>
      expect(
        within(joined).getByText(`The drop starts ${addis(mock.db.drops[lgTv]!.startAt)}.`),
      ).toBeInTheDocument(),
    );
    expect(within(joined).queryByText("15 min before")).toBeNull();
  });

  it("Go to waiting room opens the waiting room for this drop", async () => {
    const { joined } = await joinLgTv();
    fireEvent.click(within(joined).getByRole("button", { name: "Go to waiting room" }));
    expect(navigation.push).toHaveBeenCalledWith(`/drop/wait/?id=${lgTv}`);
  });
});

describe("focus, wherever the flow goes (review A1–A3)", () => {
  it("a join's answer that replaces the drop (G3) moves focus to that page, never to <body>", async () => {
    mock.use("join:NETWORK");
    await openLgTv();
    const pay = within(await openA4()).getByRole("button", { name: "Pay ETB 10 & join" });
    pay.focus();
    fireEvent.click(pay);
    const heading = await screen.findByRole("heading", { name: "You're offline" });
    await waitFor(() => {
      expect(document.activeElement).not.toBe(document.body);
      expect(document.activeElement).toContainElement(heading);
    });
  });

  it("closing the Joined sheet lands on the bar's Go to waiting room (its opener, Join, is gone by then)", async () => {
    await openLgTv();
    const join = await screen.findByRole("button", { name: "Join drop · ETB 10" });
    join.focus();
    fireEvent.click(join);
    const a4 = await dialog("Pay the entry fee to join");
    fireEvent.click(within(a4).getByRole("button", { name: "Pay ETB 10 & join" }));
    const joined = await dialog("You're in!");
    const waiting = await screen.findByRole("link", { name: "Go to waiting room" });
    fireEvent(joined, new Event("cancel", { cancelable: true })); // Escape
    await waitFor(() => expect(document.activeElement).toBe(waiting));
  });

  it("closing G4 (opened after A4b's sheet went) lands on the bar's join, not <body>", async () => {
    mock.db.topupOutcome = "FAILED";
    mock.db.wallet.balanceSantim = 600;
    await openLgTv();
    const a4 = await openA4();
    await waitFor(() => expect(rows(a4)[1]).toEqual(["From your balance", "ETB 6"]));
    fireEvent.click(within(a4).getByRole("button", { name: "Pay ETB 10 & join" }));
    const a4b = await dialog("Top up to join");
    await pastLatch();
    fireEvent.click(within(a4b).getByRole("button", { name: "Top up ETB 50 & join" }));
    const g4 = await dialog("Payment didn't go through");
    fireEvent(g4, new Event("cancel", { cancelable: true }));
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: "Join drop · ETB 10" }),
      ),
    );
  });
});
