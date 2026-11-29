// The consent view (F33a AC 3; F02c's AC 1 and AC 2 before it) against the shared mock API through the app's real
// wiring — the session, the gate, the locale sync and the app's QueryClient — as a signed-in user the server wants
// consent from, opening /welcome. Fake timers that keep pace with real time: the tap latch and the busy answer's wait
// are run by the test, never waited out (F02c Q2).
import { configQuery, isIdempotencyKey } from "@drop/api";
import { setupMockServer } from "@drop/api/mocks/node";
import { I18nProvider, createLocaleStore, type Locale } from "@drop/i18n";
import { messages as authCopy } from "@drop/i18n/messages/auth";
import { ALL_NAMESPACES } from "@drop/i18n/testing";
import { TAP_LATCH_MS } from "@drop/ui";
import { QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createAppQueryClient } from "../../lib/query-client";
import { SessionGate } from "../../lib/session-gate";
import { bootApp, memoryStorage, problem } from "../../test/app";
import { LocaleSync } from "../locale/locale-sync";
import { useAcceptConsent } from "../welcome/use-accept-consent";
import { WelcomeRoute } from "./welcome-route";

const navigation = vi.hoisted(() => ({ pathname: "/welcome/", replace: vi.fn() }));
vi.mock("next/navigation", () => ({
  usePathname: () => navigation.pathname,
  useRouter: () => ({ replace: navigation.replace }),
}));

const mock = setupMockServer();
beforeAll(() => mock.listen());
beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  navigation.pathname = "/welcome/";
  navigation.replace.mockReset();
  mock.db.me.consentVersion = null; // a first-time user
});
afterEach(() => {
  vi.useRealTimers();
  mock.reset();
});
afterAll(() => mock.close());

type App = ReturnType<typeof bootApp>;

/** One page load of /welcome: the providers as the app mounts them, the route inside the gate. */
async function openWelcome(options: Parameters<typeof bootApp>[0] = {}, locale: Locale = "en") {
  const app = bootApp(options);
  const cache = memoryStorage();
  const store = createLocaleStore(() => cache);
  store.setLocale(locale);
  const client = createAppQueryClient(app.session);
  render(
    <QueryClientProvider client={client}>
      <I18nProvider messages={ALL_NAMESPACES} store={store}>
        <LocaleSync api={app.api} session={app.session} store={store} />
        <SessionGate session={app.session}>
          <WelcomeRoute api={app.api} session={app.session} store={store} />
        </SessionGate>
      </I18nProvider>
    </QueryClientProvider>,
  );
  await act(() => app.session.start());
  return { app, store, client };
}

