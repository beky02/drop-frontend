// Test helpers for the mini-app (never imported by app code, so never shipped): the app as it boots in one page
// load, against the shared mock API (F02b).
import { MOCK_BASE_URL } from "@drop/api";
import type { TelebirrBridge } from "@drop/telebirr";
import { createMockTelebirr } from "@drop/telebirr/mock";
import { createAppApi } from "../lib/api";

/** sessionStorage for one "tab": a reload is a new app on the same storage. */
export function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (index) => [...data.keys()][index] ?? null,
    removeItem: (key) => void data.delete(key),
    setItem: (key, value) => void data.set(key, String(value)),
  };
}

export interface Sent {
  path: string;
  authorization: string | null;
  body: string;
}

/** The app as it boots in one page load: the API client, its session and every request it sent. */
export function bootApp({
  bridge = createMockTelebirr(),
  storage = memoryStorage(),
  delay,
}: {
  bridge?: TelebirrBridge;
  storage?: Storage;
  /** Hold a request (by path) until the promise resolves, after its token was set. */
  delay?: (path: string) => Promise<void> | undefined;
} = {}) {
  const sent: Sent[] = [];
  const send = async (request: Request) => {
    const path = new URL(request.url).pathname.replace("/v1", "");
    sent.push({
      path,
      authorization: request.headers.get("Authorization"),
      body: await request.clone().text(),
    });
    await delay?.(path);
    return globalThis.fetch(request);
  };
  const app = createAppApi({
    baseUrl: MOCK_BASE_URL,
    loadBridge: async () => bridge,
    storage: () => storage,
    send,
  });
  return { ...app, bridge, storage, sent };
}
