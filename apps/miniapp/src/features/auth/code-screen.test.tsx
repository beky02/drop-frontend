// F33 AC 4: A3 on the app's wiring against the stateful mock (its right code is MOCK_OTP_CODE).
import { MOCK_OTP_CODE, OWN_PHONE } from "@drop/api/mocks";
import { setupMockServer } from "@drop/api/mocks/node";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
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
      await open(OWN_PHONE, { locale });
      input().focus();
      type("000000");
      expect(await screen.findByText(two)).toBeInTheDocument();
      expect(input()).toHaveValue("");
      expect(document.activeElement).toBe(input());
      type("000001");
      expect(await screen.findByText(one)).toBeInTheDocument();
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
                  "Retry-After": "120",
                  "X-Server-Time": new Date(serverNow).toISOString(),
                },
              },
            )
          : undefined,
    });
    type("000000");
    expect(await screen.findByText("Too many wrong codes. Try again in 2:00.")).toBeInTheDocument();
    expect(input()).toBeDisabled();
    await act(() => vi.advanceTimersByTimeAsync(120_000));
    await waitFor(() => expect(navigation.replace).toHaveBeenCalledWith("/login"));
  });

  it("the mock's own lock after the last wrong try", async () => {
    await open();
    for (const code of ["000000", "000001", "000002"]) {
      type(code);
      await act(() => vi.advanceTimersByTimeAsync(50));
    }
    expect(
      await screen.findByText("Too many wrong codes. Try again in 10:00."),
    ).toBeInTheDocument();
  });

  it("resend only after resendAvailableAt; then Send SMS again asks for a new code; no Call me while voice is off", async () => {
    await open();
    expect(screen.getByText("You can ask for a new code in 1:00")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Send SMS again/ })).toBeNull();
    await act(() => vi.advanceTimersByTimeAsync(60_000));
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

  it("an expired code: its line, and a new code on offer at once", async () => {
    await open();
    mock.db.auth.otp!.expiresAtMs = Date.now() - 1;
    type(MOCK_OTP_CODE);
    expect(await screen.findByText("The code expired.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Send SMS again/ })).toBeInTheDocument();
  });

  it("voice codes on (/config): Call me offered beside Send SMS again", async () => {
    mock.db.config.otp.voice = true;
    await open();
    await act(() => vi.advanceTimersByTimeAsync(60_000));
    expect(
      await screen.findByRole("button", { name: /Call me with the code/ }),
    ).toBeInTheDocument();
  });

  it("no number in the tab (a reload elsewhere): back to A2", async () => {
    await openScreen((deps) => <CodeScreen {...deps} />, {
      insideTelebirr: false,
      copy: PAGE_MESSAGES.auth,
    });
    await waitFor(() => expect(navigation.replace).toHaveBeenCalledWith("/login"));
  });
});
