// F02b AC 5: the locale follows /me, a change is PATCHed and the screen follows the server's answer, and it survives
// a reload; F30a AC4: the screen changes at once, before the answer, and a failed save keeps it for this visit. Against
// the shared mock API through the app's real wiring.
import { isIdempotencyKey, queryKeys, unwrap } from "@drop/api";
import { setupMockServer } from "@drop/api/mocks/node";
import {
  I18nProvider,
  LOCALE_STORAGE_KEY,
  createLocaleStore,
  useT,
  type Locale,
  type LocaleStore,
} from "@drop/i18n";
import { ALL_NAMESPACES } from "@drop/i18n/testing";
import { createTelebirrBridge } from "@drop/telebirr";
import { QueryClient, QueryClientProvider, focusManager } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { bootApp, memoryStorage, refuseNextRefresh } from "../../test/app";
import { ForgetPreviousUser } from "../../test/providers";
import { LocaleSync } from "./locale-sync";
import { useChangeLocale } from "./use-change-locale";

const mock = setupMockServer();
beforeAll(() => mock.listen());
/** The locale cache (localStorage in the app) for one test: it outlives a "reload". */
let cache = memoryStorage();
// Most cases are an Amharic user's, switching to English; the default's own cases start with an empty cache.
beforeEach(() => {
  mock.db.me.preferences.locale = "am";
  cache.setItem(LOCALE_STORAGE_KEY, "am");
});
afterEach(() => {
  mock.reset();
  cache = memoryStorage();
});
afterAll(() => mock.close());

type App = ReturnType<typeof bootApp>;

function Screen({ app, store }: { app: App; store: LocaleStore }) {
  const t = useT();
  const { changeLocale, isPending } = useChangeLocale({
    api: app.api,
    session: app.session,
    store,
  });
  const [failed, setFailed] = useState(0);
  return (
    <>
      <h1>{t("placeholder.dropJoining")}</h1>
      {(["en", "am"] as Locale[]).map((locale) => (
        <button
          key={locale}
          type="button"
          aria-busy={isPending}
          onClick={() => changeLocale(locale, { onError: () => setFailed((n) => n + 1) })}
        >
          {locale}
        </button>
      ))}
      <p role="status">{failed > 0 ? `failed ${failed}` : ""}</p>
    </>
  );
}

/** One page load: a fresh query cache and locale store (from `cache`), the session from `storage`. */
async function open(options: Parameters<typeof bootApp>[0] = {}) {
  const app = bootApp(options);
  const store = createLocaleStore(() => cache);
  const queryClient = new QueryClient();
  const view = render(
    <QueryClientProvider client={queryClient}>
      <I18nProvider messages={ALL_NAMESPACES} store={store}>
        <ForgetPreviousUser client={queryClient} session={app.session}>
          <LocaleSync api={app.api} session={app.session} store={store} />
          <Screen app={app} store={store} />
        </ForgetPreviousUser>
      </I18nProvider>
    </QueryClientProvider>,
  );
  await act(() => app.session.start());
  return { app, store, view, queryClient };
}

const heading = () => screen.getByRole("heading").textContent;
const meAnswered = (times = 1) =>
  waitFor(() =>
    expect(mock.log.filter((e) => e.op === "GET /me" && e.status === 200)).toHaveLength(times),
  );
const patches = () => mock.log.filter((e) => e.op === "PATCH /me/preferences");
/** The `/me` reads sent so far, answered or not (review Q4). */
const meReads = () => mock.log.filter((e) => e.op === "GET /me").length;

describe("the locale from /me", () => {
  it("the server's locale wins over the cache once /me answers", async () => {
    cache.setItem(LOCALE_STORAGE_KEY, "en");
    await open();
    expect(heading()).toBe("Almost there…"); // the first paint uses the cache
    await waitFor(() => expect(heading()).toBe("ሊጠናቀቅ ነው…"));
    expect(cache.getItem(LOCALE_STORAGE_KEY)).toBe("am");
  });

  it("a server locale of om reads Amharic", async () => {
    cache.setItem(LOCALE_STORAGE_KEY, "en");
    mock.db.me.preferences.locale = "om";
    await open();
    await waitFor(() => expect(heading()).toBe("ሊጠናቀቅ ነው…"));
  });
});

