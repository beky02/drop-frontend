// F02b AC 5: the locale follows /me, a change is PATCHed and the screen follows the server's answer, and it survives
// a reload. Against the shared mock API through the app's real wiring.
import { isIdempotencyKey } from "@drop/api";
import { setupMockServer } from "@drop/api/mocks/node";
import {
  I18nProvider,
  LOCALE_STORAGE_KEY,
  createLocaleStore,
  useT,
  type Locale,
  type LocaleStore,
} from "@drop/i18n";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { bootApp, memoryStorage } from "../../test/app";
import { LocaleSync } from "./locale-sync";
import { useChangeLocale } from "./use-change-locale";

const mock = setupMockServer();
beforeAll(() => mock.listen());
/** The locale cache (localStorage in the app) for one test: it outlives a "reload". */
let cache = memoryStorage();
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
  return (
    <>
      <h1>{t("placeholder.wallet")}</h1>
      {(["en", "am"] as Locale[]).map((locale) => (
        <button
          key={locale}
          type="button"
          aria-busy={isPending}
          onClick={() => changeLocale(locale)}
        >
          {locale}
        </button>
      ))}
    </>
  );
}

/** One page load: a fresh query cache and locale store (from `cache`), the session from `storage`. */
async function open(options: Parameters<typeof bootApp>[0] = {}) {
  const app = bootApp(options);
  const store = createLocaleStore(() => cache);
  const view = render(
    <QueryClientProvider client={new QueryClient()}>
      <I18nProvider store={store}>
        <LocaleSync api={app.api} session={app.session} store={store} />
        <Screen app={app} store={store} />
      </I18nProvider>
    </QueryClientProvider>,
  );
  await act(() => app.session.start());
  return { app, store, view };
}

const heading = () => screen.getByRole("heading").textContent;
const meAnswered = (times = 1) =>
  waitFor(() =>
    expect(mock.log.filter((e) => e.op === "GET /me" && e.status === 200)).toHaveLength(times),
  );
const patches = () => mock.log.filter((e) => e.op === "PATCH /me/preferences");

describe("the locale from /me", () => {
  it("the server's locale wins over the cache once /me answers", async () => {
    cache.setItem(LOCALE_STORAGE_KEY, "en");
    await open();
    expect(heading()).toBe("Wallet"); // the first paint uses the cache
    await waitFor(() => expect(heading()).toBe("ዋሌት"));
    expect(cache.getItem(LOCALE_STORAGE_KEY)).toBe("am");
  });

  it("a server locale of om reads Amharic", async () => {
    cache.setItem(LOCALE_STORAGE_KEY, "en");
    mock.db.me.preferences.locale = "om";
    await open();
    await waitFor(() => expect(heading()).toBe("ዋሌት"));
  });
});

describe("changing the locale (AC 5)", () => {
  it("is sent with PATCH /me/preferences, and the screen changes only with the server's answer", async () => {
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    const { app } = await open({
      delay: (path) => (path === "/me/preferences" ? held : undefined),
    });
    await meAnswered();
    expect(heading()).toBe("ዋሌት");

    fireEvent.click(screen.getByRole("button", { name: "en" }));
    // Sent, and held on its way to the server: no answer yet.
    await waitFor(() => expect(app.sent.map((r) => r.path)).toContain("/me/preferences"));
    expect(patches()).toHaveLength(0);
    expect(screen.getByRole("button", { name: "en" })).toHaveAttribute("aria-busy", "true");
    expect(heading()).toBe("ዋሌት");

    release();
    await waitFor(() => expect(heading()).toBe("Wallet"));
    const [patch] = patches();
    expect(patch?.body).toEqual({ locale: "en" });
    expect(isIdempotencyKey(patch?.idempotencyKey)).toBe(true);
    expect(cache.getItem(LOCALE_STORAGE_KEY)).toBe("en");
    await meAnswered(2); // /me is invalidated, never patched
  });

  it("each change is a new action with a new key", async () => {
    await open();
    await meAnswered();
    fireEvent.click(screen.getByRole("button", { name: "en" }));
    await waitFor(() => expect(heading()).toBe("Wallet"));
    fireEvent.click(screen.getByRole("button", { name: "am" }));
    await waitFor(() => expect(heading()).toBe("ዋሌት"));
    const keys = patches().map((entry) => entry.idempotencyKey);
    expect(keys).toHaveLength(2);
    expect(new Set(keys).size).toBe(2);
  });

  it("a failed change keeps the current locale", async () => {
    await open();
    await meAnswered();
    mock.use("preferences:NETWORK");
    fireEvent.click(screen.getByRole("button", { name: "en" }));
    await waitFor(() => expect(patches()).toHaveLength(1));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "en" })).toHaveAttribute("aria-busy", "false"),
    );
    expect(heading()).toBe("ዋሌት");
    expect(cache.getItem(LOCALE_STORAGE_KEY)).not.toBe("en");
  });

  it("survives a reload: the next page load paints it from the cache and /me confirms it", async () => {
    const storage = memoryStorage();
    const first = await open({ storage });
    await meAnswered();
    fireEvent.click(screen.getByRole("button", { name: "en" }));
    await waitFor(() => expect(heading()).toBe("Wallet"));
    first.view.unmount();

    await open({ storage });
    expect(heading()).toBe("Wallet");
    await meAnswered(3);
    expect(heading()).toBe("Wallet");
    expect(mock.log.filter((e) => e.op === "POST /auth/telebirr")).toHaveLength(1);
  });
});

describe("before consent (plan C3)", () => {
  it("a change is local only, wins over /me while consent is pending, and is sent right after consent", async () => {
    mock.db.me.consentVersion = null;
    const { app } = await open();
    await meAnswered();

    fireEvent.click(screen.getByRole("button", { name: "en" }));
    expect(heading()).toBe("Wallet");
    expect(patches()).toHaveLength(0);

    act(() => app.session.markConsented());
    await waitFor(() => expect(patches()).toHaveLength(1));
    expect(patches()[0]?.body).toEqual({ locale: "en" });
    await waitFor(() => expect(mock.db.me.preferences.locale).toBe("en"));
    await meAnswered(2);
    expect(heading()).toBe("Wallet");
  });

  it("after consent nothing is sent when the choice already matches the server", async () => {
    mock.db.me.consentVersion = null;
    const { app } = await open();
    await meAnswered();
    act(() => app.session.markConsented());
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(patches()).toHaveLength(0);
  });
});
