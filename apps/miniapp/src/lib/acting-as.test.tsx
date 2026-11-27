// F04c K1, K6: every write is sent only as the identity whose screen was tapped. The middleware alone, then each
// write hook against the real session and the shared mock API.
import {
  MOCK_BASE_URL,
  createApiClient,
  shouldRetryMutation,
  shouldRetryRateLimited,
  toProblem,
  unwrap,
} from "@drop/api";
import { FIXTURE_IDS } from "@drop/api/mocks";
import { setupMockServer } from "@drop/api/mocks/node";
import { createLocaleStore } from "@drop/i18n";
import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { useHideChecklist } from "../features/home/home-data";
import { createJoinKeys } from "../features/join/join-key";
import { useJoin } from "../features/join/use-join";
import { useSmsReminders } from "../features/join/use-sms-reminders";
import { useChangeLocale } from "../features/locale/use-change-locale";
import { useSavePreference } from "../features/me/use-save-preference";
import { useAcceptConsent } from "../features/welcome/use-accept-consent";
import { bootApp, memoryStorage, problem, revocableSession } from "../test/app";
import { actingAs } from "./acting-as";
import { createAppQueryClient } from "./query-client";

const mock = setupMockServer();
beforeAll(() => mock.listen());
afterEach(() => mock.reset());
afterAll(() => mock.close());

describe("actingAs", () => {
  function client() {
    let identity = 0;
    let release!: (token: string) => void;
    const token = new Promise<string>((resolve) => (release = resolve));
    const fetch = vi.fn<(request: Request) => Promise<Response>>(
      async () => Response.json({}, { status: 200 }), // the body isn't read
    );
    const api = createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => token, fetch });
    const as = actingAs({ getSnapshot: () => ({ identity }) }, 0);
    const request = unwrap(api.GET("/wallet", { middleware: as.middleware }));
    return { as, fetch, request, release, handOver: () => (identity = 1) };
  }

  it("the same identity: sent, with its token", async () => {
    const { as, fetch, request, release } = client();
    release("token-of-0");
    await request;
    expect(fetch.mock.calls[0]![0].headers.get("Authorization")).toBe("Bearer token-of-0");
    expect(as.current()).toBe(true);
  });

  it("the identity moved while the request waited for its token: nothing is sent, and nothing retries it", async () => {
    const { as, fetch, request, release, handOver } = client();
    const failed = request.catch((error: unknown) => error);
    handOver();
    release("token-of-1");
    const error = await failed;
    expect(fetch).not.toHaveBeenCalled();
    expect(as.current()).toBe(false);
    expect(toProblem(error).code).toBe("UNKNOWN"); // an earlier attempt may have acted: never "refused"
    expect(shouldRetryMutation(0, error)).toBe(false);
    expect(shouldRetryRateLimited(0, error)).toBe(false);
  });
});

type App = ReturnType<typeof bootApp>;

/** One of the app's write hooks, signed in, and a way to hand over. */
async function open<T>(
  useHook: (app: App) => T,
  {
    consented = true,
    delay,
    answer,
  }: {
    consented?: boolean;
    delay?: (path: string) => Promise<void> | undefined;
    answer?: (path: string) => Response | undefined;
  } = {},
) {
  if (!consented) mock.db.me.consentVersion = null;
  const revocable = revocableSession(mock);
  // Mocked (F26a): Get started's hide is a field drop-backend hasn't built yet (B22), sent to the mock here.
  const app = bootApp({
    answer: (path) => answer?.(path) ?? revocable.answer(path),
    delay,
    mocked: true,
  });
  await act(() => app.session.start());
  const client = createAppQueryClient(app.session);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const { result } = renderHook(() => useHook(app), { wrapper });
  const handOver = async () => {
    await act(() => revocable.handOver(app));
    await waitFor(() => expect(app.session.getSnapshot().identity).toBe(1));
  };
  return { app, client, result, handOver };
}

const useJoinTap = (app: App) => {
  const { join: tap } = useJoin(FIXTURE_IDS.lgTv, {
    api: app.api,
    session: app.session,
    keys: createJoinKeys(() => app.storage),
  });
  return () => tap();
};
const useHideTap = (app: App) => useHideChecklist({ api: app.api, session: app.session }).hide;
const useSmsTap = (app: App) => {
  const { set } = useSmsReminders({ api: app.api, session: app.session });
  return () => set(true);
};
// Me's two switches (F30a; review SEC1): each write as the identity that tapped.
const usePhoneTap = (app: App) => {
  const { save } = useSavePreference("showMaskedPhone", { api: app.api, session: app.session });
  return () => save(true);
};
const useAlertsTap = (app: App) => {
  const { save } = useSavePreference("newDropAlerts", { api: app.api, session: app.session });
  return () => save(true);
};
const useConsentTap = (app: App) => {
  const { accept } = useAcceptConsent({ api: app.api, session: app.session });
  return () => accept(true);
};
const useLocaleTap = (app: App) => {
  const { changeLocale } = useChangeLocale({
    api: app.api,
    session: app.session,
    store: createLocaleStore(() => memoryStorage()),
  });
  return () => changeLocale("en");
};