describe("changing the locale (AC 5)", () => {
  it("the screen changes at once, then the choice is sent with PATCH /me/preferences (F30a AC4)", async () => {
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    const { app } = await open({
      delay: (path) => (path === "/me/preferences" ? held : undefined),
    });
    await meAnswered();
    expect(heading()).toBe("ሊጠናቀቅ ነው…");

    fireEvent.click(screen.getByRole("button", { name: "en" }));
    // Sent, and held on its way to the server: no answer yet, and the screen already reads English.
    await waitFor(() => expect(app.sent.map((r) => r.path)).toContain("/me/preferences"));
    expect(patches()).toHaveLength(0);
    expect(screen.getByRole("button", { name: "en" })).toHaveAttribute("aria-busy", "true");
    expect(heading()).toBe("Almost there…");

    release();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "en" })).toHaveAttribute("aria-busy", "false"),
    );
    expect(heading()).toBe("Almost there…");
    const [patch] = patches();
    expect(patch?.body).toEqual({ locale: "en" });
    expect(isIdempotencyKey(patch?.idempotencyKey)).toBe(true);
    expect(cache.getItem(LOCALE_STORAGE_KEY)).toBe("en");
    // The answer is the saved preferences: written into /me, not read again (F57b, the owner's "use those numbers").
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(meReads()).toBe(1);
  });

  it("each change is a new action with a new key", async () => {
    await open();
    await meAnswered();
    fireEvent.click(screen.getByRole("button", { name: "en" }));
    await waitFor(() => expect(heading()).toBe("Almost there…"));
    fireEvent.click(screen.getByRole("button", { name: "am" }));
    await waitFor(() => expect(heading()).toBe("ሊጠናቀቅ ነው…"));
    const keys = patches().map((entry) => entry.idempotencyKey);
    expect(keys).toHaveLength(2);
    expect(new Set(keys).size).toBe(2);
  });

  it("a failed save keeps the choice for this visit and reports it; /me's old locale doesn't undo it (F30a AC4)", async () => {
    await open();
    await meAnswered();
    mock.use("preferences:NETWORK");
    fireEvent.click(screen.getByRole("button", { name: "en" }));
    await waitFor(() => expect(patches()).toHaveLength(1));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("failed 1"));
    // /me is read again after the failure and still says Amharic: the screen keeps the user's choice.
    await meAnswered(2);
    expect(heading()).toBe("Almost there…");
    expect(cache.getItem(LOCALE_STORAGE_KEY)).toBe("en");
  });

  it("two quick changes: an earlier answer doesn't put its locale back; the screen ends on the last tap (review Q5/L6)", async () => {
    // Each save held on its way by its own gate.
    const gates: (() => void)[] = [];
    const answers = [0, 1].map(() => new Promise<void>((resolve) => gates.push(resolve)));
    let sends = 0;
    const { app } = await open({
      delay: (path) => (path === "/me/preferences" ? answers[sends++] : undefined),
    });
    await meAnswered();
    fireEvent.click(screen.getByRole("button", { name: "en" }));
    fireEvent.click(screen.getByRole("button", { name: "am" }));
    expect(heading()).toBe("ሊጠናቀቅ ነው…");
    act(() => gates[0]!()); // the first change (en) is saved and answered while the second waits
    await waitFor(() => expect(patches()).toHaveLength(1));
    await waitFor(() =>
      expect(sentPaths(app).filter((path) => path === "/me/preferences")).toHaveLength(2),
    );
    expect(heading()).toBe("ሊጠናቀቅ ነው…"); // the earlier answer didn't put English back
    act(() => gates[1]!());
    await waitFor(() => expect(patches()).toHaveLength(2));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(meReads()).toBe(1); // the last answer is written into /me (F57b): no read
    expect(heading()).toBe("ሊጠናቀቅ ነው…");
    expect(patches().map((entry) => (entry.body as { locale: string }).locale)).toEqual([
      "en",
      "am",
    ]);
    expect(mock.db.me.preferences.locale).toBe("am");
  });

  it("a short 429 is sent again with the same key after Retry-After (review C2)", async () => {
    await open();
    await meAnswered();
    mock.use("preferences:RATE_LIMITED", { once: true, retryAfterS: 1 });
    fireEvent.click(screen.getByRole("button", { name: "en" }));
    await waitFor(() => expect(patches()).toHaveLength(2), { timeout: 4000 });
    const [first, second] = patches();
    expect(first?.status).toBe(429);
    expect(second?.idempotencyKey).toBe(first?.idempotencyKey);
    expect(mock.db.me.preferences.locale).toBe("en");
  });

  // F42 (F41 Q9): the busy answer (503 INTERNAL + Retry-After) goes again once with the change's key.
  it("a busy 503 is sent again once with the same key after its Retry-After", async () => {
    await open();
    await meAnswered();
    // 3 s: longer than TanStack's own first retry delay (1 s), so only the Retry-After explains the wait (review Q5).
    mock.use("preferences:INTERNAL", { once: true, retryAfterS: 3 });
    fireEvent.click(screen.getByRole("button", { name: "en" }));
    await waitFor(() => expect(patches()).toHaveLength(1));
    await new Promise((resolve) => setTimeout(resolve, 2000));
    expect(patches()).toHaveLength(1);
    await waitFor(() => expect(patches()).toHaveLength(2), { timeout: 6000 });
    const [first, second] = patches();
    expect(first?.status).toBe(503);
    expect(second?.idempotencyKey).toBe(first?.idempotencyKey);
    expect(mock.db.me.preferences.locale).toBe("en");
  }, 15_000);

  it("survives a reload: the next page load paints it from the cache and /me confirms it", async () => {
    const storage = memoryStorage();
    const first = await open({ storage });
    await meAnswered();
    fireEvent.click(screen.getByRole("button", { name: "en" }));
    await waitFor(() => expect(heading()).toBe("Almost there…"));
    first.view.unmount();

    await open({ storage });
    expect(heading()).toBe("Almost there…");
    await meAnswered(2); // the first page load's, then this one's (the PATCH's answer was written, not read: F57b)
    expect(heading()).toBe("Almost there…");
    expect(mock.log.filter((e) => e.op === "POST /auth/telebirr")).toHaveLength(1);
  });
});

