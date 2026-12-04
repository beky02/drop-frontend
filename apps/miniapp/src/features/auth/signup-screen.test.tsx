// F33 AC 5: A4 on the app's wiring against the stateful mock: a new number's sign-up token from a real verify.
import { MOCK_OTP_CODE } from "@drop/api/mocks";
import { messages as authCopy } from "@drop/i18n/messages/auth";
import { setupMockServer } from "@drop/api/mocks/node";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../lib/page-messages";
import { openScreen } from "../../test/screen";
import { loginNotice, signupTokenHolder } from "./login-state";
import { SignupScreen } from "./signup-screen";

const navigation = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/signup/",
  useRouter: () => ({ push: navigation.push, replace: navigation.replace }),
}));

const mock = setupMockServer();
beforeAll(() => mock.listen());
beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  navigation.replace.mockReset();
  signupTokenHolder.set(null);
  loginNotice.take();
});
afterEach(() => {
  vi.useRealTimers();
  mock.reset();
});
afterAll(() => mock.close());

const NEW_NUMBER = "+251911234567";
/** A problem+json answer the mock's own state wouldn't give here. */
const problemAnswer = (status: number, code: string, extras: Record<string, unknown> = {}) =>
  Response.json(
    { type: "about:blank", title: code, status, code, ...extras },
    { status, headers: { "Content-Type": "application/problem+json" } },
  );

/** A3 verified a new number: its sign-up token is in memory; then A4 opens. */
async function open(options: Parameters<typeof openScreen>[1] = {}) {
  const first = await openScreen(() => null, { insideTelebirr: false, copy: PAGE_MESSAGES.auth });
  await first.api.POST("/auth/otp/request", {
    body: { phone: NEW_NUMBER, channel: "sms", locale: "en" },
  });
  const { data } = await first.api.POST("/auth/otp/verify", {
    params: { header: { "Idempotency-Key": crypto.randomUUID() } },
    body: { phone: NEW_NUMBER, code: MOCK_OTP_CODE },
  });
  first.view.unmount();
  signupTokenHolder.set(data && "signupToken" in data ? data.signupToken : null);
  return openScreen((deps) => <SignupScreen {...deps} />, {
    insideTelebirr: false,
    copy: PAGE_MESSAGES.auth,
    ...options,
  });
}

