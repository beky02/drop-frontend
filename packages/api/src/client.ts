// The one typed client for the DROP API (ADR-F02): paths, params, bodies and responses come from the
// generated contract types. Every request goes through it; no hand-written fetch or DTOs.
import createClient, { defaultPathSerializer, type Client, type Middleware } from "openapi-fetch";
import { notImplementedGate } from "./implemented";
import { ApiError } from "./problem";
import type { paths } from "./schema";

export type ApiClient = Client<paths>;

type Token = string | null | undefined;

export interface ApiClientOptions {
  /** e.g. `https://api.drop.et/v1` (the contract's `servers`). */
  baseUrl: string;
  /** The current access token, read on every request; none → no Authorization header (signed-out reads). */
  getToken: () => Token | Promise<Token>;
  /** Defaults to the global fetch, looked up per request (so MSW's Node interceptor always sees it). */
  fetch?: (request: Request) => Promise<Response>;
  /**
   * Awaited before every request (before the token is read): in mock mode, the MSW worker starting, so no request
   * leaves before it can be answered. If it rejects, the request isn't sent and fails as UNKNOWN with its cause.
   */
  ready?: () => Promise<void>;
  /**
   * Live mode (F23): refuse, before sending, what the real server hasn't built (`implemented.ts`). Mock mode leaves it
   * off: the mocks answer every operation.
   */
  gateUnimplemented?: boolean;
}

/**
 * A request as a spectator (F02e): no Authorization header, whatever the session holds. Pass it as a request's
 * `middleware`; it runs after the client's own, which has set the token. Internal to the package: only a query
 * factory whose key says `signedIn: false` uses it (`queries/<area>.ts`), so the key and the header always agree. The contract calls a request anonymous by
 * the header it lacks (`GET /drops`, `GET /drops/{dropId}`: "requests without an Authorization header"), so an
 * answer cached for spectators is never one user's.
 */
export const asSpectator: Middleware = {
  onRequest({ request }) {
    request.headers.delete("Authorization");
    return request;
  },
};

/** A path param must stay one segment: `..`, `.` or empty would send the request to another endpoint. */
function safePathSerializer(pathname: string, pathParams: Record<string, unknown>) {
  for (const [name, value] of Object.entries(pathParams ?? {})) {
    if (value === "" || value === "." || value === "..") {
      throw new Error(
        `Refused path param ${name}=${JSON.stringify(value)}: it would leave ${pathname}.`,
      );
    }
  }
  return defaultPathSerializer(pathname, pathParams);
}

export function createApiClient({
  baseUrl,
  getToken,
  fetch,
  ready,
  gateUnimplemented = false,
}: ApiClientOptions): ApiClient {
  const send = fetch ?? ((request: Request) => globalThis.fetch(request));
  const api = baseUrl.replace(/\/+$/, "");
  const isApi = (url: string) =>
    url === api || url.startsWith(`${api}/`) || url.startsWith(`${api}?`);

  const client = createClient<paths>({
    baseUrl,
    pathSerializer: safePathSerializer,
    // Only fetch itself failing is NETWORK: no usable answer, so the outcome is unknown.
    fetch: async (request) => {
      try {
        return await send(request);
      } catch (cause) {
        throw new ApiError({ code: "NETWORK" }, { cause });
      }
    },
  });
  // First: a refused request waits for nothing (no mock start, no token, no refresh) before it fails.
  if (gateUnimplemented) client.use(notImplementedGate);
  client.use({
    async onRequest({ request }) {
      await ready?.();
      // The session token goes to the DROP API only, never to a per-request baseUrl.
      if (!isApi(request.url)) return request;
      const token = await getToken();
      if (token) request.headers.set("Authorization", `Bearer ${token}`);
      return request;
    },
  });
  return client;
}
