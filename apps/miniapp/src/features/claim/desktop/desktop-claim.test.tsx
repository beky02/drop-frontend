// F109: the claim pages on desktop. From 1024 px each claim page draws the owner's Desktop row 6: the breadcrumb and the
// title, `/claim`'s form beside the prize card (the won line from the result) and What happens next, `/claim/called`'s
// centred card (the user's own number in full: rule 9 allows it there), `/claim/status`'s timeline beside the photo
// switch and the Telegram card (only an https Telegram link), the masked number there (rule 9, the board draws it in
// full). The form is the phone's (one key per tap). Narrower, or with a failed desktop chunk, the phone page. On the
// app's real wiring and the mock API (claim.test's harness); every state on screen in e2e/desktop-claim.spec.ts.
import { createMockApi, FIXTURE_IDS, type MockApi } from "@drop/api/mocks";
import { FAKE_LIVE_URL, createFakeLive } from "@drop/live/testing";
import { act, fireEvent, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../../lib/page-messages";
import { resetDesktopFailure } from "../../../shell/desktop-pages";
import { DESKTOP_QUERY } from "../../../shell/use-desktop";
import { renderLiveRoom } from "../../../test/live-room";
import { CalledRoute } from "../called-screen";
import { ConfirmRoute } from "../confirm-screen";
import { StatusRoute } from "../status-screen";

/** While `on`, the desktop chunk throws as it renders: a chunk that failed (F94 D19). */
const boom = vi.hoisted(() => ({ on: false }));
vi.mock("./desktop-claim", async (importOriginal) => {
  const real = await importOriginal<typeof import("./desktop-claim")>();
  function DesktopClaim(props: Parameters<typeof real.DesktopClaim>[0]) {
    if (boom.on) throw new Error("the desktop chunk failed");
    return <real.DesktopClaim {...props} />;
  }
  return { ...real, DesktopClaim };
});

let search = new URLSearchParams();
const replace = vi.fn();
vi.mock("next/navigation", () => ({
  usePathname: () => "/claim/",
  useRouter: () => ({ push: vi.fn(), replace, back: vi.fn(), prefetch: vi.fn() }),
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

// The desktop chunk, loaded up front: its first import is real time, which the fake clock can't wait for.
beforeAll(async () => {
  await import("./desktop-claim");
});

const { won } = FIXTURE_IDS;
type Claim = MockApi["db"]["claims"][string];
let wide = true;
const native = window.matchMedia;
beforeEach(() => {
  window.sessionStorage.clear();
  vi.useFakeTimers();
  vi.setSystemTime(Date.UTC(2026, 10, 28, 9, 0, 0));
  boom.on = false;
  wide = true;
  replace.mockReset();
  window.matchMedia = ((media: string) => ({
    get matches() {
      return media === DESKTOP_QUERY && wide;
    },
    media,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
});
afterEach(() => {
  window.matchMedia = native;
  resetDesktopFailure();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const run = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const page = () => document.querySelector<HTMLElement>("[data-desktop-claim]");
const ROUTES = {
  "/claim": ConfirmRoute,
  "/claim/called": CalledRoute,
  "/claim/status": StatusRoute,
};

async function open(path: keyof typeof ROUTES, prepare: (mock: MockApi) => void = () => {}) {
  const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
  prepare(mock);
  search = new URLSearchParams({ code: mock.db.drops[won]!.code! });
  const Route = ROUTES[path];
  const room = await renderLiveRoom(createFakeLive(), {
    mock,
    mocked: true,
    copy: PAGE_MESSAGES.claim,
    route: (deps) => <Route api={deps.api} session={deps.session} />,
  });
  await run(600);
  await run(600);
  return { ...room, mock };
}

const confirmed =
  (status: Claim["status"], extra: Partial<Claim> = {}) =>
  (mock: MockApi) =>
    Object.assign(mock.db.claims[won]!, {
      status,
      confirmedAt: "2026-11-27T17:15:00.000Z",
      recipientName: "Selam Tesfaye",
      ...extra,
    });
const withChat = (url: string | null) => (mock: MockApi) => {
  mock.db.config.support.chatUrl = url;
};

describe("/claim on desktop (Desktop · Claim)", () => {
  it("the breadcrumb, the title, the form card beside the prize card (YOU WON, the won line) and What happens next", async () => {
    await open("/claim");
    const desk = page()!;
    expect(desk).not.toBeNull();
    expect(within(desk).getByRole("link", { name: "Your account" })).toHaveAttribute(
      "href",
      "/me/",
    );
    expect(
      within(desk).getByRole("heading", { level: 1, name: "Claim your prize" }),
    ).toBeInTheDocument();
    expect(
      within(desk).getByRole("heading", { name: "Check your name and phone" }),
    ).toBeInTheDocument();
    expect(within(desk).getByText("YOU WON")).toBeInTheDocument();
    expect(within(desk).getByText(/^Won on .+ · 2 bids · spent ETB 15$/)).toBeInTheDocument();
    expect(within(desk).getByRole("heading", { name: "What happens next" })).toBeInTheDocument();
    expect(within(desk).getByRole("link", { name: "Not now" })).toHaveAttribute(
      "href",
      "/me/drops/?tab=finished",
    );
    // The phone page isn't drawn beside it.
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });

  it("the form is the phone's: checked before sending, then one key for the tap, and H5 replaces the page", async () => {
    const claim = await open("/claim");
    const name = () => within(page()!).getByRole("textbox", { name: "Full name" });
    const button = () => within(page()!).getByRole("button", { name: /^Confirm & request a call/ });
    fireEvent.click(button());
    await run(600); // past the tap latch
    expect(name()).toHaveAccessibleDescription("Enter your full name as it is on your ID.");
    const writes = () => claim.sent.filter((request) => request.path === `/awards/${won}/claim`);
    expect(writes()).toHaveLength(0);
    fireEvent.change(name(), { target: { value: "Selam Bekele" } });
    fireEvent.click(button());
    await run(1_000);
    expect(writes()).toHaveLength(1);
    expect(writes()[0]!.idempotencyKey).toMatch(/^[0-9a-f-]{36}$/);
    expect(claim.mock.db.claims[won]!.recipientName).toBe("Selam Bekele");
    expect(replace).toHaveBeenCalledWith(expect.stringMatching(/^\/claim\/called\/\?code=/));
  });

  it("a failed desktop chunk: the phone page, at every width", async () => {
    boom.on = true;
    vi.spyOn(console, "error").mockImplementation(() => {});
    await open("/claim");
    await run(300);
    expect(page()).toBeNull();
    expect(screen.getByRole("heading", { level: 1, name: "Claim your prize" })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Full name" })).toBeInTheDocument();
  });

  it("narrower than 1024 px: the phone page and no desktop page", async () => {
    wide = false;
    await open("/claim");
    expect(page()).toBeNull();
    expect(screen.getByRole("textbox", { name: "Full name" })).toBeInTheDocument();
  });
});

describe("/claim/called on desktop (Desktop · Claim · we'll call you)", () => {
  it("one centred card: the title, the user's own number in full, three step tiles, the note and both actions", async () => {
    await open("/claim/called", confirmed("DETAILS_CONFIRMED"));
    const desk = page()!;
    expect(within(desk).queryByRole("link", { name: "Your account" })).toBeNull();
    expect(
      within(desk).getByRole("heading", { level: 1, name: "We'll call you" }),
    ).toBeInTheDocument();
    expect(desk.textContent).toMatch(/\+251\s912\s345\s142/);
    expect(within(desk).getByRole("list", { name: "What happens next" }).children).toHaveLength(3);
    expect(within(desk).getByRole("link", { name: "See prize status" })).toHaveAttribute(
      "href",
      expect.stringMatching(/^\/claim\/status\/\?code=/),
    );
    expect(within(desk).getByRole("link", { name: "Change name or phone" })).toHaveAttribute(
      "href",
      expect.stringMatching(/^\/claim\/\?code=/),
    );
  });
});

describe("/claim/status on desktop (Desktop · Claim · prize status)", () => {
  it("the timeline beside the photo switch; the masked number only (rule 9: never the full number)", async () => {
    await open("/claim/status", confirmed("CALLING"));
    const desk = page()!;
    expect(within(desk).getByRole("link", { name: "Your account" })).toHaveAttribute(
      "href",
      "/me/",
    );
    expect(
      within(desk).getByRole("heading", { level: 1, name: "Prize status" }),
    ).toBeInTheDocument();
    expect(within(desk).getByText("Selam Tesfaye · +251 9•• ••• 142")).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/912\s?345\s?142/);
    const steps = within(desk).getAllByRole("listitem");
    expect(steps).toHaveLength(4);
    expect(steps[1]).toHaveAttribute("aria-current", "step");
    expect(steps[1]).toHaveTextContent("Within 24 hours. Keep your phone close.");
    expect(within(desk).getByRole("switch", { name: /Recent winners/ })).toBeInTheDocument();
    expect(within(desk).getByRole("link", { name: "Change name or phone" })).toBeInTheDocument();
  });

  it("the Telegram card only for an https Telegram link from /config", async () => {
    await open("/claim/status", (mock) => {
      confirmed("CALLING")(mock);
      withChat("https://t.me/drop_support")(mock);
    });
    await run(300);
    const card = page()!.querySelector("[data-telegram]");
    expect(card).toHaveAttribute("href", "https://t.me/drop_support");
    expect(card).toHaveAttribute("rel", "noopener noreferrer");
    expect(card).toHaveTextContent("Questions about your prize?");
  });

  it.each([
    ["without a chat link", null],
    ["with another site's", "https://example.com/chat"],
  ])("no Telegram card %s", async (_, url) => {
    await open("/claim/status", (mock) => {
      confirmed("CALLING")(mock);
      withChat(url)(mock);
    });
    await run(300);
    expect(page()!.querySelector("[data-telegram]")).toBeNull();
  });

  it("G7 in the desktop frame: the heading, the phone's state in a card, the number masked", async () => {
    // One attempt: G7's line names the number it called (two attempts say "you twice", no number).
    await open(
      "/claim/status",
      confirmed("UNREACHABLE", { attempts: 1, contactPhone: "+251711223389" }),
    );
    const desk = page()!;
    expect(
      within(desk).getByRole("heading", { level: 1, name: "Prize status" }),
    ).toBeInTheDocument();
    expect(within(desk).getByText(/We tried calling/)).toHaveTextContent("+251 7•• ••• 389");
    expect(within(desk).getByRole("button", { name: /Call me again/ })).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/711\s?223\s?389/);
  });
});
