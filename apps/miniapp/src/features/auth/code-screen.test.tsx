// F33 AC 4: A3 on the app's wiring against the stateful mock (its right code is MOCK_OTP_CODE).
import { MOCK_OTP_CODE, OWN_PHONE } from "@drop/api/mocks";
import { setupMockServer } from "@drop/api/mocks/node";
import { QueryClient } from "@tanstack/react-query";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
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
import { messages as authCopy } from "@drop/i18n/messages/auth";
import { PAGE_MESSAGES } from "../../lib/page-messages";
import { openScreen } from "../../test/screen";
import { CodeScreen } from "./code-screen";
import { instantOf, loginState, signupTokenHolder } from "./login-state";

const navigation = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/login/code/",
  useRouter: () => ({ push: navigation.push, replace: navigation.replace }),
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

/**
 * Minutes pass without running each second of them (F66b item 8: under load the 1 s ticker's thousands of renders
 * timed out). The screen's waits are worked out from the clock on the shared ticker, so the clock jumps and one tick
 * shows where it stands. A jump moves pending timers along with it, so a timer the screen set would never fire here:
 * `longTimers()` watches for one instead (review Q1).
 */
async function pass(ms: number) {
  vi.setSystemTime(Date.now() + ms - 1000);
  await act(() => vi.advanceTimersByTimeAsync(1000));
}

/**
 * The timers over a minute the app sets from now on, other than TanStack's cache collection (its gcTime): a resend on
 * its own after a long Retry-After would be one (review Q1). `stop()` puts setTimeout back.
 */
function longTimers() {
  const seen: number[] = [];
  // `setTimeout` and `window.setTimeout` (the app uses both; jsdom's window isn't the global object here).
  const spies = [
    ...new Set<typeof globalThis>([globalThis, window as unknown as typeof globalThis]),
  ].map((host) => {
    const real = host.setTimeout.bind(host);
    return vi.spyOn(host, "setTimeout").mockImplementation(((
      run: () => void,
      ms?: number,
      ...rest: unknown[]
    ) => {
      // TanStack's cache collection (its `removable` module, the gcTime) only: a TanStack retry's sleep counts (F72, Q1).
      if (
        (ms ?? 0) > 60_000 &&
        !/query-core\/build\/[^/]+\/removable\./.test(new Error().stack ?? "")
      )
        seen.push(ms ?? 0);
      return real(run, ms, ...rest);
    }) as typeof setTimeout);
  });
  return { seen, stop: () => spies.forEach((spy) => spy.mockRestore()) };
}

const mock = setupMockServer();
beforeAll(() => mock.listen());
beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  navigation.push.mockReset();
  navigation.replace.mockReset();
  window.sessionStorage.clear();
  signupTokenHolder.set(null);
});
afterEach(() => {
  vi.useRealTimers();
  mock.reset();
});
afterAll(() => mock.close());

const NEW_NUMBER = "+251911234567";

/** A2 has asked for a code for `phone` (through the mock, so it holds the code), then A3 opens. */
async function open(phone = OWN_PHONE, options: Parameters<typeof openScreen>[1] = {}) {
  const view = await openScreen(() => null, { insideTelebirr: false, copy: PAGE_MESSAGES.auth });
  const { data } = await view.api.POST("/auth/otp/request", {
    body: { phone, channel: "sms", locale: "en" },
  });
  loginState.write({
    phone,
    expires: instantOf(data!.expiresAt, 0),
    resend: instantOf(data!.resendAvailableAt, 0),
  });
  view.view.unmount();
  return openScreen((deps) => <CodeScreen {...deps} />, {
    insideTelebirr: false,
    copy: PAGE_MESSAGES.auth,
    ...options,
  });
}

/** The code field (the only textbox; its name is the locale's "6-digit code"). */
const input = () => screen.getByRole("textbox");
const type = (code: string) => fireEvent.change(input(), { target: { value: code } });
const keysSent = (sent: { path: string; headers: string }[]) =>
  sent
    .filter((r) => r.path === "/auth/otp/verify")
    .map((r) => /^idempotency-key: (.+)$/im.exec(r.headers)?.[1]);

