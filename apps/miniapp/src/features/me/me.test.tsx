// F30a: the Me tab — only the user's own mask (AC3), "Show my phone" off for a new account (AC3), a switch locked until
// the server answers and showing the server's value, a failed save toasting (AC4), the language switching before its
// save answers and keeping the choice on a failure (AC4), Play safe and Practice hidden (AC5), the smart button wired.
import { FIXTURE_IDS, createMockApi } from "@drop/api/mocks";
import { isIdempotencyKey, queryKeys } from "@drop/api";
import { FAKE_LIVE_URL, createFakeLive, type FakeLive } from "@drop/live/testing";
import { createMockTelebirr } from "@drop/telebirr/mock";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../lib/page-messages";
import { SESSION_STORAGE_KEY } from "../../lib/session";
import { useToasts } from "../../state/toasts";
import { holdRequests } from "../../test/screen";
import { renderLiveRoom } from "../../test/live-room";
import { MeScreen } from "./me-screen";
/** A fixture drop's code, as the mock gives it: links are by code (F41). */
const codeOf = (id: string) => createMockApi().db.drops[id]!.code;

let search = new URLSearchParams();
vi.mock("next/navigation", () => ({
  usePathname: () => "/me/",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  useSearchParams: () => search,
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => {
    const attributes: Record<string, unknown> = { ...rest };
    delete attributes.prefetch;
    delete attributes.replace;
    return (
      <a href={href} {...attributes}>
        {children}
      </a>
    );
  },
}));

const NBSP = String.fromCharCode(160);
const GALAXY = FIXTURE_IDS.galaxy;
const LG_TV = FIXTURE_IDS.lgTv;
const WON = FIXTURE_IDS.won;
let lastMock: Mock | null = null;
/** The operations the last opened page's mock served. */
const mockOps = () => (lastMock?.log ?? []).map((entry) => entry.op);
let fake: FakeLive;
beforeEach(() => {
  fake = createFakeLive();
  search = new URLSearchParams();
});
afterEach(() => {
  useToasts.setState(useToasts.getInitialState(), true);
});

type Mock = ReturnType<typeof createMockApi>;

async function openMe({
  prepare = () => {},
  delay,
  locale,
  bridge,
  ready = true,
}: {
  prepare?: (mock: Mock) => void;
  delay?: (path: string) => Promise<void> | undefined;
  locale?: "en" | "am";
  bridge?: () => ReturnType<typeof createMockTelebirr>;
  /** Wait for the profile (the handle) before returning. */
  ready?: boolean;
} = {}) {
  const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
  lastMock = mock;
  prepare(mock);
  const room = await renderLiveRoom(fake, {
    mock,
    mocked: true,
    copy: PAGE_MESSAGES.me,
    route: (deps) => <MeScreen {...deps} />,
    ...(delay ? { delay } : {}),
    ...(locale ? { locale } : {}),
    ...(bridge ? { bridge } : {}),
  });
  if (ready) await screen.findByText(mock.db.me.handle);
  return { ...room, mock };
}

/** The page's text with no-break spaces read as spaces. */
const pageText = () => (document.body.textContent ?? "").replaceAll(NBSP, " ");
const toggle = (name: string) => screen.getByRole("switch", { name });
const patches = (mock: Mock) => mock.log.filter((entry) => entry.op === "PATCH /me/preferences");
const toastTitles = () => useToasts.getState().toasts.map((toast) => toast.title);