describe("every write hook", () => {
  it.each([
    ["join", useJoinTap, `/drops/${FIXTURE_IDS.lgTv}/registrations`, true],
    ["hide Get started", useHideTap, "/me/preferences", true],
    ["SMS reminders", useSmsTap, "/me/preferences", true],
    ["consent", useConsentTap, "/me/consent", false],
    ["language", useLocaleTap, "/me/preferences", true],
    ["Show my phone", usePhoneTap, "/me/preferences", true],
    ["Drop alerts", useAlertsTap, "/me/preferences", true],
  ] as const)(
    "%s: a tap on the previous identity's screen sends nothing",
    async (_, useTap, path, consented) => {
      const { app, client, result, handOver } = await open<() => void>(useTap, { consented });
      const tapOnOldScreen = result.current;
      await handOver();
      act(() => tapOnOldScreen());
      await waitFor(() => expect(client.getMutationCache().getAll()).toHaveLength(1));
      await waitFor(() => expect(client.isMutating()).toBe(0));
      expect(app.sent.filter((request) => request.path === path)).toEqual([]);
    },
  );

  it.each([
    ["hide Get started", useHideTap],
    ["SMS reminders", useSmsTap],
    ["Show my phone", usePhoneTap],
    ["Drop alerts", useAlertsTap],
  ] as const)(
    "%s: a resend after a 429 never goes out for the next identity",
    async (_, useTap) => {
      mock.use("preferences:RATE_LIMITED", { once: true, retryAfterS: 1 });
      const { app, client, result, handOver } = await open<() => void>(useTap);
      act(() => result.current());
      const patches = () => app.sent.filter((request) => request.path === "/me/preferences");
      await waitFor(() => expect(patches()).toHaveLength(1));
      await handOver();
      await waitFor(() => expect(client.isMutating()).toBe(0), { timeout: 3000 });
      expect(patches().map((request) => request.authorization)).toEqual(["Bearer mock-access-1"]);
    },
  );

  it("consent: a 204 that lands after a hand-over doesn't mark the next identity consented", async () => {
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    const { app, client, result, handOver } = await open<() => void>(useConsentTap, {
      consented: false,
      delay: (path) => (path === "/me/consent" ? held : undefined),
    });
    act(() => result.current());
    await waitFor(() => expect(app.sent.map((r) => r.path)).toContain("/me/consent"));
    await handOver();
    expect(app.session.getSnapshot().consentRequired).toBe(true);
    release();
    await waitFor(() => expect(client.isMutating()).toBe(0));
    expect(mock.log.find((entry) => entry.op === "POST /me/consent")?.status).toBe(204);
    expect(app.session.getSnapshot().consentRequired).toBe(true);
  });

  /** A write held on the wire, with the answer the test gives it. */
  function late(path: string, answer?: () => Response | undefined) {
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    return {
      release: () => release(),
      options: {
        delay: (asked: string) => (asked === path ? held : undefined),
        answer: (asked: string) => (asked === path ? answer?.() : undefined),
      },
    };
  }

  it("a CONSENT_REQUIRED that lands after a hand-over doesn't send the next identity to A1", async () => {
    const path = `/drops/${FIXTURE_IDS.lgTv}/registrations`;
    const { release, options } = late(path, () => problem(403, "CONSENT_REQUIRED"));
    const { app, client, result, handOver } = await open<() => void>(useJoinTap, options);
    act(() => result.current());
    await waitFor(() => expect(app.sent.map((r) => r.path)).toContain(path));
    await handOver();
    release();
    await waitFor(() => expect(client.isMutating()).toBe(0));
    expect(app.session.getSnapshot().consentRequired).toBe(false);
  });

  it.each([
    // The server answers Amharic to the request for English: only a callback that ran could put it on screen.
    [
      "200",
      (): Response | undefined =>
        Response.json({
          locale: "am",
          showMaskedPhone: false,
          remindersEnabled: true,
          smsReminders: true,
          newDropAlerts: false,
        }),
    ],
    ["401", () => problem(401, "UNAUTHENTICATED")],
  ] as const)(
    "language: a %s that lands after a hand-over changes nothing on the next identity's screen",
    async (_, answer) => {
      const { release, options } = late("/me/preferences", answer);
      const store = createLocaleStore(() => memoryStorage());
      store.setLocale("am");
      const failed = vi.fn();
      const useTap = (app: App) => {
        const { changeLocale } = useChangeLocale({ api: app.api, session: app.session, store });
        return () => changeLocale("en", { onError: failed });
      };
      const { app, client, result, handOver } = await open<() => void>(useTap, options);
      act(() => result.current());
      // The tapper's screen changed at once (F30a); the save is on its way.
      expect(store.getLocale()).toBe("en");
      await waitFor(() => expect(app.sent.map((r) => r.path)).toContain("/me/preferences"));
      await handOver();
      release();
      await waitFor(() => expect(client.isMutating()).toBe(0));
      await act(() => new Promise<void>((resolve) => setTimeout(resolve, 0))); // the per-call callback
      // Neither the answer's locale nor the failure reaches the next identity (in the app, LocaleSync then puts that
      // identity's own saved language on screen from its /me).
      expect(store.getLocale()).toBe("en");
      expect(failed).not.toHaveBeenCalled();
    },
  );
});
