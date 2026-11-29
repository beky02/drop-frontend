// A1 (F33a AC 4's states, in unit tests): phase 1 signed out at /welcome, through the gate and the app's wiring.
import { setupMockServer } from "@drop/api/mocks/node";
import { I18nProvider, createLocaleStore, type Locale } from "@drop/i18n";
import { ALL_NAMESPACES } from "@drop/i18n/testing";
import { createMockTelebirr } from "@drop/telebirr/mock";
import { QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { TAP_LATCH_MS } from "@drop/ui";
import { createAppQueryClient } from "../../lib/query-client";
import { SessionGate } from "../../lib/session-gate";
import { bootApp, memoryStorage } from "../../test/app";
import { WelcomeRoute } from "./welcome-route";

const navigation = vi.hoisted(() => ({ pathname: "/welcome/", replace: vi.fn() }));
vi.mock("next/navigation", () => ({
  usePathname: () => navigation.pathname,
  useRouter: () => ({ replace: navigation.replace }),
}));

const mock = setupMockServer();
beforeAll(() => mock.listen());
// Fake timers that keep pace with real time: the tap latch is run by the test, never waited out (F02c Q2).
beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  navigation.replace.mockReset();
});
afterEach(() => {
  vi.useRealTimers();
  mock.reset();
});
afterAll(() => mock.close());

/** /welcome signed out, as a live phase-1 build opens it (no telebirr sign-in by itself). */
async function openA1({
  locale = "en",
  bridge = createMockTelebirr(),
}: { locale?: Locale; bridge?: ReturnType<typeof createMockTelebirr> } = {}) {
  const app = bootApp({ insideTelebirr: false, bridge });
  const store = createLocaleStore(() => memoryStorage());
  store.setLocale(locale);
  render(
    <QueryClientProvider client={createAppQueryClient(app.session)}>
      <I18nProvider messages={ALL_NAMESPACES} store={store}>
        <SessionGate session={app.session}>
          <WelcomeRoute api={app.api} session={app.session} store={store} />
        </SessionGate>
      </I18nProvider>
    </QueryClientProvider>,
  );
  await act(() => app.session.start());
  // /config has answered (the flags come from the server, not the bundled copy).
  await waitFor(() => expect(mock.log.some((entry) => entry.op === "GET /config")).toBe(true));
  return { app, bridge };
}

const phoneButton = () => screen.getByRole("link", { name: "Log in or sign up" });

describe("A1 (F33a)", () => {
  it("flag off: the title, the two facts, the phone login as the main action, no telebirr; nothing is fetched for a user", async () => {
    const { app } = await openA1();
    const heading = screen.getByRole("heading", {
      level: 1,
      name: "Win real prizes in live drops",
    });
    expect(document.activeElement).toBe(heading);
    expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "The last bid before 0:00 wins the prize",
      "Every bid is on public record",
    ]);
    // The pending money fact never ships (money-copy.md).
    expect(document.body.textContent).not.toMatch(/ETB/);
    expect(phoneButton()).toHaveAttribute("href", "/login");
    expect(phoneButton().className).toMatch(/bg-mint/);
    expect(screen.queryByRole("button", { name: /Continue with telebirr/ })).toBeNull();
    expect(app.session.getSnapshot().status).toBe("anonymous");
    expect(app.sent.some((request) => request.authorization !== null)).toBe(false);
  });

  it("signed out: Try a free practice first › links to /practice (F35 AC 6)", async () => {
    const { app } = await openA1();
    expect(app.session.getSnapshot().status).toBe("anonymous");
    const practice = screen.getByRole("link", { name: /Try a free practice first/ });
    expect(practice.getAttribute("href")).toMatch(/^\/practice\/?$/); // next/link drops the slash in a test
  });

  it("flag on: the telebirr button and its note come first; the phone login is the outlined one", async () => {
    mock.db.config.flags.telebirrLogin = true;
    await openA1();
    const telebirr = await screen.findByRole("button", { name: /Continue with telebirr/ });
    expect(
      screen.getByText(
        "One tap. telebirr shares your name and number with DROP, so no code is needed.",
      ),
    ).toBeInTheDocument();
    expect(
      telebirr.compareDocumentPosition(phoneButton()) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(phoneButton().className).not.toMatch(/bg-mint/);
  });

  it("flag on, telebirr refuses: the error banner above the buttons, A1 stays, and Continue tries again", async () => {
    mock.db.config.flags.telebirrLogin = true;
    const bridge = createMockTelebirr();
    bridge.authOutcome = "failed";
    const { app } = await openA1({ bridge });
    fireEvent.click(await screen.findByRole("button", { name: /Continue with telebirr/ }));
    await waitFor(() => expect(app.session.getSnapshot().status).toBe("error"));
    expect(
      within(screen.getByRole("status")).getByText("We couldn't sign you in"),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Win real prizes in live drops",
    );
    bridge.authOutcome = null;
    await act(() => vi.advanceTimersByTimeAsync(TAP_LATCH_MS + 50)); // a later tap, not the same one
    fireEvent.click(screen.getByRole("button", { name: /Continue with telebirr/ }));
    await waitFor(() => expect(app.session.getSnapshot().status).toBe("signed-in"));
    expect(bridge.calls.getAuthCode).toBe(2);
  });

  it("flag on, the exchange gets no answer: the offline banner", async () => {
    mock.db.config.flags.telebirrLogin = true;
    const { app } = await openA1();
    mock.use("auth:NETWORK", { once: true });
    fireEvent.click(await screen.findByRole("button", { name: /Continue with telebirr/ }));
    await waitFor(() =>
      expect(app.session.getSnapshot()).toMatchObject({ status: "error", error: "offline" }),
    );
    expect(within(screen.getByRole("status")).getByText("You're offline")).toBeInTheDocument();
  });

  it("the legal line links /config's Terms and Privacy for the locale, https only, in a new tab", async () => {
    mock.db.config.consent.termsUrl.am = "https://drop.et/am/terms";
    mock.db.config.consent.privacyUrl.am = "javascript:alert(1)";
    await openA1({ locale: "am" });
    await waitFor(() =>
      expect(screen.getByRole("link", { name: "ደንቦች" })).toHaveAttribute(
        "href",
        "https://drop.et/am/terms",
      ),
    );
    expect(screen.getByRole("link", { name: "ደንቦች" })).toHaveAttribute("target", "_blank");
    expect(screen.queryByRole("link", { name: "ግላዊነት" })).toBeNull();
    expect(screen.getByText("ግላዊነት")).toBeInTheDocument();
  });

  it("the language toggle changes the screen at once, signed out (nothing to save it with)", async () => {
    await openA1({ locale: "en" });
    fireEvent.click(screen.getByRole("radio", { name: "አማ" }));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "በቀጥታ ጨረታዎች እውነተኛ ሽልማቶችን ያሸንፉ",
    );
    expect(screen.getByRole("radio", { name: "አማ" })).toHaveAttribute("aria-checked", "true");
    expect(mock.log.some((entry) => entry.op === "PATCH /me/preferences")).toBe(false);
  });

  it("otpLogin off: no phone login on offer", async () => {
    mock.db.config.flags.otpLogin = false;
    await openA1();
    await waitFor(() =>
      expect(screen.queryByRole("link", { name: "Log in or sign up" })).toBeNull(),
    );
  });
});