/**
 * Every request the app has started so far has reached the network: a request started now goes through the same
 * steps (session, mock gate) and is answered after them. Deterministic, no sleep.
 */
const settle = (app: App) => act(() => unwrap(app.api.GET("/wallet")).then(() => undefined));
const sentPaths = (app: App) => app.sent.map((r) => r.path);

describe("before consent (plan C3)", () => {
  it("a change is local only, wins over /me while consent is pending, and is sent once, right after consent", async () => {
    mock.db.me.consentVersion = null;
    const { app } = await open();
    await meAnswered();

    fireEvent.click(screen.getByRole("button", { name: "en" }));
    expect(heading()).toBe("Almost there…");
    await settle(app);
    expect(sentPaths(app)).not.toContain("/me/preferences");

    // The server has the consent too (POST /me/consent): since 0.13.26 a locale change needs it (F30e).

    mock.db.me.consentVersion = mock.db.me.currentConsentVersion;

    act(() => app.session.markConsented());
    await waitFor(() => expect(patches()).toHaveLength(1));
    expect(patches()[0]?.body).toEqual({ locale: "en" });
    await waitFor(() => expect(mock.db.me.preferences.locale).toBe("en"));
    await settle(app);
    expect(meReads()).toBe(1); // the PATCH's answer is written into /me (F57b)
    expect(heading()).toBe("Almost there…");
    expect(sentPaths(app).filter((path) => path === "/me/preferences")).toHaveLength(1);
  });

  it("after consent nothing is sent when the choice already matches the server", async () => {
    mock.db.me.consentVersion = null;
    const { app } = await open();
    await meAnswered();
    // The server has the consent too (POST /me/consent): since 0.13.26 a locale change needs it (F30e).
    mock.db.me.consentVersion = mock.db.me.currentConsentVersion;
    act(() => app.session.markConsented());
    await settle(app);
    expect(sentPaths(app)).not.toContain("/me/preferences");
  });

  it("if the PATCH after consent fails, the screen follows the server's locale (the server is right)", async () => {
    mock.db.me.consentVersion = null;
    const { app } = await open();
    await meAnswered();
    fireEvent.click(screen.getByRole("button", { name: "en" }));
    mock.use("preferences:NETWORK", { once: true });

    // The server has the consent too (POST /me/consent): since 0.13.26 a locale change needs it (F30e).

    mock.db.me.consentVersion = mock.db.me.currentConsentVersion;

    act(() => app.session.markConsented());
    await waitFor(() => expect(patches()).toHaveLength(1));
    await waitFor(() => expect(heading()).toBe("ሊጠናቀቅ ነው…"));
    expect(cache.getItem(LOCALE_STORAGE_KEY)).toBe("am");
  });

  it("a re-sign-in while consent is still pending is not consent: nothing is sent", async () => {
    mock.db.me.consentVersion = null;
    const { app } = await open();
    await meAnswered();
    fireEvent.click(screen.getByRole("button", { name: "en" }));

    // The session's refresh is refused: it signs in again (still no consent) on the next request.
    mock.db.auth.accessTokensValidFrom = mock.db.counters.session + 1;
    mock.use("refresh:UNAUTHENTICATED", { once: true });
    // The request that meets the refusal gets its 401 back: it was the previous identity's (F02d).
    await act(() => app.api.GET("/wallet").then(() => undefined));
    await waitFor(() => expect(app.session.getSnapshot()).toMatchObject({ status: "signed-in" }));
    await settle(app);
    expect(mock.log.filter((e) => e.op === "POST /auth/telebirr")).toHaveLength(2);
    expect(app.session.getSnapshot().consentRequired).toBe(true);
    expect(sentPaths(app)).not.toContain("/me/preferences");
    expect(heading()).toBe("Almost there…");
  });

  it("after a re-sign-in with consent still pending, the choice is sent once that sign-in consents (F02e)", async () => {
    mock.db.me.consentVersion = null;
    const { app } = await open();
    await meAnswered();
    fireEvent.click(screen.getByRole("button", { name: "en" }));
    refuseNextRefresh(mock);
    await act(() => app.api.GET("/wallet").then(() => undefined));
    await waitFor(() =>
      expect(app.session.getSnapshot()).toMatchObject({
        status: "signed-in",
        identity: 1,
        consentRequired: true,
      }),
    );
    expect(sentPaths(app)).not.toContain("/me/preferences");
    // The server has the consent too (POST /me/consent): since 0.13.26 a locale change needs it (F30e).
    mock.db.me.consentVersion = mock.db.me.currentConsentVersion;
    act(() => app.session.markConsented());
    await waitFor(() => expect(patches()).toHaveLength(1));
    expect(patches()[0]?.body).toEqual({ locale: "en" });
  });

  it("a choice made on A1 under the previous identity is not sent as the next identity's preference (F02e)", async () => {
    const consented = mock.db.me.consentVersion;
    mock.db.me.consentVersion = null;
    const { app } = await open();
    await meAnswered();
    fireEvent.click(screen.getByRole("button", { name: "en" })); // on A1, consent pending
    expect(heading()).toBe("Almost there…");

    // Whoever signs in next has consented already (in Amharic): a refused refresh, a new sign-in.
    mock.db.me.consentVersion = consented;
    refuseNextRefresh(mock);
    await act(() => app.api.GET("/wallet").then(() => undefined));
    await waitFor(() =>
      expect(app.session.getSnapshot()).toMatchObject({
        status: "signed-in",
        identity: 1,
        consentRequired: false,
      }),
    );
    await meAnswered(2); // the next identity's own /me: the decision waits for it
    await settle(app);
    expect(sentPaths(app)).not.toContain("/me/preferences");
    await waitFor(() => expect(heading()).toBe("ሊጠናቀቅ ነው…"));
  });
});

