// Test helpers for Detail and the join flow (F04b), never imported by app code: `/drop?code=` as the app mounts it —
// the app's QueryClient, I18nProvider, its hand-over rule, LocaleSync and SessionGate — against the shared mock API.
// The copy as the app loads it (F21d, ./copy.tsx): `/drop`'s set, strict.
import { FIXTURE_IDS } from "@drop/api/mocks";
import { I18nProvider, createLocaleStore, type Locale } from "@drop/i18n";
import type { TelebirrBridge } from "@drop/telebirr";
import { QueryClientProvider } from "@tanstack/react-query";
import { act, render } from "@testing-library/react";
import { Fragment, StrictMode } from "react";
import { DetailRoute } from "../features/drop/detail-screen";
import { createJoinKeys } from "../features/join/join-key";
import { createPendingTopups } from "../features/topup/pending-topup";
import { LocaleSync } from "../features/locale/locale-sync";
import { messages as detail } from "@drop/i18n/messages/detail";
import { messages as home } from "@drop/i18n/messages/home";
import { messages as join } from "@drop/i18n/messages/join";
import { messages as live } from "@drop/i18n/messages/live";
import { messages as topup } from "@drop/i18n/messages/topup";

/**
 * V1 Detail's copy, as `/drop` loaded it before F27b: the V1 screen stays (unrouted) as the host of the top-up and
 * join tests until F04g (the PM's call, 27 Nov 2026), so it mounts with its own set, not V2's page.
 */
const V1_DETAIL_COPY = { detail, home, join, live, topup };
import { createAppQueryClient } from "../lib/query-client";
import { SessionGate } from "../lib/session-gate";
import { bootApp, memoryStorage } from "./app";
import { PageCopy, rootCopy } from "./copy";
import { ForgetPreviousUser } from "./providers";

export interface DetailOptions {
  locale?: Locale;
  /** Shorter top-up polling (the app: 1 s × 60). */
  pollMs?: number;
  pollLimit?: number;
  /** Shorter waits for the server (the app: a minute). */
  maxWaitMs?: number;
  /** Instead of `boot.bridge` at once: only the top-up's load, not the sign-in's. */
  loadBridge?: () => Promise<TelebirrBridge>;
  /** Under React's StrictMode, as `next dev` mounts it: every effect runs twice. */
  strict?: boolean;
}

/** One page load of Detail (the caller sets `?code=` in its next/navigation mock first). */
export async function renderDetail(
  boot: Parameters<typeof bootApp>[0] = {},
  {
    locale = "en",
    pollMs = 5,
    pollLimit = 60,
    maxWaitMs,
    loadBridge,
    strict = false,
  }: DetailOptions = {},
) {
  const storage = boot.storage ?? memoryStorage();
  const app = bootApp({ ...boot, storage });
  const store = createLocaleStore(() => memoryStorage());
  store.setLocale(locale);
  const client = createAppQueryClient(app.session);
  // The app retries a read that got no answer twice, with a back-off; here at once, so G3 shows without waiting.
  client.setQueryDefaults(["drop"], { retryDelay: 0 });
  client.setQueryDefaults(["wallet"], { retryDelay: 0 });
  const keys = createJoinKeys(() => storage);
  const topups = createPendingTopups(() => storage);
  const Mode = strict ? StrictMode : Fragment;
  const tree = (shown: boolean) => (
    <Mode>
      <QueryClientProvider client={client}>
        <I18nProvider {...rootCopy(V1_DETAIL_COPY)} store={store}>
          <ForgetPreviousUser client={client} session={app.session}>
            <LocaleSync api={app.api} session={app.session} store={store} />
            <SessionGate session={app.session}>
              {shown && (
                <PageCopy copy={V1_DETAIL_COPY}>
                  <DetailRoute
                    api={app.api}
                    session={app.session}
                    keys={keys}
                    topups={topups}
                    loadBridge={loadBridge ?? (async () => app.bridge)}
                    pollMs={pollMs}
                    pollLimit={pollLimit}
                    maxWaitMs={maxWaitMs}
                  />
                </PageCopy>
              )}
            </SessionGate>
          </ForgetPreviousUser>
        </I18nProvider>
      </QueryClientProvider>
    </Mode>
  );
  const view = render(tree(true));
  /** The app navigates away from the page, and back to it: the same QueryClient and session. */
  const leave = () => view.rerender(tree(false));
  const back = () => view.rerender(tree(true));
  await act(() => app.session.start());
  // `keys` and `topups`: the fixture user's. `allKeys`: every owner's.
  const user = FIXTURE_IDS.user;
  return {
    ...app,
    client,
    keys: keys.of(user),
    allKeys: keys,
    topups: topups.of(user),
    view,
    leave,
    back,
  };
}