// F72 (F12h review Q1): the watcher misses only TanStack's cache collection, never a TanStack retry's long sleep (a
// resend added as a mutation `retry` with a long Retry-After would be one).
describe("longTimers itself", () => {
  it("sees a TanStack retry's sleep over a minute; skips only the cache collection", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { gcTime: 300_000 } } });
    const timers = longTimers();
    try {
      let calls = 0;
      void client
        .getMutationCache()
        .build(client, {
          mutationFn: async () => {
            calls += 1;
            if (calls === 1) throw new Error("busy");
            return "ok";
          },
          retry: 1,
          retryDelay: 120_000,
        })
        .execute(undefined)
        .catch(() => undefined);
      await act(() => vi.advanceTimersByTimeAsync(0));
      expect(timers.seen).toContain(120_000);
      await client.prefetchQuery({ queryKey: ["unwatched"], queryFn: () => 1 }); // no observer: collected after gcTime
      expect(timers.seen).not.toContain(300_000);
    } finally {
      timers.stop();
      client.clear();
    }
  });
});

describe("A3 (F33 AC 4)", () => {
  it("shows the user's own number and Change; the right code signs in, and the tab forgets the number", async () => {
    const { session, sent } = await open();
    expect(screen.getByText("+251 912 345 142")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Change" })).toHaveAttribute("href", "/login");
    type(MOCK_OTP_CODE);
    await waitFor(() => expect(session.getSnapshot().status).toBe("signed-in"));
    expect(loginState.read()).toBeNull();
    // Clearing the tab on the way on never sends the user back to A2 (the gate takes them to next).
    await act(() => vi.advanceTimersByTimeAsync(50));
    expect(navigation.replace).not.toHaveBeenCalledWith("/login");
    expect(keysSent(sent)).toHaveLength(1);
    expect(keysSent(sent)[0]).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });

  // F70 (review Q2): the session adopts a sign-in under the cross-tab lock, which another tab's refresh may hold. The
  // screen stays busy until it lands, and a sign-in that fails clears nothing (the screen's error line, the code kept).
  it("busy until the sign-in lands; one that fails clears nothing", async () => {
    const { session } = await open();
    let fail!: (error: Error) => void;
    const held = new Promise<void>((_resolve, reject) => (fail = reject));
    const signIn = vi.spyOn(session, "signIn").mockReturnValue(held);
    type(MOCK_OTP_CODE);
    await waitFor(() => expect(signIn).toHaveBeenCalledTimes(1));
    await act(() => vi.advanceTimersByTimeAsync(50));
    expect(input()).toHaveAttribute("readonly"); // still busy: the answer came, the sign-in hasn't landed
    expect(loginState.read()).not.toBeNull();
    await act(async () => {
      fail(new Error("the lock was refused"));
      await vi.advanceTimersByTimeAsync(50);
    });
    expect(input()).not.toHaveAttribute("readonly");
    expect(loginState.read()).not.toBeNull(); // nothing cleared: the code can go again
    expect(navigation.replace).not.toHaveBeenCalled();
  });

  it("signed in: an older sign-up's token is dropped (it is nobody's now; F33 SEC1, F12a SEC2)", async () => {
    signupTokenHolder.set("mock-signup-older");
    const { session } = await open();
    type(MOCK_OTP_CODE);
    await waitFor(() => expect(session.getSnapshot().status).toBe("signed-in"));
    expect(signupTokenHolder.get()).toBeNull();
  });

  it("a new number gets a sign-up token, kept in memory only, and goes to A4", async () => {
    await open(NEW_NUMBER);
    type(MOCK_OTP_CODE);
    await waitFor(() => expect(navigation.replace).toHaveBeenCalledWith("/signup"));
    await act(() => vi.advanceTimersByTimeAsync(50));
    // Clearing the tab on the way to A4 never sends the user back to A2 as well.
    expect(navigation.replace.mock.calls).toEqual([["/signup"]]);
    expect(signupTokenHolder.get()).toMatch(/^mock-signup-/);
    expect(JSON.stringify(window.sessionStorage)).not.toMatch(/mock-signup/);
  });

  it.each([
    [
      "en",
      "That code isn't right. You have 2 tries left.",
      "That code isn't right. You have 1 try left.",
    ],
    ["am", "ኮዱ ትክክል አይደለም። 2 ሙከራ ቀርቶዎታል።", "ኮዱ ትክክል አይደለም። 1 ሙከራ ቀርቶዎታል።"],
  ] as const)(
    "wrong codes in %s: the boxes empty, focus stays, triesLeft reads right",
    async (locale, two, one) => {
      const { sent } = await open(OWN_PHONE, { locale });
      input().focus();
      type("000000");
      expect(await screen.findByText(two)).toBeInTheDocument();
      expect(input()).toHaveValue("");
      expect(document.activeElement).toBe(input());
      type("000001");
      expect(await screen.findByText(one)).toBeInTheDocument();
      // One key per code (AC 4): a second code is a new action with its own v4 key.
      const [first, second] = keysSent(sent);
      expect(first).toMatch(/^[0-9a-f-]{36}$/);
      expect(second).toMatch(/^[0-9a-f-]{36}$/);
      expect(second).not.toBe(first);
    },
  );

  it("a lost answer: the same code goes again with the same key; a new code takes a new key", async () => {
    let drop = 1;
    const { sent, session } = await open(OWN_PHONE, {
      delay: (path) =>
        path === "/auth/otp/verify" && drop-- > 0
          ? Promise.reject(new TypeError("Failed to fetch"))
          : undefined,
    });
    type(MOCK_OTP_CODE);
    expect(await screen.findByText("You're offline")).toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(600)); // past the button's tap latch
    fireEvent.click(screen.getByRole("button", { name: /Verify/ }));
    await waitFor(() => expect(session.getSnapshot().status).toBe("signed-in"));
    const [first, again] = keysSent(sent);
    expect(again).toBe(first);
  });

  // Contract 0.13.25: verify's busy 503 (INTERNAL + Retry-After) changed nothing, so the same key goes again after the
  // wait; it is matched on the status and code, never the `detail`.
  it("a busy 503 (INTERNAL + Retry-After, whatever its detail): the same key goes again after the wait, and signs in", async () => {
    let busy = 1;
    const { sent, session } = await open(OWN_PHONE, {
      answer: (path) =>
        path === "/auth/otp/verify" && busy-- > 0
          ? Response.json(
              {
                type: "about:blank",
                title: "Internal",
                status: 503,
                code: "INTERNAL",
                detail: "Anything at all.",
              },
              {
                status: 503,
                headers: { "Content-Type": "application/problem+json", "Retry-After": "2" },
              },
            )
          : undefined,
    });
    type(MOCK_OTP_CODE);
    await act(() => vi.advanceTimersByTimeAsync(1_000));
    expect(keysSent(sent)).toHaveLength(1); // not before its Retry-After
    await act(() => vi.advanceTimersByTimeAsync(1_500));
    await waitFor(() => expect(session.getSnapshot().status).toBe("signed-in"));
    const [first, again] = keysSent(sent);
    expect(again).toBe(first);
  });

  it("a 503 that isn't the busy answer (a gateway's, its text saying busy): no resend on its own", async () => {
    const { sent } = await open(OWN_PHONE, {
      answer: (path) =>
        path === "/auth/otp/verify"
          ? new Response("Service busy: retry later", {
              status: 503,
              headers: { "Content-Type": "text/plain", "Retry-After": "2" },
            })
          : undefined,
    });
    type(MOCK_OTP_CODE);
    expect(await screen.findByText("Something went wrong")).toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(5_000));
    expect(keysSent(sent)).toHaveLength(1);
  });

  // 0.13.25: a repeat while the first runs is 503, and its retry would mint a fresh session and revoke the one held.
  it("the last digit and a tap on Verify at once: one send, and the session held stays good", async () => {
    const { sent, session } = await open();
    type(MOCK_OTP_CODE);
    fireEvent.click(screen.getByRole("button", { name: /Verify/ }));
    await waitFor(() => expect(session.getSnapshot().status).toBe("signed-in"));
    await act(() => vi.advanceTimersByTimeAsync(3_000)); // past a busy answer's Retry-After
    expect(keysSent(sent)).toHaveLength(1);
    expect(mock.db.auth.revokedSessions).toEqual([]);
  });

  it("locked: counts down to lockedUntil on the server's clock (the phone's an hour off), then back to A2", async () => {
    const serverNow = Date.now() + 60 * 60_000;
    await open(OWN_PHONE, {
      answer: (path) =>
        path === "/auth/otp/verify"
          ? Response.json(
              {
                type: "about:blank",
                title: "OTP_LOCKED",
                status: 429,
                code: "OTP_LOCKED",
                lockedUntil: new Date(serverNow + 2 * 60_000).toISOString(),
              },
              {
                status: 429,
                headers: {
                  "Content-Type": "application/problem+json",
                  "Retry-After": "300", // disagrees on purpose: lockedUntil on the server's clock decides,
                  "X-Server-Time": String(serverNow), // epoch ms (the contract)
                },
              },
            )
          : undefined,
    });
    type("000000");
    expect(
      await screen.findByText(/^Too many wrong codes\. Try again in 2 minutes\.$/),
    ).toBeInTheDocument();
    expect(input()).toBeDisabled();
    // Ticking down: its last minute, then the countdown under a minute (F48b, review S1).
    await act(() => vi.advanceTimersByTimeAsync(60_000));
    expect(
      screen.getByText(/^Too many wrong codes\. Try again in 1 minute\.$/),
    ).toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(1_000));
    expect(screen.getByText(/^Too many wrong codes\. Try again in 0:59\.$/)).toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(59_000));
    await waitFor(() => expect(navigation.replace).toHaveBeenCalledWith("/login"));
  });

  it("the lock in Amharic reads in minutes (ደቂቃ), from the messages' own plural (F48b)", async () => {
    await open(OWN_PHONE, { locale: "am" });
    // Each wrong code answered by A3 before the next (it clears the field on the 400; review Q4: the screen's answer,
    // not the mock's log).
    // The third locks the number and keeps its code on screen: its answer is the lock line below.
    for (const code of ["000000", "000001"]) {
      type(code);
      await waitFor(() => expect(input()).toHaveValue(""));
    }
    type("000002");
    const inMinutes = authCopy.am.otpLocked.replace(
      /\{minutes, plural, one \{[^}]*\} other \{([^}]*)\}\}/,
      (_, other: string) => other.replace("#", "10"),
    );
    expect(inMinutes).not.toContain("{");
    expect(await screen.findByText(inMinutes)).toBeInTheDocument();
  });

  it("the mock's own lock after the last wrong try", async () => {
    await open();
    type("000000");
    await screen.findByText(/2 tries left/);
    type("000001");
    await screen.findByText(/1 try left/);
    type("000002");
    expect(
      await screen.findByText(/^Too many wrong codes\. Try again in 10 minutes\.$/),
    ).toBeInTheDocument();
  });

  it("resend only after resendAvailableAt; then Send SMS again asks for a new code; no Call me while voice is off", async () => {
    await open();
    expect(screen.getByText(/^You can ask for a new code in 1 minute$/)).toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(1_000));
    // Under a minute: the countdown (F48b).
    expect(screen.getByText(/^You can ask for a new code in 0:59$/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Send SMS again/ })).toBeNull();
    await act(() => vi.advanceTimersByTimeAsync(59_000));
    const again = await screen.findByRole("button", { name: /Send SMS again/ });
    expect(screen.queryByRole("button", { name: /Call me/ })).toBeNull();
    expect(
      screen.getByText("Codes work for 5 minutes. After 3 wrong tries, wait 10 minutes."),
    ).toBeInTheDocument();
    fireEvent.click(again);
    await waitFor(() =>
      expect(
        mock.log.filter((e) => e.op === "POST /auth/otp/request").map((e) => e.status),
      ).toEqual([202, 202]),
    );
  });

  it("Send SMS again answered 503 with a long Retry-After (the SMS budget spent, B16b): the wait, the code and Resend off, nothing sent again meanwhile (F48)", async () => {
    await open();
    await act(() => vi.advanceTimersByTimeAsync(60_000));
    mock.use("otpRequest:INTERNAL", { status: 503, retryAfterS: 2400 });
    const timers = longTimers();
    onTestFinished(() => timers.stop());
    fireEvent.click(await screen.findByRole("button", { name: /Send SMS again/ }));
    expect(
      await screen.findByText(/^Too many codes for now\. Try again in 40 minutes\.$/),
    ).toBeInTheDocument();
    expect(input()).toBeDisabled();
    expect(screen.getByRole("button", { name: /Verify/ })).toHaveAttribute("aria-disabled", "true");
    expect(screen.queryByRole("button", { name: /Send SMS again/ })).toBeNull();
    // The contract: after this 503 the last code is void either way, so nothing is left to type during the wait.
    await pass(600_000);
    expect(mock.log.filter((e) => e.op === "POST /auth/otp/request").map((e) => e.status)).toEqual([
      202, 503,
    ]);
    // At its end: Send SMS again is back for the user to tap, and nothing went by itself (review S1, Q2), nor was set to
    // (F66b review Q1).
    await pass(1_800_000);
    expect(timers.seen).toEqual([]);
    expect(await screen.findByRole("button", { name: /Send SMS again/ })).toBeInTheDocument();
    expect(screen.queryByText(/Too many codes for now/)).toBeNull();
    expect(mock.log.filter((e) => e.op === "POST /auth/otp/request").map((e) => e.status)).toEqual([
      202, 503,
    ]);
  });

  it("an expired code: its line, and a new code on offer at once", async () => {
    await open();
    mock.db.auth.otp!.expiresAtMs = Date.now() - 1;
    type(MOCK_OTP_CODE);
    expect(await screen.findByText("The code expired.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Send SMS again/ })).toBeInTheDocument();
    // The dead code isn't offered again: empty boxes, Verify locked until a new code (the board's codeResend).
    expect(input()).toHaveValue("");
    expect(screen.getByRole("button", { name: /Verify/ })).toHaveAttribute("aria-disabled", "true");
  });

  it("the code's lifetime running out on screen (its expiresAt): the expired state without an answer", async () => {
    await open();
    type("123");
    await pass(300_000);
    expect(await screen.findByText("The code expired.")).toBeInTheDocument();
    expect(input()).toHaveValue("");
    expect(input()).toBeDisabled();
    expect(screen.getByRole("button", { name: /Send SMS again/ })).toBeInTheDocument();
  });

  it.each([
    ["verify", "/auth/otp/verify"],
    ["the resend", "/auth/otp/request"],
  ])(
    "429 RATE_LIMITED on %s: its Retry-After counts down, the code locked meanwhile",
    async (_, limitedPath) => {
      let armed = false;
      await open(OWN_PHONE, {
        answer: (path) =>
          armed && path === limitedPath
            ? Response.json(
                { type: "about:blank", title: "RATE_LIMITED", status: 429, code: "RATE_LIMITED" },
                {
                  status: 429,
                  headers: { "Content-Type": "application/problem+json", "Retry-After": "30" },
                },
              )
            : undefined,
      });
      armed = true;
      if (limitedPath === "/auth/otp/verify") type("000000");
      else {
        await act(() => vi.advanceTimersByTimeAsync(60_000));
        fireEvent.click(await screen.findByRole("button", { name: /Send SMS again/ }));
      }
      expect(
        await screen.findByText(/^Too many codes for now\. Try again in (0:30|0:29)\.$/),
      ).toBeInTheDocument();
      expect(input()).toBeDisabled();
      await act(() => vi.advanceTimersByTimeAsync(30_000));
      await waitFor(() => expect(input()).not.toBeDisabled());
    },
  );

  it("voice codes on (/config): Call me offered beside Send SMS again", async () => {
    mock.db.config.otp.voice = true;
    await open();
    await act(() => vi.advanceTimersByTimeAsync(60_000));
    expect(
      await screen.findByRole("button", { name: /Call me with the code/ }),
    ).toBeInTheDocument();
  });

  it("Call me with the code asks for a voice code for the same number (06-acceptance §1; F36)", async () => {
    mock.db.config.otp.voice = true;
    const { sent } = await open();
    await act(() => vi.advanceTimersByTimeAsync(60_000));
    fireEvent.click(await screen.findByRole("button", { name: /Call me with the code/ }));
    await waitFor(() =>
      expect(
        sent.filter((r) => r.path === "/auth/otp/request").map((r) => JSON.parse(r.body)),
      ).toContainEqual(expect.objectContaining({ phone: OWN_PHONE, channel: "voice" })),
    );
  });

  it("no number in the tab (a reload elsewhere): back to A2", async () => {
    await openScreen((deps) => <CodeScreen {...deps} />, {
      insideTelebirr: false,
      copy: PAGE_MESSAGES.auth,
    });
    await waitFor(() => expect(navigation.replace).toHaveBeenCalledWith("/login"));
  });
});