describe("English is the default (ADR-F08)", () => {
  beforeEach(() => cache.removeItem(LOCALE_STORAGE_KEY));

  it("with no cache the first paint is English, then a saved Amharic wins", async () => {
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    await open({ delay: (path) => (path === "/me" ? held : undefined) });
    expect(heading()).toBe("Almost there…");
    release();
    await waitFor(() => expect(heading()).toBe("ሊጠናቀቅ ነው…"));
  });

  it("a first-time user reads English though the server's own default is Amharic, and consent saves English", async () => {
    mock.db.me.consentVersion = null;
    const { app } = await open();
    await meAnswered();
    await settle(app);
    expect(heading()).toBe("Almost there…");
    expect(patches()).toHaveLength(0);

    // The server has the consent too (POST /me/consent): since 0.13.26 a locale change needs it (F30e).

    mock.db.me.consentVersion = mock.db.me.currentConsentVersion;

    act(() => app.session.markConsented());
    await waitFor(() => expect(mock.db.me.preferences.locale).toBe("en"));
    await settle(app);
    expect(meReads()).toBe(1); // the PATCH's answer is written into /me (F57b)
    expect(heading()).toBe("Almost there…");
    expect(patches()).toHaveLength(1);
  });

  it("Amharic cached by the old default is neither shown to a first-time user nor saved at consent", async () => {
    cache.setItem("drop.locale", "am");
    mock.db.me.preferences.locale = "en";
    mock.db.me.consentVersion = null;
    const { app } = await open();
    await meAnswered();
    expect(heading()).toBe("Almost there…");

    // The server has the consent too (POST /me/consent): since 0.13.26 a locale change needs it (F30e).

    mock.db.me.consentVersion = mock.db.me.currentConsentVersion;

    act(() => app.session.markConsented());
    await settle(app);
    expect(heading()).toBe("Almost there…");
    expect(sentPaths(app)).not.toContain("/me/preferences");
  });

  it("new rules don't turn a returning user's saved Amharic into English", async () => {
    mock.db.me.consentVersion = "2026-01-01";
    const { app } = await open();
    await waitFor(() => expect(heading()).toBe("ሊጠናቀቅ ነው…"));

    // The server has the consent too (POST /me/consent): since 0.13.26 a locale change needs it (F30e).

    mock.db.me.consentVersion = mock.db.me.currentConsentVersion;

    act(() => app.session.markConsented());
    await settle(app);
    expect(sentPaths(app)).not.toContain("/me/preferences");
    expect(mock.db.me.preferences.locale).toBe("am");
  });

  it("a returning user's choice on A1 still wins over the saved language", async () => {
    mock.db.me.consentVersion = "2026-01-01";
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    const { app } = await open({ delay: (path) => (path === "/me" ? held : undefined) });
    fireEvent.click(screen.getByRole("button", { name: "en" })); // before /me answers
    release();
    await meAnswered();
    await settle(app);
    expect(heading()).toBe("Almost there…");

    // The server has the consent too (POST /me/consent): since 0.13.26 a locale change needs it (F30e).

    mock.db.me.consentVersion = mock.db.me.currentConsentVersion;

    act(() => app.session.markConsented());
    await waitFor(() => expect(mock.db.me.preferences.locale).toBe("en"));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(meReads()).toBe(1); // the PATCH's answer is written into /me (F57b)
  });
});

