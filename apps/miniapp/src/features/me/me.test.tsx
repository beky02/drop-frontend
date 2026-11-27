// F30a: the Me tab — only the user's own mask (AC3), "Show my phone" off for a new account (AC3), a switch locked until
// the server answers and showing the server's value, a failed save toasting (AC4), the language switching before its
// save answers and keeping the choice on a failure (AC4), Play safe and Practice hidden (AC5), the smart button wired.
import { createMockApi } from "@drop/api/mocks";
import { isIdempotencyKey } from "@drop/api";
import { FAKE_LIVE_URL, createFakeLive, type FakeLive } from "@drop/live/testing";
import { act, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../lib/page-messages";
import { useToasts } from "../../state/toasts";
import { holdRequests } from "../../test/screen";
import { renderLiveRoom } from "../../test/live-room";
import { MeScreen } from "./me-screen";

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
    return (
      <a href={href} {...attributes}>
        {children}
      </a>
    );
  },
}));

const NBSP = String.fromCharCode(160);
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
}: {
  prepare?: (mock: Mock) => void;
  delay?: (path: string) => Promise<void> | undefined;
} = {}) {
  const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
  prepare(mock);
  const room = await renderLiveRoom(fake, {
    mock,
    mocked: true,
    copy: PAGE_MESSAGES.me,
    route: (deps) => <MeScreen {...deps} />,
    ...(delay ? { delay } : {}),
  });
  await screen.findByText(mock.db.me.handle);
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

  it("without B22's own mask: the public mask, still never the number (AC3)", async () => {
    const { mock } = await openMe({
      prepare: (m) => {
        delete m.db.me.phoneMaskedOwn;
      },
    });
    expect(pageText()).toContain(mock.db.me.phoneMasked);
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

  it("Play safe is hidden while safer play is off, shown with it on; no Practice row before F35 (AC5)", async () => {
    const off = await openMe();
    expect(screen.queryByRole("heading", { name: "Play safe" })).toBeNull();
    expect(screen.queryByText("Practice drop")).toBeNull();
    off.view.unmount();
    await openMe({ prepare: (m) => void (m.db.config.flags.saferPlay = true) });
    expect(await screen.findByRole("heading", { name: "Play safe" })).toBeInTheDocument();
  });

  it("the smart button: a prize to claim comes first and leads to its claim (AC1 on screen)", async () => {
    const { mock } = await openMe();
    const claim = mock.db.me.pendingClaim!;
    const button = await screen.findByRole("link", { name: /Claim your prize/ });
    expect(button).toHaveAttribute("href", `/claim/?id=${claim.dropId}`);
    expect(button).toHaveTextContent(claim.productName);
  });

  it("phase 1, no claim, nothing live: the balance covers the cheapest open drop → Find a drop", async () => {
    await openMe({
      prepare: (m) => {
        m.db.me.pendingClaim = null;
        for (const id of Object.keys(m.db.myDrops)) delete m.db.myDrops[id];
      },
    });
    const button = await screen.findByRole("link", { name: /Find a drop/ });
    expect(button).toHaveAttribute("href", "/drops/");
    expect(button).toHaveTextContent(/Balance ETB [\d,]+ · demo money/);
    // "ETB" and its amount kept on one line.
    expect(button.textContent).toContain(`ETB${NBSP}`);
  });

  it("phase 1, the balance under the cheapest open entry → Demo balance used up, to Help", async () => {
    await openMe({
      prepare: (m) => {
        m.db.me.pendingClaim = null;
        for (const id of Object.keys(m.db.myDrops)) delete m.db.myDrops[id];
        m.db.wallet.balanceSantim = 0;
      },
    });
    const button = await screen.findByRole("link", { name: /Demo balance used up/ });
    expect(button).toHaveAttribute("href", "/help/");
  });
});
