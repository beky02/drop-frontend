// F79: the sign-in sheet on the app's wiring against the stateful mock — opened by the URL over the page, its steps in
// place, closed as one Back, and on to `next` once signed in. The navigation mock follows the window's URL, as Next 16
// keeps `useSearchParams` in step with the history API (detail-sheet-back.test.tsx's approach); the real browser's half
// is e2e/auth.spec.ts.
import { FIXTURE_IDS, MOCK_OTP_CODE, OWN_PHONE } from "@drop/api/mocks";
import { setupMockServer } from "@drop/api/mocks/node";
import { queryKeys } from "@drop/api";
import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { onSheetEntry } from "../../lib/back";
import { openSignIn } from "./sign-in-url";
import { openScreen } from "../../test/screen";
import { loginState } from "./login-state";
import { SignInHost } from "./sign-in-host";

const router = vi.hoisted(() => ({
  push: vi.fn(),
  back: vi.fn(),
  // A route change the app asks for, as the browser shows it.
  replace: vi.fn((href: string) => window.history.replaceState({}, "", href)),
}));
/** The event the patched history methods fire, as Next's patch tells its router (below). */
const URL_CHANGED = "f79-url-changed";
vi.mock("next/navigation", async () => {
  const { useMemo, useSyncExternalStore } = await import("react");
  const subscribe = (notify: () => void) => {
    window.addEventListener("popstate", notify);
    window.addEventListener(URL_CHANGED, notify);
    return () => {
      window.removeEventListener("popstate", notify);
      window.removeEventListener(URL_CHANGED, notify);
    };
  };
  const useHere = (read: () => string) => useSyncExternalStore(subscribe, read, () => "");
  return {
    usePathname: () => useHere(() => window.location.pathname),
    useRouter: () => router,
    useSearchParams: () => {
      const query = useHere(() => window.location.search);
      return useMemo(() => new URLSearchParams(query), [query]);
    },
  };
});

const nativePush = window.history.pushState;
const nativeReplace = window.history.replaceState;
beforeAll(() => {
  window.history.pushState = function pushState(...args) {
    nativePush.apply(window.history, args);
    window.dispatchEvent(new Event(URL_CHANGED));
  };
  window.history.replaceState = function replaceState(...args) {
    nativeReplace.apply(window.history, args);
    window.dispatchEvent(new Event(URL_CHANGED));
  };
});
afterAll(() => {
  window.history.pushState = nativePush;
  window.history.replaceState = nativeReplace;
});

/** Waits for the popstate a `history.back()` fires (jsdom fires it after a task). */
const traverse = (go: () => void) =>
  act(
    () =>
      new Promise<void>((resolve) => {
        window.addEventListener("popstate", () => resolve(), { once: true });
        go();
      }),
  );

const mock = setupMockServer();
beforeAll(() => mock.listen());
beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  router.replace.mockClear();
  window.sessionStorage.clear();
  window.history.replaceState(null, "", "/");
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  mock.reset();
});
afterAll(() => mock.close());

const JOIN_CODE = () => mock.db.drops[FIXTURE_IDS.lgTv]!.code!;
const query = (params: Record<string, string>) => `?${new URLSearchParams(params).toString()}`;

/** The page at `url` with the shell's host, as the app shell mounts it. */
async function open(url: string, options: Parameters<typeof openScreen>[1] = {}) {
  window.history.replaceState(null, "", url);
  const view = await openScreen((deps) => <SignInHost api={deps.api} session={deps.session} />, {
    insideTelebirr: false,
    ...options,
  });
  // The sheet's chunk loads.
  await act(() => vi.advanceTimersByTimeAsync(50));
  return view;
}
const dialog = (name: string | RegExp) => screen.findByRole("dialog", { name });
const here = () => `${window.location.pathname}${window.location.search}`;
const field = () => screen.getByRole("textbox", { name: "Phone number" });