describe("outside telebirr (plan C4)", () => {
  it("a change is local only: there is no session to save it with", async () => {
    const { app } = await open({ bridge: createTelebirrBridge(undefined) });
    fireEvent.click(screen.getByRole("button", { name: "en" }));
    expect(heading()).toBe("Almost there…");
    await settle(app);
    expect(sentPaths(app)).not.toContain("/me/preferences");
  });
});

describe("the server's answer, not the request (AC 5)", () => {
  it("the screen follows the locale the PATCH answer carries", async () => {
    let patched = false;
    const { queryClient } = await open({
      // The server answers `om` to a request for `en`: only the answer decides (no /me is read after it, F57b).
      answer: (path, request) => {
        if (path !== "/me/preferences") return undefined;
        patched = true;
        void request;
        return Response.json({ ...mock.db.me.preferences, locale: "om" });
      },
    });
    await meAnswered();
    fireEvent.click(screen.getByRole("button", { name: "en" }));
    await waitFor(() => expect(patched).toBe(true));
    // The answer is written into /me: its saved locale, not the request's (F57b, the owner's "use those numbers").
    await waitFor(() =>
      expect(
        queryClient.getQueryData<{ preferences: { locale: string } }>(queryKeys.me)?.preferences
          .locale,
      ).toBe("om"),
    );
    expect(heading()).toBe("ሊጠናቀቅ ነው…");
    expect(meReads()).toBe(1);
  });
});

describe("refetching /me", () => {
  it("returning to the page doesn't refetch /me for the locale (it only changes through our own PATCH)", async () => {
    const { queryClient } = await open();
    // The client holds /me (not just the mock answered): the user comes back later.
    await waitFor(() =>
      expect(queryClient.getQueryState(queryKeys.me)).toMatchObject({
        status: "success",
        fetchStatus: "idle",
      }),
    );
    act(() => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });
    await act(() => Promise.resolve());
    expect(mock.log.filter((e) => e.op === "GET /me")).toHaveLength(1);
    focusManager.setFocused(undefined);
  });
});
