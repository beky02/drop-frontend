// F02b AC 4 (consent routing) and the sign-in error state, rendered against the shared mock API.
import { setupMockServer } from "@drop/api/mocks/node";
import { I18nProvider, type Locale } from "@drop/i18n";
import { createMockTelebirr } from "@drop/telebirr/mock";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { bootApp } from "../test/app";
import { SessionGate } from "./session-gate";

const navigation = vi.hoisted(() => ({ pathname: "/wallet/", replace: vi.fn() }));
vi.mock("next/navigation", () => ({
  usePathname: () => navigation.pathname,
  useRouter: () => ({ replace: navigation.replace }),
}));

const mock = setupMockServer();
beforeAll(() => mock.listen());
beforeEach(() => {
  navigation.pathname = "/wallet/";
  navigation.replace.mockReset();
});
afterEach(() => mock.reset());
afterAll(() => mock.close());

function renderGate(app = bootApp(), locale: Locale = "en") {
  render(
    <I18nProvider locale={locale}>
      <SessionGate session={app.session}>
        <h1>Route content</h1>
      </SessionGate>
    </I18nProvider>,
  );
  return app;
}

const signedIn = (app: ReturnType<typeof bootApp>) =>
  waitFor(() => expect(app.session.getSnapshot().status).toBe("signed-in"));

describe("consent routing (AC 4)", () => {
  it("a first-time user is sent to /welcome", async () => {
    mock.db.me.consentVersion = null;
    renderGate();
    await waitFor(() => expect(navigation.replace).toHaveBeenCalledWith("/welcome"));
    expect(navigation.replace).toHaveBeenCalledTimes(1);
  });

  it("a consented user is never sent there", async () => {
    const app = renderGate();
    await signedIn(app);
    expect(screen.getByRole("heading")).toHaveTextContent("Route content");
    expect(navigation.replace).not.toHaveBeenCalled();
  });

  it("a first-time user already on /welcome stays there", async () => {
    mock.db.me.consentVersion = null;
    navigation.pathname = "/welcome/";
    const app = renderGate();
    await signedIn(app);
    expect(navigation.replace).not.toHaveBeenCalled();
  });

  it("after consent (markConsented) nobody is sent to /welcome again", async () => {
    mock.db.me.consentVersion = null;
    const app = renderGate();
    await waitFor(() => expect(navigation.replace).toHaveBeenCalledTimes(1));
    navigation.pathname = "/";
    act(() => app.session.markConsented());
    expect(await screen.findByRole("heading", { name: "Route content" })).toBeInTheDocument();
    expect(navigation.replace).toHaveBeenCalledTimes(1);
  });

  it("a first-time user never sees the route they opened before the redirect lands", async () => {
    mock.db.me.consentVersion = null;
    renderGate();
    await waitFor(() => expect(navigation.replace).toHaveBeenCalledWith("/welcome"));
    expect(screen.queryByRole("heading", { name: "Route content" })).toBeNull();
  });
});

describe("a sign-in that fails", () => {
  it("shows the generic error with a retry that asks telebirr for a new code", async () => {
    mock.use("auth:UNAUTHENTICATED", { once: true });
    const bridge = createMockTelebirr();
    renderGate(bootApp({ bridge }));

    expect(
      await screen.findByRole("heading", { name: "We couldn't sign you in" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Something went wrong while signing you in with telebirr. Please try again.",
      ),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByRole("heading", { name: "Route content" })).toBeInTheDocument();
    expect(bridge.calls.getAuthCode).toBe(2);
  });

  it("offline shows G3's copy, in Amharic too", async () => {
    mock.use("auth:NETWORK");
    renderGate(bootApp(), "am");
    expect(await screen.findByRole("heading", { name: "ከመስመር ውጭ ነዎት" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "እንደገና ይሞክሩ" })).toBeInTheDocument();
  });

  it("keeps the error on screen, with the button busy but focusable, while the retry runs; a second tap does nothing", async () => {
    mock.use("auth:NETWORK");
    const bridge = createMockTelebirr();
    renderGate(bootApp({ bridge }));
    const button = await screen.findByRole("button", { name: "Try again" });
    fireEvent.click(button);
    fireEvent.click(button);
    expect(screen.getByRole("heading", { name: "You're offline" })).toBeInTheDocument();
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(button).not.toBeDisabled(); // stays in the focus order for a screen reader
    await waitFor(() => expect(button).toHaveAttribute("aria-busy", "false"));
    expect(bridge.calls.getAuthCode).toBe(2); // the first sign-in and one retry
  });

  it("moves focus to the error's heading when it appears, and back to it when a retry fails", async () => {
    mock.use("auth:NETWORK");
    renderGate();
    const heading = await screen.findByRole("heading", { name: "You're offline" });
    await waitFor(() => expect(document.activeElement).toBe(heading));

    const button = screen.getByRole("button", { name: "Try again" });
    act(() => button.focus());
    fireEvent.click(button);
    await waitFor(() => expect(button).toHaveAttribute("aria-busy", "false"));
    expect(document.activeElement).toBe(screen.getByRole("heading", { name: "You're offline" }));
  });
});
