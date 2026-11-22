// F02b AC 4 (consent routing) and the sign-in error state, rendered against the shared mock API.
import { idempotencyHeader, meQuery, newIdempotencyKey, unwrap, type ApiClient } from "@drop/api";
import { setupMockServer } from "@drop/api/mocks/node";
import { I18nProvider, type Locale } from "@drop/i18n";
import { createTelebirrBridge } from "@drop/telebirr";
import { createMockTelebirr } from "@drop/telebirr/mock";
import { QueryClientProvider, useMutation, useQuery } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { bootApp, expireSessions, problem, refuseNextRefresh } from "../test/app";
import { createAppQueryClient } from "./query-client";
import { SESSION_TIMING } from "./session";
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

describe("/welcome is only for a user who hasn't consented (F02c AC 1)", () => {
  it("a consented user on /welcome is sent to /, and the route is not shown while redirecting", async () => {
    navigation.pathname = "/welcome/";
    const app = renderGate();
    await waitFor(() => expect(navigation.replace).toHaveBeenCalledWith("/"));
    expect(navigation.replace).toHaveBeenCalledTimes(1);
    expect(app.session.getSnapshot().consentRequired).toBe(false);
    expect(screen.queryByRole("heading", { name: "Route content" })).toBeNull();
  });

  it("without a session (outside telebirr) /welcome sends you to /: there is nothing to consent with", async () => {
    navigation.pathname = "/welcome/";
    const app = renderGate(bootApp({ bridge: createTelebirrBridge(undefined) }));
    await waitFor(() => expect(navigation.replace).toHaveBeenCalledWith("/"));
    expect(app.session.getSnapshot().status).toBe("anonymous");
    expect(navigation.replace).toHaveBeenCalledTimes(1);
  });

  it("after consent the user is sent from /welcome to /, and not back", async () => {
    mock.db.me.consentVersion = null;
    navigation.pathname = "/welcome/";
    const app = renderGate();
    await signedIn(app);
    expect(screen.getByRole("heading", { name: "Route content" })).toBeInTheDocument();
    expect(navigation.replace).not.toHaveBeenCalled();

    act(() => app.session.markConsented());
    await waitFor(() => expect(navigation.replace).toHaveBeenCalledWith("/"));
    expect(screen.queryByRole("heading", { name: "Route content" })).toBeNull();
    navigation.pathname = "/";
    act(() => app.session.markConsented()); // a re-render on Home
    expect(navigation.replace).toHaveBeenCalledTimes(1);
    expect(navigation.replace).not.toHaveBeenCalledWith("/welcome");
  });

  it("while the session signs in, /welcome shows A1 (the exported HTML already has it)", () => {
    mock.db.me.consentVersion = null;
    navigation.pathname = "/welcome/";
    const app = renderGate();
    expect(app.session.getSnapshot().status).not.toBe("signed-in");
    expect(screen.getByRole("heading", { name: "Route content" })).toBeInTheDocument();
  });
});

describe("CONSENT_REQUIRED from any request sends the user to A1 (design-spec §6, F02c)", () => {
  // The contract declares CONSENT_REQUIRED on no operation (contract request 001), so the mock can't answer it:
  // the test answers it, as drop-backend B04 does for a write before consent.
  const refuse = (path: string) => (sent: string) =>
    sent === path ? problem(403, "CONSENT_REQUIRED") : undefined;

  function Me({ api }: { api: ApiClient }) {
    const { status } = useQuery(meQuery(api));
    return <h1>Me {status}</h1>;
  }

  function SaveReminders({ api }: { api: ApiClient }) {
    const { mutate, status } = useMutation({
      mutationFn: () =>
        unwrap(
          api.PATCH("/me/preferences", {
            params: { header: idempotencyHeader(newIdempotencyKey()) },
            body: { remindersEnabled: true },
          }),
        ),
    });
    return (
      <button type="button" onClick={() => mutate()}>
        Save {status}
      </button>
    );
  }

  function renderApp(app: ReturnType<typeof bootApp>, children: React.ReactNode) {
    render(
      <QueryClientProvider client={createAppQueryClient(app.session)}>
        <I18nProvider locale="en">
          <SessionGate session={app.session}>{children}</SessionGate>
        </I18nProvider>
      </QueryClientProvider>,
    );
  }

  // Defensive: drop-backend's contract 0.1.3 (not synced yet) says reads still work before consent — only writes
  // answer CONSENT_REQUIRED. The app QueryClient handles both caches the same way, so a read is covered anyway.
  it("from a query", async () => {
    const app = bootApp({ answer: refuse("/me") });
    renderApp(app, <Me api={app.api} />);
    await waitFor(() => expect(navigation.replace).toHaveBeenCalledWith("/welcome"));
    expect(app.session.getSnapshot().consentRequired).toBe(true);
  });

  it("from a write", async () => {
    const app = bootApp({ answer: refuse("/me/preferences") });
    renderApp(app, <SaveReminders api={app.api} />);
    await signedIn(app);
    fireEvent.click(screen.getByRole("button", { name: /Save/ }));
    await waitFor(() => expect(navigation.replace).toHaveBeenCalledWith("/welcome"));
    expect(app.session.getSnapshot().consentRequired).toBe(true);
  });

  it("any other refusal doesn't", async () => {
    const app = bootApp({
      answer: (sent) => (sent === "/me" ? problem(403, "FORBIDDEN") : undefined),
    });
    renderApp(app, <Me api={app.api} />);
    expect(await screen.findByRole("heading", { name: "Me error" })).toBeInTheDocument();
    expect(app.session.getSnapshot().consentRequired).toBe(false);
    expect(navigation.replace).not.toHaveBeenCalled();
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
    // The focus moves in an effect, which can run after the commit that clears aria-busy.
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole("heading", { name: "You're offline" })),
    );
  });
});