const consents = () => mock.log.filter((entry) => entry.op === "POST /me/consent");
const patches = () => mock.log.filter((entry) => entry.op === "PATCH /me/preferences");
const startButton = () => screen.getByRole("button", { name: /Get started/ });
const adultBox = () => screen.getByRole("checkbox", { name: /^I'm 18 or older/ });
/** A1's title in Amharic, from the messages (never retyped). */
const AM_TITLE = authCopy.am.title;
/** The version the server names (the mock's `/config` `consent.currentVersion`). */
const version = () => mock.db.config.consent.currentVersion;
/** The Idempotency-Key of every consent request that left the app (incl. those the test answered itself). */
const sentKeys = (app: App) =>
  app.sent
    .filter((request) => request.path === "/me/consent")
    .map((request) => /^idempotency-key: (.+)$/im.exec(request.headers)?.[1]);

/** A second tap right after the first is the same tap (the button's latch): a user's retry comes later. */
const pastTapLatch = () => act(() => vi.advanceTimersByTimeAsync(TAP_LATCH_MS + 50));
/** The contract's busy answer (0.13.22): a same-key repeat while the first still runs; nothing was changed. */
const busy = (retryAfterS: number) =>
  Response.json(
    {
      type: "https://drop.et/problems/internal",
      title: "INTERNAL",
      status: 503,
      code: "INTERNAL",
      detail: "an earlier request with this key is still running", // never read: status and code decide
    },
    {
      status: 503,
      headers: { "Content-Type": "application/problem+json", "Retry-After": String(retryAfterS) },
    },
  );

/** Holds `POST /me/consent` on its way out until `release()`. */
function holdConsent() {
  let release!: () => void;
  const held = new Promise<void>((resolve) => (release = resolve));
  return {
    delay: (path: string) => (path === "/me/consent" ? held : undefined),
    release: () => release(),
  };
}

describe("the consent view — accepting", () => {
  it("V2's lines only (F35): A1's title and two facts, A4's 18+ tick; Get started is locked until it's ticked", async () => {
    const { app } = await openWelcome();
    const heading = screen.getByRole("heading", {
      level: 1,
      name: "Win real prizes in live drops",
    });
    expect(document.activeElement).toBe(heading); // read first by a screen reader (review A3)
    expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "The last bid before 0:00 wins the prize",
      "Every bid is on public record",
    ]);
    expect(adultBox()).toHaveAccessibleName(
      "I'm 18 or older, and I accept DROP's Terms and Privacy.",
    );
    // V1's rules (two had become false), subtitle, privacy note and "you accept these rules" are gone.
    for (const gone of [
      /Join before the drop starts/,
      /Clock shrinks/,
      /How drops work/,
      /right inside telebirr/,
      /stays private/,
      /accept these rules/,
    ])
      expect(screen.queryByText(gone)).toBeNull();
    expect(adultBox()).not.toBeChecked();
    expect(startButton()).toHaveAttribute("aria-disabled", "true");

    fireEvent.click(startButton()); // locked: nothing is sent (proved by the one request below)
    fireEvent.click(adultBox());
    expect(adultBox()).toBeChecked();
    expect(startButton()).not.toHaveAttribute("aria-disabled");
    fireEvent.click(startButton());
    await waitFor(() => expect(app.session.getSnapshot().consentRequired).toBe(false));
    expect(consents()).toHaveLength(1);
  });

  it("sends POST /me/consent once with the version and isAdult, and the user is consented only after the 204", async () => {
    mock.db.me.preferences.locale = "en"; // no language to save: only the consent refetches /me
    const hold = holdConsent();
    const { app } = await openWelcome({ delay: hold.delay });
    const meBefore = mock.log.filter((entry) => entry.op === "GET /me").length;
    fireEvent.click(adultBox());
    fireEvent.click(startButton());

    // On its way: busy, everything locked, nothing consented yet.
    await waitFor(() =>
      expect(app.sent.some((request) => request.path === "/me/consent")).toBe(true),
    );
    expect(startButton()).toHaveAttribute("aria-busy", "true");
    expect(startButton()).toHaveAccessibleName(/Saving…/);
    expect(adultBox()).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByRole("radio", { name: "EN" })).toHaveAttribute("aria-disabled", "true");
    expect(app.session.getSnapshot().consentRequired).toBe(true);
    expect(mock.db.me.consentVersion).toBeNull();
    expect(navigation.replace).not.toHaveBeenCalled();

    hold.release();
    await waitFor(() => expect(app.session.getSnapshot().consentRequired).toBe(false));
    expect(consents()).toHaveLength(1);
    const [consent] = consents();
    expect(consent!.status).toBe(204);
    expect(consent!.body).toEqual({ version: version(), isAdult: true });
    expect(isIdempotencyKey(consent!.idempotencyKey)).toBe(true);
    // Then on (Home without a next=), and /me is fetched again (invalidated, never patched).
    await waitFor(() => expect(navigation.replace).toHaveBeenCalledWith("/"));
    await waitFor(() =>
      expect(mock.log.filter((entry) => entry.op === "GET /me").length).toBeGreaterThan(meBefore),
    );
    expect(patches()).toEqual([]);
  });

  it("sends the version /config names (request 009), not a bundled one: a new rules version is accepted", async () => {
    mock.db.config.consent.currentVersion = "2026-12-01";
    mock.db.me.currentConsentVersion = "2026-12-01";
    const { app } = await openWelcome();
    fireEvent.click(adultBox());
    fireEvent.click(startButton());
    await waitFor(() => expect(app.session.getSnapshot().consentRequired).toBe(false));
    expect(consents().map((entry) => [entry.status, entry.body])).toEqual([
      [204, { version: "2026-12-01", isAdult: true }],
    ]);
  });

  it("reads the version from /config, not /me: they differ, and /config's is sent", async () => {
    mock.db.config.consent.currentVersion = "2026-12-01"; // /me keeps the old one: the mock refuses it, as it should
    await openWelcome();
    fireEvent.click(adultBox());
    fireEvent.click(startButton());
    await waitFor(() => expect(consents()).toHaveLength(1));
    expect(consents()[0]!.body).toEqual({ version: "2026-12-01", isAdult: true });
  });

  it("a resend after a lost answer repeats its key and its version, though /config names a newer one meanwhile", async () => {
    mock.use("consent:NETWORK", { once: true });
    const { client, app } = await openWelcome();
    fireEvent.click(adultBox());
    fireEvent.click(startButton());
    expect(await screen.findByRole("alert")).toHaveTextContent(/offline/);
    mock.db.config.consent.currentVersion = "2026-12-01";
    await act(() => client.refetchQueries({ queryKey: configQuery(app.api).queryKey }));
    await pastTapLatch();
    fireEvent.click(startButton());
    await waitFor(() => expect(app.session.getSnapshot().consentRequired).toBe(false));
    const [first, again] = consents();
    expect(again!.idempotencyKey).toBe(first!.idempotencyKey);
    expect(again!.body).toEqual(first!.body);
    expect(again!.body).toEqual({ version: "2026-11-19", isAdult: true });
  });

  it("a double tap is one request", async () => {
    const { app } = await openWelcome();
    fireEvent.click(adultBox());
    fireEvent.click(startButton());
    fireEvent.click(startButton());
    await waitFor(() => expect(app.session.getSnapshot().consentRequired).toBe(false));
    expect(consents()).toHaveLength(1);
  });

  it("after a network failure: the offline alert, and the retry re-sends the same key", async () => {
    mock.use("consent:NETWORK", { once: true });
    const { app } = await openWelcome();
    fireEvent.click(adultBox());
    fireEvent.click(startButton());

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "You're offline. Check your mobile data or Wi-Fi, then try again.",
    );
    expect(adultBox()).toBeChecked(); // the tick stays
    expect(app.session.getSnapshot().consentRequired).toBe(true);

    await pastTapLatch();
    fireEvent.click(startButton());
    await waitFor(() => expect(app.session.getSnapshot().consentRequired).toBe(false));
    const keys = consents().map((entry) => entry.idempotencyKey);
    expect(keys).toHaveLength(2);
    expect(keys[1]).toBe(keys[0]);
    expect(consents().map((entry) => entry.status)).toEqual(["NETWORK", 204]);
  });

  it("after a lost answer (the server recorded it): the retry gets the replay with the same key", async () => {
    mock.use("consent:LOST", { once: true });
    const { app } = await openWelcome();
    fireEvent.click(adultBox());
    fireEvent.click(startButton());

    expect(await screen.findByRole("alert")).toHaveTextContent("You're offline");
    expect(mock.db.me.consentVersion).toBe(version()); // done on the server, unknown here
    expect(app.session.getSnapshot().consentRequired).toBe(true);

    await pastTapLatch();
    fireEvent.click(startButton());
    await waitFor(() => expect(app.session.getSnapshot().consentRequired).toBe(false));
    const [first, retry] = consents();
    expect(retry!.idempotencyKey).toBe(first!.idempotencyKey);
    expect(retry!.replayed).toBe(true);
  });

  it("after a refusal: the generic alert, and the next tap is a new action with a new key", async () => {
    let refuse = true;
    const { app } = await openWelcome({
      answer: (path) => {
        if (path !== "/me/consent" || !refuse) return undefined;
        refuse = false;
        return problem(422, "VALIDATION");
      },
    });
    fireEvent.click(adultBox());
    fireEvent.click(startButton());
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "We couldn't save that. Please try again.",
    );

    await pastTapLatch();
    fireEvent.click(startButton());
    await waitFor(() => expect(app.session.getSnapshot().consentRequired).toBe(false));
    const [refused, accepted] = sentKeys(app);
    expect(isIdempotencyKey(refused)).toBe(true);
    expect(isIdempotencyKey(accepted)).toBe(true);
    expect(accepted).not.toBe(refused);
  });

  it("a new tap clears the alert while it sends", async () => {
    mock.use("consent:NETWORK", { once: true });
    const hold = holdConsent();
    let sends = 0;
    const { app } = await openWelcome({
      // Hold the retry only: the first attempt fails at once.
      delay: (path) => (path === "/me/consent" && ++sends === 2 ? hold.delay(path) : undefined),
    });
    fireEvent.click(adultBox());
    fireEvent.click(startButton());
    expect(await screen.findByRole("alert")).toHaveTextContent("You're offline");

    await pastTapLatch();
    fireEvent.click(startButton());
    await waitFor(() => expect(startButton()).toHaveAttribute("aria-busy", "true"));
    expect(screen.getByRole("alert")).toHaveTextContent("");
    hold.release();
    // End settled: the released request must not land in the next test's mock state (review Q1).
    await waitFor(() => expect(app.session.getSnapshot().consentRequired).toBe(false));
  });
});

