// F02b AC 4 (consent routing) and the sign-in error state, rendered against the shared mock API.
import { idempotencyHeader, meQuery, newIdempotencyKey, unwrap, type ApiClient } from "@drop/api";
import { setupMockServer } from "@drop/api/mocks/node";
import { I18nProvider, type Locale } from "@drop/i18n";
import { ALL_NAMESPACES } from "@drop/i18n/testing";
import { createTelebirrBridge } from "@drop/telebirr";
import { createMockTelebirr } from "@drop/telebirr/mock";
import { QueryClientProvider, useMutation, useQuery } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { bootApp, expireSessions, problem, refuseNextRefresh } from "../test/app";
import { ROUTES } from "../routes";
import { createAppQueryClient } from "./query-client";
import { isProtected, logOut, SessionGate } from "./session-gate";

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
    <I18nProvider messages={ALL_NAMESPACES} locale={locale}>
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

  // F61 D4: the consent view links to the terms, so a user who owes consent can read them (the static export adds
  // the trailing slash; the links carry `?lang`, which isn't part of the path).
  it.each(["/legal/terms/", "/legal/privacy/"])(
    "a first-time user on %s stays there and reads it",
    async (pathname) => {
      mock.db.me.consentVersion = null;
      navigation.pathname = pathname;
      const app = renderGate();
      await signedIn(app);
      expect(app.session.getSnapshot().consentRequired).toBe(true);
      expect(screen.getByRole("heading", { name: "Route content" })).toBeInTheDocument();
      expect(navigation.replace).not.toHaveBeenCalled();
    },
  );

  // Only the two pages, as typed (security review SEC1/SEC2, F61): a look-alike, another page under /legal/ or an encoded
  // path a server may resolve elsewhere still goes to the consent view.
  it.each([
    "/legalx/",
    "/legal-terms/",
    "/legal/",
    "/legal/other/",
    "/legal/..%2fme/",
    "/legal/terms/x/",
  ])("a first-time user on %s is still sent to /welcome", async (pathname) => {
    mock.db.me.consentVersion = null;
    navigation.pathname = pathname;
    renderGate();
    await waitFor(() => expect(navigation.replace).toHaveBeenCalledWith("/welcome"));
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

  it("without a session /welcome stays: A1 is where phase 1's login starts (F33a)", async () => {
    navigation.pathname = "/welcome/";
    const app = renderGate(bootApp({ insideTelebirr: false }));
    await waitFor(() => expect(app.session.getSnapshot().status).toBe("anonymous"));
    expect(screen.getByRole("heading", { name: "Route content" })).toBeInTheDocument();
    expect(navigation.replace).not.toHaveBeenCalled();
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

// F33's list (F66a, from F60's review): only these need an account; every other route is open signed out.
const PROTECTED_ROUTES = (path: string) =>
  ["/drop/wait", "/drop/joining", "/drop/joined", "/drop/live"].includes(path) ||
  ["/me", "/claim"].some((tree) => path === tree || path.startsWith(`${tree}/`));

/** The sign-in sheet over Home (F79), with the way back when there is one. */
const sheet = (next?: string) =>
  `/?sheet=signin&step=start&reason=general${next ? `&next=${encodeURIComponent(next)}` : ""}`;

describe("Log out lands on the plain sign-in sheet (F66a, QA1: 03-flows §1b, the next sign-in goes Home; F79)", () => {
  afterEach(() => window.history.replaceState(null, "", "/"));

  it("the user's own Log out on Me: the sheet without next; an ended session elsewhere keeps its way back", async () => {
    navigation.pathname = "/me/";
    const app = renderGate(bootApp({ insideTelebirr: false }));
    app.session.signIn({
      accessToken: "phone-access",
      refreshToken: "phone-refresh",
      consentRequired: false,
    });
    await waitFor(() => expect(app.session.getSnapshot().status).toBe("signed-in"));
    await act(() => logOut(app.session));
    await waitFor(() => expect(navigation.replace).toHaveBeenCalled());
    expect(navigation.replace).toHaveBeenLastCalledWith(sheet());
  });

  it("a Log out with no session to end leaves no mark: a later session that ends by itself keeps next (review SEC2, Q4)", async () => {
    navigation.pathname = "/me/";
    const app = renderGate(bootApp({ insideTelebirr: false }));
    await waitFor(() => expect(app.session.getSnapshot().status).toBe("anonymous"));
    await act(() => logOut(app.session)); // nothing to sign out of
    app.session.signIn({
      accessToken: "phone-access",
      refreshToken: "phone-refresh",
      consentRequired: false,
    });
    await waitFor(() => expect(app.session.getSnapshot().status).toBe("signed-in"));
    navigation.replace.mockClear();
    await act(() => app.session.signOut()); // as a refused refresh ends it
    await waitFor(() => expect(navigation.replace).toHaveBeenCalled());
    expect(navigation.replace).toHaveBeenLastCalledWith(sheet("/me/"));
  });

  it("a session that ends without a Log out (signed out by another reason) still comes back with next", async () => {
    navigation.pathname = "/me/";
    const app = renderGate(bootApp({ insideTelebirr: false }));
    app.session.signIn({
      accessToken: "phone-access",
      refreshToken: "phone-refresh",
      consentRequired: false,
    });
    await waitFor(() => expect(app.session.getSnapshot().status).toBe("signed-in"));
    await act(() => app.session.signOut()); // not Log out: as a refused refresh ends it
    await waitFor(() => expect(navigation.replace).toHaveBeenCalled());
    expect(navigation.replace).toHaveBeenLastCalledWith(sheet("/me/"));
  });
});

describe("which routes need an account (F66a)", () => {
  it("every route in ROUTES is protected or open as F33's list says", () => {
    expect(ROUTES.length).toBeGreaterThan(30);
    for (const { path } of ROUTES) {
      expect([path, isProtected(path)]).toEqual([path, PROTECTED_ROUTES(path)]);
      expect([`${path}/`, isProtected(`${path}/`)]).toEqual([`${path}/`, PROTECTED_ROUTES(path)]);
    }
  });

  it("an encoded or dot segment is protected: a web server may resolve it to /me (security review SEC1, F60)", () => {
    for (const path of [
      "/practice/..%2Fme/",
      "/practice/%2e%2e/me/",
      "/drops/..%2Fclaim/",
      "/winners/../me/wallet/",
      "/fairness/./x",
      "/drop%2Flive/",
    ]) {
      expect([path, isProtected(path)]).toEqual([path, true]);
    }
  });

  it("a protected page by its exported file or with a doubled slash is protected; an open one stays open (review SEC1)", () => {
    for (const path of [
      "/drop/live/index.html",
      "/drop/wait/index.html",
      "/drop/joined/index.html",
      "/me/index.html",
      "//me/",
      "//claim/status/",
      "/drop//live/",
    ]) {
      expect([path, isProtected(path)]).toEqual([path, true]);
    }
    for (const path of ["/index.html", "/drops/index.html", "//drops/", "/practice//live/"]) {
      expect([path, isProtected(path)]).toEqual([path, false]);
    }
  });
});

describe("protected routes and next= (F33a AC 2)", () => {
  const anonymous = () => bootApp({ insideTelebirr: false });
  /** The query the page was opened with: the gate reads it from the URL (jsdom's), as a static export must. */
  const opened = (search: string) => window.history.replaceState(null, "", `/${search}`);
  afterEach(() => window.history.replaceState(null, "", "/"));

  it.each([
    ["/me/", ""],
    ["/me/wallet/", ""],
    ["/me/notifications/", ""],
    ["/claim/", "?id=d1"],
    ["/claim/status/", "?id=d1"],
    ["/drop/wait/", "?id=d1"],
    ["/drop/joining/", "?id=d1"],
    ["/drop/joined/", "?id=d1"],
    ["/drop/live/", "?id=d1"],
  ])(
    "signed out on %s%s: to the sign-in sheet with the way back, and the route never shows",
    async (pathname, search) => {
      navigation.pathname = pathname;
      opened(search);
      renderGate(anonymous());
      await waitFor(() =>
        expect(navigation.replace).toHaveBeenCalledWith(sheet(`${pathname}${search}`)),
      );
      expect(screen.queryByRole("heading", { name: "Route content" })).toBeNull();
    },
  );

  it.each([
    "/",
    "/drops/",
    "/drop/",
    "/winners/",
    "/practice/",
    "/login/",
    "/signup/",
    "/help/",
    "/meet/",
  ])("signed out on %s: the route shows (screens before login)", async (pathname) => {
    navigation.pathname = pathname;
    const app = renderGate(anonymous());
    await waitFor(() => expect(app.session.getSnapshot().status).toBe("anonymous"));
    expect(screen.getByRole("heading", { name: "Route content" })).toBeInTheDocument();
    expect(navigation.replace).not.toHaveBeenCalled();
  });

  it.each([
    ["/welcome/", "?next=%2Fme%2Fwallet%2F", "/me/wallet/"],
    ["/welcome/", "?next=%2Fdrop%2Flive%2F%3Fid%3Dd1", "/drop/live/?id=d1"],
    ["/login/", "?next=%2Fdrops", "/drops"],
    ["/signup/", "", "/"],
    ["/login/code/", "", "/"],
  ])("signed in on %s%s: to %s", async (pathname, search, target) => {
    navigation.pathname = pathname;
    opened(search);
    renderGate();
    await waitFor(() => expect(navigation.replace).toHaveBeenCalledWith(target));
    expect(navigation.replace).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["another site", "https://evil.example/me"],
    ["a protocol-relative URL", "//evil.example/me"],
    ["a backslash", "/\\evil.example/me"],
    ["a tab the parser drops", "/\t/evil.example/me"],
    ["a newline the parser drops (F66a)", "/\n/evil.example/me"],
    ["an encoded double slash (F66a)", "/%2F%2Fevil.example/me"],
    ["a data: URL (F66a)", "data:text/html,<script>alert(1)</script>"],
    ["a script", "javascript:alert(1)"],
    ["a path outside routes.ts", "/admin"],
    ["a sign-in page (a loop)", "/login"],
    ["no leading slash", "me/wallet"],
    // F12a SEC1: the URL parser resolves the dots to "//", which the router can't take.
    ["only slashes once its dots resolve", "/.//"],
    ["only slashes once an escaped dot resolves", "/%2e//?x=1"],
  ])("a next= that is %s is ignored: Home", async (_, next) => {
    navigation.pathname = "/welcome/";
    opened(`?next=${encodeURIComponent(next)}`);
    renderGate();
    await waitFor(() => expect(navigation.replace).toHaveBeenCalledWith("/"));
  });

  it("signed in on A3 but must consent: /welcome keeps A3's own next, not A3 (a terms change after a protected link)", async () => {
    mock.db.me.consentVersion = null;
    navigation.pathname = "/login/code/";
    opened(`?next=${encodeURIComponent("/drop/live/?id=d1")}`);
    renderGate();
    await waitFor(() =>
      expect(navigation.replace).toHaveBeenCalledWith(
        `/welcome?next=${encodeURIComponent("/drop/live/?id=d1")}`,
      ),
    );
  });

  it("a user who must consent goes to /welcome with the way back, and returns there after consenting", async () => {
    mock.db.me.consentVersion = null;
    navigation.pathname = "/me/drops/";
    const app = renderGate();
    await waitFor(() =>
      expect(navigation.replace).toHaveBeenCalledWith(
        `/welcome?next=${encodeURIComponent("/me/drops/")}`,
      ),
    );
    navigation.pathname = "/welcome/";
    opened(`?next=${encodeURIComponent("/me/drops/")}`);
    act(() => app.session.markConsented());
    await waitFor(() => expect(navigation.replace).toHaveBeenLastCalledWith("/me/drops/"));
  });

  it.each(["/welcome/", "/login/", "/login/code/", "/signup/"])(
    "a sign-in error on %s stays there: the sign-in pages are where it's recovered (A1 shows it itself)",
    async (pathname) => {
      const bridge = createMockTelebirr();
      bridge.authOutcome = "failed";
      navigation.pathname = pathname;
      const app = renderGate(bootApp({ bridge }));
      await waitFor(() => expect(app.session.getSnapshot().status).toBe("error"));
      expect(screen.getByRole("heading", { name: "Route content" })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
    },
  );

  // F61 (quality review Q1): a legal link opens a new tab, whose launch may fail (a 429, offline, a refused telebirr
  // prompt). The Terms and Privacy need nothing from the server, so they stay readable under a failed sign-in.
  it.each(["/legal/terms/", "/legal/privacy/"])(
    "a sign-in error on %s keeps the page: the text needs no session",
    async (pathname) => {
      const bridge = createMockTelebirr();
      bridge.authOutcome = "failed";
      navigation.pathname = pathname;
      const app = renderGate(bootApp({ bridge }));
      await waitFor(() => expect(app.session.getSnapshot().status).toBe("error"));
      expect(screen.getByRole("heading", { name: "Route content" })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
    },
  );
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
        <I18nProvider messages={ALL_NAMESPACES} locale="en">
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
      <I18nProvider messages={ALL_NAMESPACES} locale="en">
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
    await run(59_999);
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
