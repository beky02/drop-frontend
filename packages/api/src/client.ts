// The one typed client for the DROP API (ADR-F02): paths, params, bodies and responses come from the
// generated contract types. Every request goes through it; no hand-written fetch or DTOs.
import createClient, { type Client } from "openapi-fetch";
import type { paths } from "./schema";

export type ApiClient = Client<paths>;

type Token = string | null | undefined;

export interface ApiClientOptions {
  /** e.g. `https://api.drop.et/v1` (the contract's `servers`). */
  baseUrl: string;
  /** The current access token, read on every request; none → no Authorization header (spectators). */
  getToken: () => Token | Promise<Token>;
  /** Defaults to the global fetch, looked up per request (so MSW's Node interceptor always sees it). */
  fetch?: (request: Request) => Promise<Response>;
}

export function createApiClient({ baseUrl, getToken, fetch }: ApiClientOptions): ApiClient {
  const client = createClient<paths>({
    baseUrl,
    fetch: fetch ?? ((request) => globalThis.fetch(request)),
  });
  client.use({
    async onRequest({ request }) {
      const token = await getToken();
      if (token) request.headers.set("Authorization", `Bearer ${token}`);
      return request;
    },
  });
  return client;
}