describe("the busy answer (contract 0.13.22, the PM)", () => {
  it("a 503 INTERNAL with Retry-After is resent by itself after the wait, with the same key, the button busy", async () => {
    let answers = 0;
    const { app } = await openWelcome({
      answer: (path) => (path === "/me/consent" && ++answers === 1 ? busy(2) : undefined),
    });
    fireEvent.click(adultBox());
    fireEvent.click(startButton());
    await waitFor(() => expect(sentKeys(app)).toHaveLength(1));
    // Before the wait is over: nothing resent, busy, no failure shown.
    await act(() => vi.advanceTimersByTimeAsync(1_900));
    expect(sentKeys(app)).toHaveLength(1);
    expect(startButton()).toHaveAttribute("aria-busy", "true");
    expect(screen.getByRole("alert")).toHaveTextContent("");
    await act(() => vi.advanceTimersByTimeAsync(200));
    await waitFor(() => expect(app.session.getSnapshot().consentRequired).toBe(false));
    const [first, resent] = sentKeys(app);
    expect(isIdempotencyKey(first)).toBe(true);
    expect(resent).toBe(first);
    expect(consents().map((entry) => entry.status)).toEqual([204]); // the first answer was the test's own
  });

  it("a 503 without Retry-After is not the busy answer: the generic line, no resend", async () => {
    const { app } = await openWelcome({
      answer: (path) => (path === "/me/consent" ? problem(503, "INTERNAL") : undefined),
    });
    fireEvent.click(adultBox());
    fireEvent.click(startButton());
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "We couldn't save that. Please try again.",
    );
    await act(() => vi.advanceTimersByTimeAsync(5_000));
    expect(sentKeys(app)).toHaveLength(1);
  });
});

