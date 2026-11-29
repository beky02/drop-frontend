// F33 AC 2: A2 on the app's wiring against the shared mock — what is sent, where the number goes, and each 429's wait.
import { setupMockServer } from "@drop/api/mocks/node";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../lib/page-messages";
import { openScreen } from "../../test/screen";
import { LoginScreen } from "./login-screen";
import { loginState } from "./login-state";

const navigation = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/login/",
  useRouter: () => ({ push: navigation.push, replace: navigation.replace }),
}));

const mock = setupMockServer();
beforeAll(() => mock.listen());
beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  navigation.push.mockReset();
  navigation.replace.mockReset();
  window.sessionStorage.clear();
});
afterEach(() => {
  vi.useRealTimers();
  mock.reset();
});
afterAll(() => mock.close());

const open = (options: Parameters<typeof openScreen>[1] = {}) =>
  openScreen((deps) => <LoginScreen {...deps} />, {
    insideTelebirr: false,
    copy: PAGE_MESSAGES.auth,
    ...options,
  });
const field = () => screen.getByRole("textbox", { name: "Phone number" });
const send = () => screen.getByRole("button", { name: /Send code/ });
const requests = () => mock.log.filter((entry) => entry.op === "POST /auth/otp/request");

describe("A2 (F33 AC 2)", () => {
  it("sends the number in the body only — never the URL — keeps the code's times in the tab, and goes to A3", async () => {
    const { sent } = await open();
    fireEvent.change(field(), { target: { value: "0911 234 142" } });
    expect(field()).toHaveValue("911 234 142");
    fireEvent.click(send());
    await waitFor(() => expect(navigation.push).toHaveBeenCalledWith("/login/code"));
    expect(requests().map((entry) => entry.status)).toEqual([202]);
    expect(
      sent.filter((r) => r.path === "/auth/otp/request").map((r) => JSON.parse(r.body)),
    ).toEqual([{ phone: "+251911234142", channel: "sms", locale: "en" }]);
    expect(loginState.read()?.phone).toBe("+251911234142");
    expect(window.location.href).not.toMatch(/911|234|142/);
    expect(navigation.push.mock.calls.flat().join(" ")).not.toMatch(/911|234|142/);
  });

  it("a number that can't be one: the red line, Send code locked; 422 VALIDATION says the same", async () => {
    const { sent } = await open({
      answer: (path) =>
        path === "/auth/otp/request"
          ? Response.json(
              { type: "about:blank", title: "VALIDATION", status: 422, code: "VALIDATION" },
              { status: 422, headers: { "Content-Type": "application/problem+json" } },
            )
          : undefined,
    });
    fireEvent.change(field(), { target: { value: "812345678" } });
    expect(
      screen.getByText("Enter 9 digits starting with 9 or 7, for example 911 234 142."),
    ).toBeInTheDocument();
    expect(send()).toHaveAttribute("aria-disabled", "true");
    fireEvent.change(field(), { target: { value: "911234142" } });
    fireEvent.click(send());
    await waitFor(() => expect(sent.some((r) => r.path === "/auth/otp/request")).toBe(true));
    expect(
      await screen.findByText("Enter 9 digits starting with 9 or 7, for example 911 234 142."),
    ).toBeInTheDocument();
  });

  it("429 RATE_LIMITED: its Retry-After counts down, Send code locked until then", async () => {
    await open({
      answer: (path) =>
        path === "/auth/otp/request"
          ? Response.json(
              { type: "about:blank", title: "RATE_LIMITED", status: 429, code: "RATE_LIMITED" },
              {
                status: 429,
                headers: { "Content-Type": "application/problem+json", "Retry-After": "30" },
              },
            )
          : undefined,
    });
    fireEvent.change(field(), { target: { value: "911234142" } });
    fireEvent.click(send());
    expect(
      await screen.findByText("Too many codes for now. Try again in 0:30."),
    ).toBeInTheDocument();
    expect(send()).toHaveAttribute("aria-disabled", "true");
    await act(() => vi.advanceTimersByTimeAsync(30_000));
    await waitFor(() => expect(send()).not.toHaveAttribute("aria-disabled"));
  });

  it("429 OTP_LOCKED: the time to lockedUntil on the server's clock, though the phone's is an hour off", async () => {
    const serverNow = Date.now() + 60 * 60_000; // the device runs an hour behind
    await open({
      answer: (path) =>
        path === "/auth/otp/request"
          ? Response.json(
              {
                type: "about:blank",
                title: "OTP_LOCKED",
                status: 429,
                code: "OTP_LOCKED",
                lockedUntil: new Date(serverNow + 10 * 60_000).toISOString(),
              },
              {
                status: 429,
                headers: {
                  "Content-Type": "application/problem+json",
                  "Retry-After": "600",
                  "X-Server-Time": new Date(serverNow).toISOString(),
                },
              },
            )
          : undefined,
    });
    fireEvent.change(field(), { target: { value: "911234142" } });
    fireEvent.click(send());
    expect(
      await screen.findByText("Too many wrong codes. Try again in 10:00."),
    ).toBeInTheDocument();
  });
});