describe("a hand-over (F02e)", () => {
  it("a hand-over remounts the route: a screen's own state starts fresh; a refresh keeps it", async () => {
    function Taps() {
      const [taps, setTaps] = useState(0);
      return (
        <button type="button" onClick={() => setTaps((n) => n + 1)}>
          taps {taps}
        </button>
      );
    }
    const app = bootApp();
    render(
      <I18nProvider locale="en">
        <SessionGate session={app.session}>
          <Taps />
        </SessionGate>
      </I18nProvider>,
    );
    await signedIn(app);
    fireEvent.click(screen.getByRole("button", { name: "taps 0" }));
    expireSessions(mock);
    await act(() => app.api.GET("/me")); // a refresh: the same identity
    expect(app.session.getSnapshot().identity).toBe(0);
    expect(screen.getByRole("button", { name: "taps 1" })).toBeInTheDocument();

    refuseNextRefresh(mock);
    await act(() => app.api.GET("/me")); // a hand-over
    expect(app.session.getSnapshot()).toMatchObject({ status: "signed-in", identity: 1 });
    expect(screen.getByRole("button", { name: "taps 0" })).toBeInTheDocument();
  });
});

describe("a Try again that gets no answer (F05d)", () => {
  afterEach(() => vi.useRealTimers());

  it("a Try again that never answers ends: after 60 s the button works and asks for a new code", async () => {
    vi.useFakeTimers();
    const run = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
    const bridge = createMockTelebirr({ authOutcome: "failed" });
    renderGate(bootApp({ bridge }));
    await run(0);
    const getAuthCode = vi.fn(() => new Promise<string>(() => {}));
    bridge.getAuthCode = getAuthCode; // telebirr stops answering

    const button = () => screen.getByRole("button", { name: "Try again" });
    fireEvent.click(button());
    await run(SESSION_TIMING.authCodeMs - 1);
    expect(button()).toHaveAttribute("aria-busy", "true");
    await run(1);
    expect(button()).toHaveAttribute("aria-busy", "false");
    expect(screen.getByRole("heading", { name: "We couldn't sign you in" })).toBeInTheDocument();
    fireEvent.click(button());
    await run(0);
    expect(getAuthCode).toHaveBeenCalledTimes(2);
  });
});

describe("the limit on automatic sign-ins (F05e G2)", () => {
  it("at the limit the sign-in error shows with Try again, which signs in", async () => {
    const app = renderGate();
    await signedIn(app);
    mock.use("refresh:NETWORK");
    for (let round = 0; round < 4; round += 1) {
      expireSessions(mock);
      await act(async () => {
        await app.api.GET("/me").catch(() => undefined);
        await app.api.GET("/me").catch(() => undefined);
      });
    }
    const heading = screen.getByRole("heading", { name: "We couldn't sign you in" });
    expect(heading).toHaveFocus();
    expect(screen.queryByRole("heading", { name: "Route content" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { name: "Route content" })).toBeInTheDocument();
  });
});

describe("a spent token's sign-in (F05e G1)", () => {
  it("the route keeps its own state until telebirr answers, then remounts once", async () => {
    let mounts = 0;
    function Route() {
      const [mount] = useState(() => ++mounts);
      return <h1>mount {mount}</h1>;
    }
    const bridge = createMockTelebirr();
    const app = bootApp({ bridge });
    render(
      <I18nProvider locale="en">
        <SessionGate session={app.session}>
          <Route />
        </SessionGate>
      </I18nProvider>,
    );
    await signedIn(app);
    const before = mounts;
    expireSessions(mock);
    mock.use("refresh:NETWORK", { once: true });
    await act(async () => void (await app.api.GET("/me").catch(() => undefined)));
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    const getAuthCode = bridge.getAuthCode.bind(bridge);
    let asked = false;
    bridge.getAuthCode = async () => {
      asked = true;
      await held;
      return getAuthCode();
    };
    const me = app.api.GET("/me");
    await waitFor(() => expect(asked).toBe(true));
    expect(screen.getByRole("heading", { name: `mount ${before}` })).toBeInTheDocument();
    expect(mounts).toBe(before);
    release();
    await act(() => me);
    expect(await screen.findByRole("heading", { name: `mount ${before + 1}` })).toBeInTheDocument();
  });
});