describe("useAcceptConsent (review SEC1)", () => {
  it("sends the 18+ statement only when the user made it: accept(false) sends nothing", async () => {
    const app = bootApp();
    await act(() => app.session.start());
    const { result } = renderHook(() => useAcceptConsent({ api: app.api, session: app.session }), {
      wrapper: ({ children }) => (
        <QueryClientProvider client={createAppQueryClient(app.session)}>
          {children}
        </QueryClientProvider>
      ),
    });
    act(() => result.current.accept(false));
    act(() => result.current.accept(true));
    await waitFor(() => expect(app.session.getSnapshot().consentRequired).toBe(false));
    // One request in all: accept(false) sent nothing.
    expect(consents().map((entry) => entry.body)).toEqual([{ version: version(), isAdult: true }]);
  });
});

describe("the consent view — the language switch", () => {
  it("changes the screen at once before consent, and is sent with PATCH /me/preferences right after the 204", async () => {
    mock.db.me.preferences.locale = "am";
    const { app } = await openWelcome({}, "am");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(AM_TITLE);
    const group = screen.getByRole("radiogroup", { name: "ቋንቋ" });
    expect(group).toBeInTheDocument();

    fireEvent.click(screen.getByRole("radio", { name: "EN" }));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Win real prizes in live drops",
    );
    expect(screen.getByRole("radio", { name: "EN" })).toHaveAttribute("aria-checked", "true");

    fireEvent.click(adultBox());
    fireEvent.click(startButton());
    await waitFor(() => expect(app.session.getSnapshot().consentRequired).toBe(false));
    // One PATCH, after the consent: nothing was sent before it (the server refuses writes before consent).
    await waitFor(() => expect(patches()).toHaveLength(1));
    const [patch] = patches();
    expect(patch!.body).toEqual({ locale: "en" });
    expect(isIdempotencyKey(patch!.idempotencyKey)).toBe(true);
    expect(mock.log.indexOf(patch!)).toBeGreaterThan(mock.log.indexOf(consents()[0]!));
    await waitFor(() => expect(mock.db.me.preferences.locale).toBe("en"));
  });

  it("keeps the language when nothing differs from the server: no PATCH", async () => {
    mock.db.me.preferences.locale = "en";
    const { app } = await openWelcome({}, "en");
    fireEvent.click(adultBox());
    fireEvent.click(startButton());
    await waitFor(() => expect(app.session.getSnapshot().consentRequired).toBe(false));
    await waitFor(() =>
      expect(mock.log.filter((entry) => entry.op === "GET /me").length).toBeGreaterThan(1),
    );
    expect(patches()).toEqual([]);
  });
});