const nickname = () => screen.getByRole("textbox", { name: "Nickname" });
const create = () => screen.getByRole("button", { name: /Create account/ });
const tick = () => fireEvent.click(screen.getByRole("checkbox", { name: /I'm 18 or older/ }));
/** Each `POST /auth/signup` sent: its Idempotency-Key and body. */
const signups = (sent: { path: string; headers: string; body: string }[]) =>
  sent
    .filter((r) => r.path === "/auth/signup")
    .map((r) => ({ key: /^idempotency-key: (.+)$/im.exec(r.headers)?.[1], body: r.body }));
const typeName = async (name: string) => {
  fireEvent.change(nickname(), { target: { value: name } });
  await act(() => vi.advanceTimersByTimeAsync(450)); // the check's 400 ms
};

describe("A4 (F33 AC 5)", () => {
  it("the check and Suggest send the Signup-Token header, and no session", async () => {
    const { sent } = await open();
    await typeName("Abebe_7");
    expect(await screen.findAllByText("This nickname is free")).not.toHaveLength(0);
    fireEvent.click(screen.getByRole("button", { name: "Suggest" }));
    await waitFor(() => expect(nickname()).toHaveValue("Selam_43"));
    for (const path of ["/handles/check", "/handles/suggest"]) {
      const request = sent.find((r) => r.path === path)!;
      expect(request.headers).toMatch(/^signup-token: mock-signup-\d+$/im);
      expect(request.authorization).toBeNull();
    }
    // The next Suggest takes the next of the three, without asking again.
    fireEvent.click(screen.getByRole("button", { name: "Suggest" }));
    expect(nickname()).toHaveValue("Falcon_42");
    expect(sent.filter((r) => r.path === "/handles/suggest")).toHaveLength(1);
  });

  it("each reason has its line: the rule's before any request, TAKEN from the server", async () => {
    await open();
    await typeName("Ab");
    expect(screen.getByText("Use at least 3 characters.")).toBeInTheDocument();
    await typeName("4bebe");
    expect(
      screen.getByText("Use letters, numbers and _ only, starting with a letter."),
    ).toBeInTheDocument();
    await typeName("Selam_42"); // the sample user's
    expect(await screen.findAllByText("This nickname is taken. Try another.")).not.toHaveLength(0);
  });

  it("Create account waits for the tick and a free name; the body has smsReminders and the consent version, never newDropAlerts", async () => {
    const { sent, session } = await open();
    await typeName("Abebe_7");
    await screen.findAllByText("This nickname is free");
    expect(create()).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(screen.getByRole("switch", { name: /SMS notices/ })); // off
    tick();
    expect(create()).not.toHaveAttribute("aria-disabled");
    fireEvent.click(create());
    await waitFor(() => expect(session.getSnapshot().status).toBe("signed-in"));
    await act(() => vi.advanceTimersByTimeAsync(50));
    expect(navigation.replace).not.toHaveBeenCalledWith("/login"); // the used token never bounces the user to A2
    const [request] = sent.filter((r) => r.path === "/auth/signup");
    expect(JSON.parse(request!.body)).toEqual({
      signupToken: expect.stringMatching(/^mock-signup-/),
      handle: "Abebe_7",
      locale: "en",
      smsReminders: false,
      isAdult: true,
      consentVersion: mock.db.config.consent.currentVersion,
    });
    expect(request!.headers).toMatch(/^idempotency-key: [0-9a-f-]{36}$/im);
    expect(signupTokenHolder.get()).toBeNull();
  });

  // F70 (from F61, the PM): a person reads what they accept. The linked Terms · Privacy line sits under the checkbox,
  // outside its label, so a tap on a link opens the page and never ticks the box.
  it("the Terms and Privacy links under the checkbox open /config's pages in a new tab; a tap on one doesn't tick it", async () => {
    await open();
    const terms = await screen.findByRole("link", { name: "Terms" });
    const privacy = screen.getByRole("link", { name: "Privacy" });
    expect(terms).toHaveAttribute("href", "https://drop.test/legal/terms?lang=en");
    expect(privacy).toHaveAttribute("href", "https://drop.test/legal/privacy?lang=en");
    expect(terms).toHaveAttribute("target", "_blank");
    const box = screen.getByRole("checkbox", { name: /I'm 18 or older/ });
    expect(box.closest("label")).not.toContainElement(terms);
    expect(box.compareDocumentPosition(terms) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy(); // under it
    fireEvent.click(terms);
    fireEvent.click(privacy);
    expect(box).not.toBeChecked();
  });

  // F70b (the owner, 4 Dec 2026: "Links only"): the checkbox already says what is accepted; the line under it is just
  // the two links, never the "18+ only. By continuing you accept the" sentence log in shows.
  it.each(["en", "am"] as const)(
    "in %s, the line under the checkbox is Terms · Privacy alone",
    async (locale) => {
      await open({ locale });
      const copy = authCopy[locale];
      const terms = await screen.findByRole("link", { name: copy.terms });
      const line = terms.closest("p")!;
      expect(line.textContent).not.toContain(copy.legal);
      expect(line.textContent?.replace(/\s+/g, " ").trim()).toBe(`${copy.terms} · ${copy.privacy}`);
    },
  );

  // F70 (review Q2): the sign-in lands under the cross-tab lock; Create stays busy until then, and a sign-in that fails
  // keeps the token (the error line; Create can go again).
  it("Create stays busy until the sign-in lands; one that fails keeps the token", async () => {
    const { session } = await open();
    let fail!: (error: Error) => void;
    const held = new Promise<void>((_resolve, reject) => (fail = reject));
    const signIn = vi.spyOn(session, "signIn").mockReturnValue(held);
    await typeName("Abebe_7");
    await screen.findAllByText("This nickname is free");
    tick();
    const token = signupTokenHolder.get();
    fireEvent.click(create());
    await waitFor(() => expect(signIn).toHaveBeenCalledTimes(1));
    expect(create()).toHaveAttribute("aria-busy", "true");
    expect(signupTokenHolder.get()).toBe(token);
    await act(async () => {
      fail(new Error("the lock was refused"));
      await vi.advanceTimersByTimeAsync(50);
    });
    expect(create()).not.toHaveAttribute("aria-busy");
    expect(signupTokenHolder.get()).toBe(token);
  });

  it("the SMS switch: the owner's lines (money-copy §9, 30 Nov 2026), as its name and description (F47)", async () => {
    await open();
    const sms = await screen.findByRole("switch", { name: "SMS notices" });
    expect(sms).toHaveAccessibleDescription(
      "A reminder before a drop you joined starts, and its result or any change to its time. Wins and money always come by SMS.",
    );
  });

  it("SMS notices are on unless switched off", async () => {
    const { sent } = await open();
    await typeName("Abebe_7");
    await screen.findAllByText("This nickname is free");
    tick();
    fireEvent.click(create());
    await waitFor(() => expect(sent.some((r) => r.path === "/auth/signup")).toBe(true));
    expect(JSON.parse(sent.find((r) => r.path === "/auth/signup")!.body).smsReminders).toBe(true);
  });

  it("Create answered SIGNUP_TOKEN_INVALID: back to A2, with its line waiting there", async () => {
    await open({
      answer: (path) =>
        path === "/auth/signup" ? problemAnswer(400, "SIGNUP_TOKEN_INVALID") : undefined,
    });
    await typeName("Abebe_7");
    await screen.findAllByText("This nickname is free");
    tick();
    fireEvent.click(create());
    await waitFor(() => expect(navigation.replace).toHaveBeenCalledWith("/login"));
    expect(loginNotice.take()).toBe("signupExpired");
    expect(signupTokenHolder.get()).toBeNull();
  });

  it("the token refused on the check (401: past its 15 minutes, used): back to A2 at once, not a stuck Create", async () => {
    await open();
    mock.db.auth.signupTokens = []; // used or expired meanwhile
    await typeName("Abebe_7");
    await waitFor(() => expect(navigation.replace).toHaveBeenCalledWith("/login"));
    expect(loginNotice.take()).toBe("signupExpired");
  });

  it.each([
    [
      "409 HANDLE_TAKEN",
      () => problemAnswer(409, "HANDLE_TAKEN"),
      "This nickname is taken. Try another.",
    ],
    [
      "422 HANDLE_INVALID NOT_ALLOWED",
      () => problemAnswer(422, "HANDLE_INVALID", { reason: "NOT_ALLOWED" }),
      "This nickname isn't allowed. Try another.",
    ],
  ])(
    "Create refused with %s: its line under the field, the token kept",
    async (_, refusal, line) => {
      await open({ answer: (path) => (path === "/auth/signup" ? refusal() : undefined) });
      await typeName("Abebe_7");
      await screen.findAllByText("This nickname is free");
      tick();
      fireEvent.click(create());
      expect(await screen.findByText(line)).toBeInTheDocument();
      expect(nickname()).toHaveAttribute("aria-invalid", "true");
      expect(signupTokenHolder.get()).toMatch(/^mock-signup-/);
    },
  );

  // Contract 0.13.25: sign-up's busy 503 (INTERNAL + Retry-After) changed nothing, so the same key and body go again
  // after the wait; it is matched on the status and code, never the `detail`.
  it("a busy 503 (INTERNAL + Retry-After, whatever its detail): the same key and body go again after the wait, and sign up", async () => {
    let busy = 1;
    const { sent, session } = await open({
      answer: (path) =>
        path === "/auth/signup" && busy-- > 0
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
    await typeName("Abebe_7");
    await screen.findAllByText("This nickname is free");
    tick();
    fireEvent.click(create());
    await act(() => vi.advanceTimersByTimeAsync(1_000));
    expect(signups(sent)).toHaveLength(1); // not before its Retry-After
    await act(() => vi.advanceTimersByTimeAsync(1_500));
    await waitFor(() => expect(session.getSnapshot().status).toBe("signed-in"));
    const [first, again] = signups(sent);
    expect(again!.key).toBe(first!.key);
    expect(again!.body).toBe(first!.body);
  });

  // 0.13.25: a repeat while the first runs is 503, and its retry would mint a fresh session and revoke the one held.
  it("a double tap on Create: one send, and the session held stays good", async () => {
    const { sent, session } = await open();
    await typeName("Abebe_7");
    await screen.findAllByText("This nickname is free");
    tick();
    fireEvent.click(create());
    fireEvent.click(create());
    await waitFor(() => expect(session.getSnapshot().status).toBe("signed-in"));
    await act(() => vi.advanceTimersByTimeAsync(3_000)); // past a busy answer's Retry-After
    expect(signups(sent)).toHaveLength(1);
    expect(mock.db.auth.revokedSessions).toEqual([]);
  });

  it("refused 409 HANDLE_TAKEN, then a free name: the same token and key sign up (a refused sign-up stores nothing)", async () => {
    let refuse = 1;
    const { sent, session } = await open({
      answer: (path) =>
        path === "/auth/signup" && refuse-- > 0 ? problemAnswer(409, "HANDLE_TAKEN") : undefined,
    });
    await typeName("Abebe_7");
    await screen.findAllByText("This nickname is free");
    tick();
    fireEvent.click(create());
    expect(await screen.findByText("This nickname is taken. Try another.")).toBeInTheDocument();
    await typeName("Abebe_8");
    await screen.findAllByText("This nickname is free");
    await act(() => vi.advanceTimersByTimeAsync(600)); // past the button's tap latch
    fireEvent.click(create());
    await waitFor(() => expect(session.getSnapshot().status).toBe("signed-in"));
    const [first, again] = signups(sent);
    expect(again!.key).toBe(first!.key);
    expect(JSON.parse(again!.body).signupToken).toBe(JSON.parse(first!.body).signupToken);
    expect(JSON.parse(again!.body).handle).toBe("Abebe_8");
  });

  it("a 422 VALIDATION while the consent version is still current: the generic error, the tick kept", async () => {
    await open({
      answer: (path) => (path === "/auth/signup" ? problemAnswer(422, "VALIDATION") : undefined),
    });
    await typeName("Abebe_7");
    await screen.findAllByText("This nickname is free");
    tick();
    fireEvent.click(create());
    expect(await screen.findByText("Something went wrong")).toBeInTheDocument();
    expect(
      screen.queryByText("The terms were updated. Tick the box again to accept them."),
    ).toBeNull();
    expect(screen.getByRole("checkbox", { name: /I'm 18 or older/ })).toBeChecked();
  });

  it("an older consent version (422 VALIDATION): unticked, /config read again, its line", async () => {
    const { sent } = await open();
    mock.db.config.consent.currentVersion = "2026-12-01"; // the server moved on
    await typeName("Abebe_7");
    await screen.findAllByText("This nickname is free");
    tick();
    const configReads = sent.filter((r) => r.path === "/config").length;
    fireEvent.click(create());
    expect(
      await screen.findByText("The terms were updated. Tick the box again to accept them."),
    ).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: /I'm 18 or older/ })).not.toBeChecked();
    await waitFor(() =>
      expect(sent.filter((r) => r.path === "/config").length).toBeGreaterThan(configReads),
    );
  });

  it("no token (a reload): back to A2", async () => {
    await openScreen((deps) => <SignupScreen {...deps} />, {
      insideTelebirr: false,
      copy: PAGE_MESSAGES.auth,
    });
    await waitFor(() => expect(navigation.replace).toHaveBeenCalledWith("/login"));
  });
});