describe("Me (F30a)", () => {
  it("shows only the user's own mask, never a full number (AC3)", async () => {
    const { mock } = await openMe();
    const own = mock.db.me.phoneMaskedOwn!;
    expect(own).toMatch(/^\+251 9•• ••• \d{3}$/);
    expect(pageText()).toContain(own);
    expect(pageText()).not.toMatch(/\+?251\s?9\d{8}|\b09\d{8}\b/);
  });

  it("never the 2-digit mask others may see: the own number's, from GET /me (0.13.26, rule 9; F30e)", async () => {
    const { mock } = await openMe();
    expect(mock.db.me.phoneMasked).not.toBe(mock.db.me.phoneMaskedOwn);
    // The profile card (the handle's section): the user's own mask. The 2-digit one is only named where the "Show my
    // phone to others" switch says what others would see.
    const card = (
      screen.getByText(mock.db.me.handle).closest("section")?.textContent ?? ""
    ).replaceAll(NBSP, " ");
    expect(card).toContain(mock.db.me.phoneMaskedOwn);
    expect(card).not.toContain(mock.db.me.phoneMasked);
  });

  it("Show my phone to others is off for a new account (the mock default, AC3)", async () => {
    await openMe();
    expect(toggle("Show my phone to others")).toHaveAttribute("aria-checked", "false");
  });

  it("a switch is locked until the server answers, then shows the server's value (AC4)", async () => {
    const gate = holdRequests("/me/preferences");
    const { mock } = await openMe({ delay: gate.delay });
    const alerts = toggle("Drop alerts");
    expect(alerts).toHaveAttribute("aria-checked", "false");
    act(() => alerts.click());
    // Held on its way: the switch keeps the server's value, locked.
    await waitFor(() => expect(alerts).toHaveAttribute("aria-busy", "true"));
    expect(alerts).toHaveAttribute("aria-checked", "false");
    act(() => alerts.click()); // a tap while locked sends nothing
    act(() => gate.release());
    await waitFor(() => expect(toggle("Drop alerts")).toHaveAttribute("aria-checked", "true"));
    expect(toggle("Drop alerts")).not.toHaveAttribute("aria-busy");
    const sent = patches(mock);
    expect(sent).toHaveLength(1);
    expect(sent[0]?.body).toEqual({ newDropAlerts: true });
    expect(isIdempotencyKey(sent[0]?.idempotencyKey)).toBe(true);
  });

  it("a switch costs the PATCH alone: its answer, the saved preferences, shows; /me isn't read again (F57b)", async () => {
    const { mock } = await openMe();
    const from = mock.log.length;
    act(() => toggle("Drop alerts").click());
    await waitFor(() => expect(toggle("Drop alerts")).toHaveAttribute("aria-checked", "true"));
    expect(toggle("Drop alerts")).not.toHaveAttribute("aria-busy");
    await new Promise((resolve) => setTimeout(resolve, 50)); // anything the answer would start
    expect(mock.log.slice(from).map((entry) => entry.op)).toEqual(["PATCH /me/preferences"]);
  });

  // F41: a preference is a keyed write too; the busy answer (503 INTERNAL + Retry-After) goes again once with its key.
  it("a busy 503 on a switch goes again once after its Retry-After, with the same key, and lands (F41)", async () => {
    const { mock } = await openMe({
      prepare: (m) =>
        m.handlers.unshift(m.scenario("preferences:INTERNAL", { once: true, retryAfterS: 1 })),
    });
    act(() => toggle("Drop alerts").click());
    // Real timers (this suite's): the busy answer lands at once, and nothing goes again before its 1 s Retry-After.
    await waitFor(() => expect(patches(mock)).toHaveLength(1));
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(patches(mock)).toHaveLength(1);
    await waitFor(() => expect(toggle("Drop alerts")).toHaveAttribute("aria-checked", "true"), {
      timeout: 4000,
    });
    const keys = patches(mock).map((entry) => entry.idempotencyKey);
    expect(keys).toHaveLength(2);
    expect(keys[1]).toBe(keys[0]);
  });

  it("a failed save toasts and the switch stays on the server's value (AC4)", async () => {
    await openMe({ prepare: (m) => m.handlers.unshift(m.scenario("preferences:NETWORK")) });
    act(() => toggle("Show my phone to others").click());
    await waitFor(() =>
      expect(toastTitles()).toContain(
        "We couldn't save this. Check your connection and try again.",
      ),
    );
    await waitFor(() => expect(toggle("Show my phone to others")).not.toHaveAttribute("aria-busy"));
    expect(toggle("Show my phone to others")).toHaveAttribute("aria-checked", "false");
  });

  it("Play safe is hidden while safer play is off, shown with it on; the Practice row links to /practice (F35 AC 6)", async () => {
    const off = await openMe();
    expect(screen.queryByRole("heading", { name: "Play safe" })).toBeNull();
    expect(screen.getByRole("link", { name: /Practice drop/ })).toHaveAttribute(
      "href",
      "/practice/",
    );
    off.view.unmount();
    await openMe({ prepare: (m) => void (m.db.config.flags.saferPlay = true) });
    expect(await screen.findByRole("heading", { name: "Play safe" })).toBeInTheDocument();
  });

  it("the smart button: a prize to claim comes first and leads to its claim (AC1 on screen)", async () => {
    const { mock } = await openMe();
    const claim = { dropId: WON, productName: mock.db.drops[WON]!.product.name };
    const button = await screen.findByRole("link", { name: /Claim your prize/ });
    expect(button).toHaveAttribute("href", `/claim/?code=${codeOf(claim.dropId)}`);
    expect(button).toHaveTextContent(claim.productName);
  });

  // The owner's lines per status (29 Nov 2026; money-copy.md): the claim pages' approved line, the product as the sub,
  // the "1 prize to claim" badge only while the claim waits on the winner; the link is the claim's (F30e, 0.13.26).
  const GROUPS = [
    ["waiting on the winner: confirm", ["UNCLAIMED"], /^Claim your prize/, true],
    ["waiting on the winner: a call back", ["UNREACHABLE"], /^We couldn't reach you/, true],
    [
      "waiting on DROP: the call",
      ["DETAILS_CONFIRMED", "CALLING", "CALLBACK_REQUESTED"],
      /^Our team will call you/,
      false,
    ],
    [
      "waiting on DROP: the delivery",
      ["DELIVERY_AGREED", "OUT_FOR_DELIVERY"],
      /^Delivery arranged/,
      false,
    ],
  ] as const;
  it.each(GROUPS)(
    "the claim %s: its line, the product, the badge as the owner set it",
    async (_group, statuses, line, badge) => {
      for (const status of statuses) {
        const { mock, view } = await openMe({
          prepare: (m) => void (m.db.claims[WON]!.status = status),
        });
        const button = await screen.findByRole("link", { name: line });
        expect(button, status).toHaveAttribute("href", `/claim/?code=${codeOf(WON)}`);
        expect(button, status).toHaveTextContent(mock.db.drops[WON]!.product.name);
        expect(screen.queryAllByText("1 prize to claim"), status).toHaveLength(badge ? 1 : 0);
        view.unmount();
      }
    },
  );

  it("a claim status this app wasn't synced to: the claim's own line, never a broken Me (review Q6)", async () => {
    await openMe({
      prepare: (m) => void (m.db.claims[WON]!.status = "ON_HOLD" as unknown as "CALLING"),
    });
    const button = await screen.findByRole("link", { name: /^Claim your prize/ });
    expect(button).toHaveAttribute("href", `/claim/?code=${codeOf(WON)}`);
  });

  it("phase 1, no claim, nothing live: the balance covers the cheapest open drop → Find a drop", async () => {
    await openMe({
      prepare: (m) => {
        for (const id of Object.keys(m.db.claims)) delete m.db.claims[id]; // no prize: Me.pendingClaim is derived from the claims (0.13.26)
        for (const id of Object.keys(m.db.myDrops)) delete m.db.myDrops[id];
      },
    });
    const button = await screen.findByRole("link", { name: /Find a drop/ });
    expect(button).toHaveAttribute("href", "/drops/");
    expect(button).toHaveTextContent("Balance ETB 85 · demo money");
    // "ETB" and its amount kept on one line.
    expect(button.textContent).toContain(`ETB${NBSP}`);
  });

  it("phase 1, the balance under the cheapest open entry → Demo balance used up, to Help", async () => {
    await openMe({
      prepare: (m) => {
        for (const id of Object.keys(m.db.claims)) delete m.db.claims[id]; // no prize: Me.pendingClaim is derived from the claims (0.13.26)
        for (const id of Object.keys(m.db.myDrops)) delete m.db.myDrops[id];
        m.db.wallet.balanceSantim = 0;
      },
    });
    const button = await screen.findByRole("link", { name: /Demo balance used up/ });
    expect(button).toHaveAttribute("href", "/help/");
  });
});

/** The text of the element with that text's row (a RowLink, a tile), no-break spaces read as spaces. */
const rowText = (name: RegExp) =>
  (screen.getByRole("link", { name }).textContent ?? "").replaceAll(NBSP, " ");
/** No prize, nothing live to go back to: the phase-1 buttons decide. */
const quiet = (m: Mock) => {
  for (const id of Object.keys(m.db.claims)) delete m.db.claims[id]; // no prize: Me.pendingClaim is derived from the claims (0.13.26)
  m.db.leaders[GALAXY] = m.db.me.handle; // the user leads the live drop: not outbid
};

describe("Me's tiles from the server's stats (0.13.29, B22e; F47 AC 2)", () => {
  const tile = (name: RegExp) => screen.getByRole("link", { name });

  it("drops joined and wins are `Me.stats`' own counts, each to its list", async () => {
    await openMe({
      prepare: (m) => {
        m.db.me.stats = { dropsJoined: 7, wins: 3, monthWins: 1 };
      },
    });
    expect(tile(/^7\s*Drops joined$/)).toHaveAttribute("href", "/me/drops/");
    expect(tile(/^3\s*Wins$/)).toHaveAttribute("href", "/me/drops/?tab=finished");
  });

  it("one win reads Win", async () => {
    await openMe({
      prepare: (m) => {
        m.db.me.stats = { dropsJoined: 1, wins: 1, monthWins: 0 };
      },
    });
    expect(tile(/^1\s*Drops joined$/)).toBeInTheDocument();
    expect(tile(/^1\s*Win$/)).toBeInTheDocument();
  });

  it("a new account reads 0 and 0 (review C1: a state the contract can give)", async () => {
    await openMe({
      prepare: (m) => {
        m.db.me.stats = { dropsJoined: 0, wins: 0, monthWins: 0 };
        m.db.me.onboarding = { dropJoined: false, checklistHidden: false };
      },
    });
    expect(tile(/^0\s*Drops joined$/)).toBeInTheDocument();
    expect(tile(/^0\s*Wins$/)).toBeInTheDocument();
  });

  it("a /me without stats (an API before 0.13.29, during a deploy): no counts invented, the balance tile still there", async () => {
    await openMe({
      prepare: (m) => {
        delete (m.db.me as Partial<typeof m.db.me>).stats;
      },
    });
    await waitFor(() => expect(rowText(/Demo money/)).toBe("ETB 85Demo money"));
    expect(screen.queryByRole("link", { name: /Drops joined|Wins?$/ })).toBeNull();
  });
});

describe("Log out (F33a AC 5)", () => {
  it("signs out at once — nothing of the user left in this tab — and revokes the session with POST /auth/logout", async () => {
    const { session, mock, storage } = await openMe();
    const button = screen.getByRole("button", { name: "Log out" });
    expect(
      button.compareDocumentPosition(screen.getByText("Help & support")) &
        Node.DOCUMENT_POSITION_PRECEDING,
    ).toBeTruthy();
    fireEvent.click(button);
    expect(session.getSnapshot()).toMatchObject({ status: "anonymous" });
    expect(storage.getItem(SESSION_STORAGE_KEY)).toBeNull();
    await waitFor(() =>
      expect(
        mock.log.filter((entry) => entry.op === "POST /auth/logout").map((entry) => entry.status),
      ).toEqual([204]),
    );
    // The profile goes with the user (the route remounts for the new identity).
    await waitFor(() => expect(screen.queryByText(mock.db.me.handle)).toBeNull());
    expect(screen.queryByRole("button", { name: "Log out" })).toBeNull();
  });

  it("in Amharic: ውጣ, copied from the handoff", async () => {
    await openMe({ locale: "am" });
    expect(screen.getByRole("button", { name: "ውጣ" })).toBeInTheDocument();
  });

  it("the lost-phone note under it links to Help (the owner, 29 Nov 2026)", async () => {
    await openMe();
    const button = screen.getByRole("button", { name: "Log out" });
    const note = screen.getByRole("link", {
      name: "Lost your phone? Help can log you out of every device.",
    });
    expect(button.compareDocumentPosition(note) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // To Help, where F34c answers "Lost your phone?" (the owner, 29 Nov 2026).
    expect(note).toHaveAttribute("href", "/help/");
  });
});

describe("Me, review fixes (F30a)", () => {
  it("the money lines, exact: the Balance tile, its demo label and note, the Wallet row (review M2)", async () => {
    await openMe();
    await waitFor(() => expect(rowText(/Demo money/)).toBe("ETB 85Demo money"));
    expect(pageText()).toContain("Demo money is for trying DROP. It isn't real money.");
    expect(rowText(/^Wallet/)).toBe("WalletBalance ETB 85 · demo money");
  });

  it("the money lines in Amharic, exact (review M2)", async () => {
    await openMe({ locale: "am" });
    await waitFor(() => expect(rowText(/^ዋሌት/)).toBe("ዋሌትቀሪ ሂሳብ ETB 85 · የሙከራ ገንዘብ"));
    expect(rowText(/^ETB.85/)).toBe("ETB 85የሙከራ ገንዘብ");
  });

  it("real money (money.demo off): 'Balance', no note, no demo line, no phase-1 button (review M1)", async () => {
    await openMe({
      prepare: (m) => {
        quiet(m);
        m.db.config.money.demo = false;
      },
    });
    await waitFor(() => expect(rowText(/^ETB.85/)).toBe("ETB 85Balance"));
    expect(pageText()).not.toContain("Demo money");
    expect(pageText()).not.toContain("demo money");
    expect(screen.queryByRole("link", { name: /Find a drop|Demo balance used up/ })).toBeNull();
  });

  it("telebirr KYC while telebirr login is off: neither verification line (review S3)", async () => {
    await openMe({ prepare: (m) => void (m.db.me.verification = "TELEBIRR_KYC") });
    expect(pageText()).not.toContain("Verified with telebirr");
    expect(pageText()).not.toContain("Verified by SMS");
  });

  it("the footer links only https: pages, in a new tab; anything else is plain text (review SEC2)", async () => {
    const first = await openMe();
    // /config's link once it answers (until then the bundled copy's own /legal page, F70).
    await waitFor(() =>
      expect(screen.getByRole("link", { name: "Terms" })).toHaveAttribute(
        "href",
        "https://drop.test/legal/terms?lang=en",
      ),
    );
    const terms = screen.getByRole("link", { name: "Terms" });
    expect(terms).toHaveAttribute("target", "_blank");
    expect(terms).toHaveAttribute("rel", "noopener noreferrer");
    first.view.unmount();
    await openMe({
      prepare: (m) => {
        m.db.config.consent.termsUrl.en = "javascript:alert(1)";
        m.db.config.consent.privacyUrl.en = "http://drop.test/privacy";
      },
    });
    // Once /config answers (the bundled copy's same-origin /legal links show until then, F70).
    await waitFor(() => expect(screen.queryByRole("link", { name: "Terms" })).toBeNull());
    expect(screen.queryByRole("link", { name: "Privacy" })).toBeNull();
    expect(screen.getByText("Terms")).toBeInTheDocument();
  });

  it(
    "a failed list read leaves the cheapest fee unknown: no demo-low or find button (review M3/Q4)",
    { timeout: 20_000 },
    async () => {
      const { client } = await openMe({
        prepare: (m) => {
          quiet(m);
          m.db.wallet.balanceSantim = 0;
          m.handlers.unshift(m.scenario("drops:NETWORK"));
        },
      });
      // The lists have failed for good (after the app's own retries), not merely still loading.
      await waitFor(() =>
        expect(mockOps().filter((op) => op === "GET /drops").length).toBeGreaterThan(0),
      );
      await waitFor(() => expect(client.isFetching()).toBe(0), { timeout: 15_000 });
      expect(screen.getByRole("link", { name: /^ETB.0/ })).toBeInTheDocument();
      expect(screen.queryByRole("link", { name: /Find a drop|Demo balance used up/ })).toBeNull();
    },
  );

  it("demo low prices against the cheapest open drop: a joined drop's fee doesn't count (review M4)", async () => {
    const low = await openMe({
      prepare: (m) => {
        quiet(m);
        m.db.drops[GALAXY]!.entryFeeSantim = 300; // joined: not open to the user
        m.db.drops[LG_TV]!.entryFeeSantim = 500;
        m.db.wallet.balanceSantim = 400;
      },
    });
    expect(await screen.findByRole("link", { name: /Demo balance used up/ })).toBeInTheDocument();
    low.view.unmount();
    await openMe({
      prepare: (m) => {
        quiet(m);
        m.db.drops[GALAXY]!.entryFeeSantim = 300;
        m.db.drops[LG_TV]!.entryFeeSantim = 500;
        m.db.wallet.balanceSantim = 700;
      },
    });
    const find = await screen.findByRole("link", { name: /Find a drop/ });
    expect((find.textContent ?? "").replaceAll(NBSP, " ")).toContain("Balance ETB 7 · demo money");
  });

  it("while saving, the switch keeps its colour and dims (review Q1)", async () => {
    const gate = holdRequests("/me/preferences");
    await openMe({ delay: gate.delay });
    const alerts = toggle("Drop alerts");
    act(() => alerts.click());
    await waitFor(() => expect(alerts).toHaveAttribute("aria-busy", "true"));
    const track = alerts.firstElementChild!;
    expect(track).toHaveClass("bg-muted", "opacity-60");
    act(() => gate.release());
  });

  it("no switch before /me has answered; then the server's values (review Q3)", async () => {
    const gate = holdRequests("/me");
    await openMe({ delay: gate.delay, ready: false });
    expect(screen.queryByRole("switch", { name: "Drop alerts" })).toBeNull();
    act(() => gate.release());
    expect(await screen.findByRole("switch", { name: "Drop alerts" })).toHaveAttribute(
      "aria-checked",
      "false",
    );
  });

  it("/me offline: the offline state, and Try again reads it again (review Q3)", async () => {
    const { mock } = await openMe({
      prepare: (m) => m.handlers.unshift(m.scenario("me:NETWORK")),
      ready: false,
    });
    const retry = await screen.findByRole("button", { name: "Try again" }, { timeout: 8000 });
    mock.handlers.shift(); // the network is back
    act(() => retry.click());
    expect(await screen.findByText(mock.db.me.handle)).toBeInTheDocument();
  });

  it("outside telebirr (no session): Me never shows — /me is protected (F33a), the gate sends the user to A1 — and nothing is read for a user (review Q3)", async () => {
    const { mock, session } = await openMe({
      bridge: () => Object.assign(createMockTelebirr(), { isInTelebirr: () => false }),
      ready: false,
    });
    await waitFor(() => expect(session.getSnapshot().status).toBe("anonymous"));
    expect(screen.queryByRole("link", { name: /Language/ })).toBeNull();
    expect(screen.queryByText(mock.db.me.handle)).toBeNull();
    expect(screen.queryByRole("button", { name: "Log out" })).toBeNull();
    const ops = mock.log.map((entry) => entry.op);
    for (const op of ["GET /me", "GET /wallet", "GET /me/drops"]) expect(ops).not.toContain(op);
  });
});

describe("Me on the owner's row 11 (F104)", () => {
  const noClaim = (m: Mock) => {
    for (const id of Object.keys(m.db.claims)) delete m.db.claims[id];
  };
  const STEPS = [
    ["claim", () => {}, /^Claim your prize/],
    ["outbid", noClaim, /^Back to the live drop/],
    [
      "demoLow",
      (m: Mock) => {
        noClaim(m);
        for (const id of Object.keys(m.db.myDrops)) delete m.db.myDrops[id];
        m.db.wallet.balanceSantim = 0;
      },
      /^Demo balance used up/,
    ],
    [
      "find",
      (m: Mock) => {
        noClaim(m);
        for (const id of Object.keys(m.db.myDrops)) delete m.db.myDrops[id];
      },
      /^Find a drop/,
    ],
  ] as const;
  it.each(STEPS)(
    "the smart button is mint at every step (AC4: Me's one strong button): %s",
    async (step, prepare, name) => {
      await openMe({ prepare });
      const button = await screen.findByRole("link", { name });
      expect(button).toHaveAttribute("data-smart", step);
      expect(button).toHaveClass("bg-mint");
      expect(button.className).not.toMatch(/bg-yellow|bg-indigo/);
    },
  );

  it("Help's How it works says what it covers (the board's sub)", async () => {
    await openMe();
    expect(rowText(/^How it works/)).toBe("How it worksSteps, prices and the clock");
  });

  it("the wallet row: Wallet in phase 1; Wallet & top up only while top-ups are on", async () => {
    const off = await openMe();
    expect(screen.getByRole("link", { name: /^Wallet/ })).toHaveAttribute("href", "/me/wallet/");
    expect(screen.queryByText("Wallet & top up")).toBeNull();
    off.view.unmount();
    await openMe({ prepare: (m) => void (m.db.config.flags.topup = true) });
    expect(await screen.findByText("Wallet & top up")).toBeInTheDocument(); // once /config has answered
  });

  it("safer play on: My limits with the day's limit and today's spend (Me.limits), and Take a break, both to the limits page", async () => {
    const { mock } = await openMe({ prepare: (m) => void (m.db.config.flags.saferPlay = true) });
    const group = (await screen.findByRole("heading", { name: "Play safe" })).parentElement!;
    const { dailyLimitSantim, todaySpentSantim } = mock.db.me.limits;
    expect([dailyLimitSantim, todaySpentSantim]).toEqual([30000, 2800]); // the server's, never added up here
    expect(rowText(/^My limits/)).toBe("My limitsDaily ETB 300 · ETB 28 used today");
    expect(within(group).getByRole("link", { name: /^My limits/ })).toHaveAttribute(
      "href",
      "/me/limits/",
    );
    expect(rowText(/^Take a break/)).toBe("Take a breakPause for 24 hours, 7 days or longer");
    expect(within(group).getByRole("link", { name: /^Take a break/ })).toHaveAttribute(
      "href",
      "/me/limits/",
    );
    expect(screen.queryByText(/Reality check/)).toBeNull(); // no page or setting for it in 0.13.47
  });

  it("phase 1 (safer play off): no Play safe, no My limits, no Take a break; no telebirr words, no This month numbers (AC5)", async () => {
    const { client } = await openMe();
    await waitFor(() => expect(client.getQueryData(queryKeys.config)).toBeDefined()); // /config's answer, applied
    expect(screen.queryByRole("heading", { name: "Play safe" })).toBeNull();
    expect(screen.queryByRole("link", { name: /My limits|Take a break/ })).toBeNull();
    expect(pageText()).not.toMatch(/telebirr/i);
    expect(pageText()).not.toMatch(/this month/i);
  });

  it("Prize delivery while a claim is open: the claim flow, the prize as its sub; none without a claim", async () => {
    const { mock, view } = await openMe();
    const row = screen.getByRole("link", { name: /^Prize delivery/ });
    expect(row).toHaveAttribute("href", `/claim/?code=${codeOf(WON)}`);
    expect(row).toHaveTextContent(mock.db.drops[WON]!.product.name);
    view.unmount();
    await openMe({ prepare: noClaim });
    expect(screen.queryByRole("link", { name: /^Prize delivery/ })).toBeNull();
  });
});
