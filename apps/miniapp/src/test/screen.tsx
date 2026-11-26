import type { ApiClient } from "@drop/api";
import { I18nProvider, createLocaleStore, type Locale } from "@drop/i18n";
import { ALL_NAMESPACES } from "@drop/i18n/testing";
import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import { act, render } from "@testing-library/react";
import type { ReactNode } from "react";
import { createAppQueryClient } from "../lib/query-client";
import type { Session } from "../lib/session";
import { SessionGate } from "../lib/session-gate";
import { bootApp, memoryStorage } from "./app";
import { ForgetPreviousUser } from "./providers";

/**
 * One page load of a screen on the app's real wiring (F10a): the session (signed in through the mock telebirr bridge
 * unless `bridge` says otherwise), the app's QueryClient, SessionGate and the shared mock server the test file set up.
 * Pass `delay` to hold a request by path.
 */
export async function openScreen(
  route: (deps: { api: ApiClient; session: Session }) => ReactNode,
  {
    locale = "en",
    prepare,
    ...options
  }: Parameters<typeof bootApp>[0] & {
    locale?: Locale;
    /** Set query defaults before anything is fetched (e.g. no back-off before a retry). */
    prepare?: (client: QueryClient) => void;
  } = {},
) {
  const app = bootApp(options);
  const store = createLocaleStore(() => memoryStorage());
  store.setLocale(locale);
  const client = createAppQueryClient(app.session);
  prepare?.(client);
  const view = render(
    <QueryClientProvider client={client}>
      <I18nProvider messages={ALL_NAMESPACES} store={store}>
        <ForgetPreviousUser client={client} session={app.session}>
          <SessionGate session={app.session}>
            {route({ api: app.api, session: app.session })}
          </SessionGate>
        </ForgetPreviousUser>
      </I18nProvider>
    </QueryClientProvider>,
  );
  await act(() => app.session.start());
  return { ...app, client, view, store };
}

/**
 * Requests held by path: pass `gate.delay` as `delay`. Requests to a held path wait until `release()`, which lets every
 * waiting one go; later ones wait again until the next `release()` or `unhold(path)`.
 */
export function holdRequests(...held: string[]) {
  let open: () => void = () => {};
  let waiting = new Promise<void>((resolve) => (open = resolve));
  const paths = new Set(held);
  return {
    delay: (path: string) => (paths.has(path) ? waiting : undefined),
    hold: (path: string) => void paths.add(path),
    unhold: (path: string) => void paths.delete(path),
    release() {
      open();
      waiting = new Promise<void>((resolve) => (open = resolve));
    },
  };
}