/** The page opened, then the sheet over it from a control on it (`openSignIn`: its own entry). */
async function openOver(url: string, options: Parameters<typeof openScreen>[1] = {}) {
  const view = await open(url, options);
  act(() => openSignIn("general", null));
  await act(() => vi.advanceTimersByTimeAsync(50));
  return view;
}

describe("the sheet over the page (F79 §1)", () => {
  it("a redirect's sheet (the gate, an old page) opens from the URL with the general heading, as that one entry: ✕ takes it out in place", async () => {
    window.history.replaceState(null, "", "/drops/");
    window.history.pushState(null, "", "/");
    await open(`/${query({ sheet: "signin", step: "telegram", reason: "general" })}`);
    const sheet = await dialog("Sign in or sign up");
    expect(within(sheet).getByText("One quick step. No password, ever.")).toBeInTheDocument();
    // A step it doesn't know is start: the phone form, no Telegram (Q8).
    expect(field()).toBeInTheDocument();
    expect(within(sheet).queryByText(/Telegram/)).toBeNull();
    // Never stacked over a copy of its page: Back after it goes where the visit came from.
    expect(onSheetEntry()).toBe(false);
    const before = window.history.length;
    fireEvent.click(within(sheet).getByRole("button", { name: "Close" }));
    expect(here()).toBe("/");
    expect(window.history.length).toBe(before);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("opened from the page: its own entry over it; ✕ closes it as one Back, phone Back too", async () => {
    await openOver("/winners/");
    const sheet = await dialog("Sign in or sign up");
    expect(onSheetEntry()).toBe(true);
    await traverse(() => fireEvent.click(within(sheet).getByRole("button", { name: "Close" })));
    expect(here()).toBe("/winners/");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    act(() => openSignIn("general", null));
    expect(await dialog("Sign in or sign up")).toBeInTheDocument();
    await traverse(() => window.history.back());
    expect(here()).toBe("/winners/");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("the steps change in place: Send code shows the code step, the same entry (Back still closes the sheet)", async () => {
    await openOver("/winners/");
    await dialog("Sign in or sign up");
    const before = window.history.length;
    fireEvent.change(field(), { target: { value: OWN_PHONE.slice(4) } });
    fireEvent.click(screen.getByRole("button", { name: /Send code/ }));
    expect(await screen.findByRole("heading", { name: "Enter the code" })).toBeInTheDocument();
    expect(new URLSearchParams(window.location.search).get("step")).toBe("code");
    expect(window.history.length).toBe(before);
    expect(onSheetEntry()).toBe(true);
    // The number never in the URL.
    expect(window.location.href).not.toContain(OWN_PHONE.slice(4));
    await traverse(() => window.history.back());
    expect(here()).toBe("/winners/");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("no close while a request is out: ✕ waits for the answer", async () => {
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    await open(`/${query({ sheet: "signin", reason: "general" })}`, {
      delay: (path) => (path === "/auth/otp/request" ? held : undefined),
    });
    const sheet = await dialog("Sign in or sign up");
    fireEvent.change(field(), { target: { value: OWN_PHONE.slice(4) } });
    fireEvent.click(screen.getByRole("button", { name: /Send code/ }));
    await act(() => vi.advanceTimersByTimeAsync(50));
    fireEvent.click(within(sheet).getByRole("button", { name: "Close" }));
    await act(() => vi.advanceTimersByTimeAsync(50));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    release();
    expect(await screen.findByRole("heading", { name: "Enter the code" })).toBeInTheDocument();
  });
});

describe("why: the join heading (F79 §2)", () => {
  const joinUrl = () =>
    `/${query({ sheet: "signin", reason: "join", next: `/drop/?code=${JOIN_CODE()}&sheet=join` })}`;

  it("names the drop from what the app already read: product, when and fee, and reads nothing for it", async () => {
    const { sent } = await open(joinUrl(), {
      prepare: (client) => {
        const drop = mock.db.drops[FIXTURE_IDS.lgTv]!;
        client.setQueryData(queryKeys.byCode(JOIN_CODE()), drop);
      },
    });
    const sheet = await dialog("Sign in to join");
    expect(within(sheet).getByText(/^LG 55" TV · .+ · ETB 10$/)).toBeInTheDocument();
    expect(sent.filter((r) => r.path.startsWith("/drops/by-code/"))).toHaveLength(0);
  });

  it("names the drop from a drop list's row the app read (Home's, Drops'), and reads nothing for it", async () => {
    const { sent } = await open(joinUrl(), {
      prepare: (client) => {
        const drop = mock.db.drops[FIXTURE_IDS.lgTv]!;
        client.setQueryData(queryKeys.drops("upcoming"), { items: [drop], nextCursor: null });
      },
    });
    const sheet = await dialog("Sign in to join");
    expect(within(sheet).getByText(/^LG 55" TV · .+ · ETB 10$/)).toBeInTheDocument();
    expect(sent.filter((r) => r.path.startsWith("/drops/by-code/"))).toHaveLength(0);
  });

  it("with no copy cached, one read by its code", async () => {
    const { sent } = await open(joinUrl());
    const sheet = await dialog("Sign in to join");
    expect(await within(sheet).findByText(/^LG 55" TV · .+ · ETB 10$/)).toBeInTheDocument();
    expect(sent.filter((r) => r.path.startsWith("/drops/by-code/"))).toHaveLength(1);
  });

  it("a join whose next isn't the app's is the general heading, and goes nowhere after", async () => {
    await open(
      `/${query({ sheet: "signin", reason: "join", next: "https://evil.example/drop?code=DR-7K2Q9" })}`,
    );
    expect(await dialog("Sign in or sign up")).toBeInTheDocument();
  });
});

describe("on once signed in (F79 §6)", () => {
  /** Through the start and code steps with the mock's right code. */
  async function signIn(phone = OWN_PHONE) {
    fireEvent.change(field(), { target: { value: phone.slice(4) } });
    fireEvent.click(screen.getByRole("button", { name: /Send code/ }));
    await screen.findByRole("heading", { name: "Enter the code" });
    fireEvent.change(screen.getByRole("textbox"), { target: { value: MOCK_OTP_CODE } });
  }

  it("a next on another page: that page in the sheet's place; the tab forgets the number", async () => {
    const next = `/drop/live/?code=${JOIN_CODE()}`;
    const { session } = await open(`/${query({ sheet: "signin", reason: "general", next })}`);
    await dialog("Sign in or sign up");
    await signIn();
    await waitFor(() => expect(session.getSnapshot().status).toBe("signed-in"));
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith(next));
    expect(router.replace).toHaveBeenCalledTimes(1);
    expect(loginState.read()).toBeNull();
  });

  it("a next on this page that opens the join sheet: the sign-in sheet's entry becomes it, never a second page under it", async () => {
    const next = `/drop/?code=${JOIN_CODE()}&sheet=join`;
    window.history.replaceState(null, "", "/drops/");
    window.history.pushState(null, "", `/drop/?code=${JOIN_CODE()}`);
    const { session } = await open(`/drop/?code=${JOIN_CODE()}`);
    // As the Detail's Sign in opens it: its own entry over the drop.
    act(() => openSignIn("join", next));
    await dialog("Sign in to join");
    const before = window.history.length;
    await signIn();
    await waitFor(() => expect(session.getSnapshot().status).toBe("signed-in"));
    await waitFor(() => expect(here()).toBe(next));
    expect(router.replace).not.toHaveBeenCalled();
    expect(window.history.length).toBe(before);
    expect(onSheetEntry()).toBe(true);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("a returning player without next: the sheet closes on the page it opened over", async () => {
    const { session } = await open(`/winners/${query({ sheet: "signin", reason: "general" })}`);
    await dialog("Sign in or sign up");
    await signIn();
    await waitFor(() => expect(session.getSnapshot().status).toBe("signed-in"));
    await waitFor(() => expect(here()).toBe("/winners/"));
    expect(router.replace).not.toHaveBeenCalled();
  });

  it("a new player without next: the nickname step, then Home (its first visit is F80's)", async () => {
    const { session } = await open(`/winners/${query({ sheet: "signin", reason: "general" })}`);
    await dialog("Sign in or sign up");
    await signIn("+251911234567");
    expect(await dialog("Welcome! Pick a nickname")).toBeInTheDocument();
    expect(new URLSearchParams(window.location.search).get("step")).toBe("nickname");
    const nickname = screen.getByRole("textbox", { name: "Nickname" });
    fireEvent.change(nickname, { target: { value: "Abebe_7" } });
    await act(() => vi.advanceTimersByTimeAsync(450));
    await screen.findAllByText("This nickname is free");
    fireEvent.click(screen.getByRole("checkbox", { name: /I'm 18 or older/ }));
    fireEvent.click(screen.getByRole("button", { name: /Create account/ }));
    await waitFor(() => expect(session.getSnapshot().status).toBe("signed-in"));
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/"));
  });

  it("already signed in on arrival: on to next at once, no sheet drawn", async () => {
    const next = "/me/";
    const view = await open(`/${query({ sheet: "signin", reason: "general", next })}`, {
      insideTelebirr: true,
    });
    await waitFor(() => expect(view.session.getSnapshot().status).toBe("signed-in"));
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith(next));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("the start step's footer and telebirr (F79 §2–3)", () => {
  it("the chips without Pay with telebirr while top-ups are off (phase 1, rule 12); with it once on", async () => {
    const first = await open(`/${query({ sheet: "signin", reason: "general" })}`);
    const sheet = await dialog("Sign in or sign up");
    expect(within(sheet).getByText("Free to sign up")).toBeInTheDocument();
    expect(within(sheet).getByText("Every bid public")).toBeInTheDocument();
    expect(within(sheet).queryByText("Pay with telebirr")).toBeNull();
    first.view.unmount();
    mock.db.config.flags.topup = true;
    await open(`/${query({ sheet: "signin", reason: "general" })}`);
    expect(
      within(await dialog("Sign in or sign up")).getByText("Pay with telebirr"),
    ).toBeInTheDocument();
  });

  it("the phone login only where it is served (flags.otpLogin: its calls answer 404 elsewhere): no form, and no Use another phone number inside telebirr", async () => {
    mock.db.config.flags.otpLogin = false;
    const first = await open(`/${query({ sheet: "signin", reason: "general" })}`);
    const sheet = await dialog("Sign in or sign up");
    expect(screen.queryByRole("textbox", { name: "Phone number" })).toBeNull();
    expect(within(sheet).queryByRole("list", { name: "Sign-in steps" })).toBeNull();
    first.view.unmount();
    mock.db.config.flags.telebirrLogin = true;
    await open(`/${query({ sheet: "signin", reason: "general" })}`);
    const inside = await dialog("Sign in or sign up");
    expect(
      within(inside).getByRole("button", { name: /Continue with telebirr/ }),
    ).toBeInTheDocument();
    expect(within(inside).queryByRole("button", { name: "Use another phone number" })).toBeNull();
  });

  it("inside telebirr (flags.telebirrLogin): Continue with telebirr, and Use another phone number shows the phone form", async () => {
    mock.db.config.flags.telebirrLogin = true;
    await open(`/${query({ sheet: "signin", reason: "general" })}`);
    const sheet = await dialog("Sign in or sign up");
    expect(
      within(sheet).getByRole("button", { name: /Continue with telebirr/ }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "Phone number" })).toBeNull();
    fireEvent.click(within(sheet).getByRole("button", { name: "Use another phone number" }));
    expect(field()).toBeInTheDocument();
  });
});
