// F33 AC 2: A2 on the app's wiring against the shared mock — what is sent, where the number goes, and each 429's wait.
import { OWN_PHONE } from "@drop/api/mocks";
import { setupMockServer } from "@drop/api/mocks/node";
import { QueryClient } from "@tanstack/react-query";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../lib/page-messages";
import { openScreen } from "../../test/screen";
import { LoginScreen } from "./login-screen";
import { instantOf, loginState, signupTokenHolder } from "./login-state";

const navigation = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/login/",
  useRouter: () => ({ push: navigation.push, replace: navigation.replace }),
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
/** The number's line (its example's no-break spaces read as spaces by Testing Library's normaliser). */
const BAD = "Enter 9 digits starting with 9 or 7, for example 911 234 142.";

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

  it("a number with an account and one without: the same request, the same answer, the same screen, both on to A3 — nothing tells them apart before the code (06-acceptance §1; F36)", async () => {
    const seen: { status: number | "NETWORK"; stored: string[]; text: string }[] = [];
    for (const typed of [OWN_PHONE.slice(-9), "911234567"]) {
      const view = await open();
      fireEvent.change(field(), { target: { value: typed } });
      fireEvent.click(send());
      await waitFor(() => expect(navigation.push).toHaveBeenCalledWith("/login/code"));
      const { phone: _phone, ...times } = loginState.read() ?? {};
      seen.push({
        status: requests().at(-1)!.status,
        stored: Object.keys(times).sort(),
        // A2's words once sent, with the number itself taken out.
        text: (document.body.textContent ?? "").replace(/[\d\s]+/g, " "),
      });
      view.view.unmount();
      navigation.push.mockReset();
      window.sessionStorage.clear();
    }
    expect(seen[0]).toEqual(seen[1]);
    expect(seen[0]!.status).toBe(202);
  });

  it("a short number shows the red line once the field is left (the board's 91234), and not while typing", async () => {
    await open();
    fireEvent.change(field(), { target: { value: "91234" } });
    expect(screen.queryByText(BAD)).toBeNull();
    fireEvent.focusOut(field());
    expect(screen.getByText(BAD)).toBeInTheDocument();
    expect(send()).toHaveAttribute("aria-disabled", "true");
    // The board's example number never breaks across lines (no-break spaces in it).
    expect(screen.getByText(BAD).textContent).toContain("911\u00a0234\u00a0142");
    fireEvent.change(field(), { target: { value: "912345" } });
    expect(screen.queryByText(BAD)).toBeNull(); // typing again: no error mid-number
  });

  it("422 VALIDATION without PHONE_INVALID (a body that isn't exact) is the generic error, not the number's line", async () => {
    await open({
      answer: (path) =>
        path === "/auth/otp/request"
          ? Response.json(
              { type: "about:blank", title: "VALIDATION", status: 422, code: "VALIDATION" },
              { status: 422, headers: { "Content-Type": "application/problem+json" } },
            )
          : undefined,
    });
    fireEvent.change(field(), { target: { value: "911234142" } });
    fireEvent.click(send());
    expect(await screen.findByText("Something went wrong")).toBeInTheDocument();
    expect(screen.queryByText(BAD)).toBeNull();
  });

  it("back from A3 (Change): the number is kept; a new code drops an older sign-up's token", async () => {
    loginState.write({
      phone: "+251911234142",
      expires: instantOf(new Date().toISOString(), 0),
      resend: instantOf(new Date().toISOString(), 0),
    });
    signupTokenHolder.set("mock-signup-old");
    await open();
    expect(field()).toHaveValue("911 234 142");
    fireEvent.click(send());
    await waitFor(() => expect(navigation.push).toHaveBeenCalledWith("/login/code"));
    expect(signupTokenHolder.get()).toBeNull();
  });

  it("a number that can't be one: the red line, Send code locked; 422 PHONE_INVALID says the same", async () => {
    const { sent } = await open({
      answer: (path) =>
        path === "/auth/otp/request"
          ? Response.json(
              {
                type: "about:blank",
                title: "VALIDATION",
                status: 422,
                code: "VALIDATION",
                reason: "PHONE_INVALID",
              },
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
      await screen.findByText(/^Too many codes for now\. Try again in (0:30|0:29)\.$/),
    ).toBeInTheDocument();
    expect(send()).toHaveAttribute("aria-disabled", "true");
    await act(() => vi.advanceTimersByTimeAsync(30_000));
    await waitFor(() => expect(send()).not.toHaveAttribute("aria-disabled"));
  });

  // F48 (drop-backend B16b): real SMS. A spent hourly SMS budget answers the code request's documented 503 with the
  // rest of its window as Retry-After (up to an hour; nothing sent); a refused send or one with no answer, with 1 s (a
  // timeout's SMS may still arrive). The code request has no key and is never sent again by itself: the wait shows, Send
  // code off until it ends.
  it("503 with a long Retry-After (the SMS budget spent, B16b): the wait, Send code off, nothing sent again meanwhile", async () => {
    mock.use("otpRequest:INTERNAL", { status: 503, retryAfterS: 2400 });
    await open();
    const timers = longTimers();
    try {
      fireEvent.change(field(), { target: { value: "911234142" } });
      fireEvent.click(send());
      expect(
        await screen.findByText(/^Too many codes for now\. Try again in 40 minutes\.$/),
      ).toBeInTheDocument();
      expect(send()).toHaveAttribute("aria-disabled", "true");
      fireEvent.click(send());
      await pass(600_000);
      expect(requests().map((entry) => entry.status)).toEqual([503]);
      expect(
        screen.getByText(/^Too many codes for now\. Try again in 30 minutes\.$/), // ticking down (F48b)
      ).toBeInTheDocument();
      await pass(1_800_000);
      await waitFor(() => expect(send()).not.toHaveAttribute("aria-disabled"));
      expect(requests()).toHaveLength(1);
      expect(timers.seen).toEqual([]); // nothing set to go by itself (review Q1)
    } finally {
      timers.stop();
    }
  });

  it("503 with an hour's Retry-After: 60 minutes, never a clock (in Amharic 1:00:00 reads as a time of day; F48b), never a resend on its own", async () => {
    mock.use("otpRequest:INTERNAL", { status: 503, retryAfterS: 3600 });
    await open();
    const timers = longTimers();
    try {
      fireEvent.change(field(), { target: { value: "911234142" } });
      fireEvent.click(send());
      expect(
        await screen.findByText(/^Too many codes for now\. Try again in 60 minutes\.$/),
      ).toBeInTheDocument();
      await pass(3_600_000);
      await waitFor(() => expect(send()).not.toHaveAttribute("aria-disabled"));
      expect(requests()).toHaveLength(1);
      expect(timers.seen).toEqual([]); // never a resend on its own (review Q1)
    } finally {
      timers.stop();
    }
  });

  it("a 90 s wait: 2 minutes, then 1 minute at 60 s left, then the countdown under a minute (F48b, on whole seconds)", async () => {
    mock.use("otpRequest:INTERNAL", { status: 503, retryAfterS: 90 });
    await open();
    fireEvent.change(field(), { target: { value: "911234142" } });
    fireEvent.click(send());
    const wait = /^Too many codes for now\. Try again in (.+)\.$/;
    const reads = async () => (await screen.findByText(wait)).textContent!.replace(wait, "$1");
    // A second at a time from the answer, whatever the shared ticker's phase (review Q5): the lines in order.
    const seen = [await reads()];
    // Until the fourth line, so a ticker a fraction of a second behind the answer still gets there (F12g, quality QA3).
    for (let second = 0; seen.length < 4 && second < 40; second++) {
      await act(() => vi.advanceTimersByTimeAsync(1_000));
      const now = await reads();
      if (now !== seen.at(-1)) seen.push(now);
    }
    expect(seen.slice(0, 4)).toEqual(["2 minutes", "1 minute", "0:59", "0:58"]);
  });

  it("503 with a 1 s Retry-After (a send refused, or timed out and perhaps gone): the wait, and no resend by itself", async () => {
    mock.use("otpRequest:INTERNAL", { status: 503, retryAfterS: 1 });
    await open();
    fireEvent.change(field(), { target: { value: "911234142" } });
    fireEvent.click(send());
    expect(
      await screen.findByText(/^Too many codes for now\. Try again in 0:0[01]\.$/),
    ).toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(10_000));
    await waitFor(() => expect(send()).not.toHaveAttribute("aria-disabled"));
    expect(requests()).toHaveLength(1);
    expect(navigation.push).not.toHaveBeenCalled();
  });

  it("503 without Retry-After (not the contract's answer): the generic error, never a wait made up", async () => {
    await open({
      answer: (path) =>
        path === "/auth/otp/request"
          ? Response.json(
              { type: "about:blank", title: "Service Unavailable", status: 503, code: "INTERNAL" },
              { status: 503, headers: { "Content-Type": "application/problem+json" } },
            )
          : undefined,
    });
    fireEvent.change(field(), { target: { value: "911234142" } });
    fireEvent.click(send());
    expect(await screen.findByText(/^Something went wrong/)).toBeInTheDocument();
    expect(screen.queryByText(/Too many codes/)).toBeNull();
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
                  "Retry-After": "300", // disagrees on purpose: lockedUntil on the server's clock decides,
                  "X-Server-Time": String(serverNow), // epoch ms (the contract)
                },
              },
            )
          : undefined,
    });
    fireEvent.change(field(), { target: { value: "911234142" } });
    fireEvent.click(send());
    expect(
      await screen.findByText(/^Too many wrong codes\. Try again in 10 minutes\.$/),
    ).toBeInTheDocument();
  });
});
