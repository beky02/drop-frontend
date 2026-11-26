// The tests every area's queries get (F22b), from the sample rows in `queries/<area>.test.ts`, so a task adding a query
// adds its row in its own area's test only. Each row becomes three tests: its requests read paths of its area, under a
// key root of the area's part (AC3); cancelling the read aborts its request, and so does its last observer leaving
// mid-request (AC2, F04f A5). Test only: it imports the mocks, so nothing outside a test may import it.
import {
  InfiniteQueryObserver,
  QueryClient,
  QueryObserver,
  isCancelledError,
} from "@tanstack/react-query";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createApiClient, type ApiClient } from "../client";
import { MOCK_BASE_URL } from "../constants";
import { areaOf, type Area } from "../mocks/areas/index";
import { setupMockServer } from "../mocks/node";
import type { QueryPart } from "./keys";

/** What a query factory returns, as far as these tests read it. */
interface Read {
  queryKey: readonly unknown[];
  initialPageParam?: unknown;
}

/** One sample call per query the area exports, by its export name: `{ dropQuery: (api) => dropQuery(api, id, true) }`. */
export type Samples = Record<string, (api: ApiClient) => Read>;

/** The first item of every key a part makes. A key function gets placeholders: a root never depends on its inputs. */
export function rootsOf(part: QueryPart): unknown[] {
  return Object.values(part.keys).map(
    (key) => (typeof key === "function" ? key(...(["x", false, "x"] as never[])) : key)[0],
  );
}

/** The area's exports that are query factories (`…Query`). */
export function queriesOf(module: Record<string, unknown>): string[] {
  return Object.entries(module)
    .filter(([name, value]) => typeof value === "function" && name.endsWith("Query"))
    .map(([name]) => name);
}

const isInfinite = (read: Read) => "initialPageParam" in read;

/** `fetchQuery`, or `fetchInfiniteQuery` for a paged read: one fetch, no observer. */
function fetchOnce(client: QueryClient, read: Read): Promise<unknown> {
  return isInfinite(read)
    ? client.fetchInfiniteQuery(read as never)
    : client.fetchQuery(read as never);
}

/** One observer of the read, as a mounted `useQuery` is; returns its unsubscribe. */
function observe(client: QueryClient, read: Read): () => void {
  const observer = isInfinite(read)
    ? new InfiniteQueryObserver(client, read as never)
    : new QueryObserver(client, read as never);
  return observer.subscribe(() => {});
}

/** A network that never answers: it keeps every request it is sent and fails one only when its signal aborts. */
function silentNetwork() {
  const sent: Request[] = [];
  let arrive = () => {};
  const arrived = new Promise<void>((resolve) => {
    arrive = resolve;
  });
  const fetch = (request: Request) => {
    sent.push(request);
    arrive();
    return new Promise<Response>((_, reject) => {
      request.signal.addEventListener(
        "abort",
        () => reject(new DOMException("The read was cancelled.", "AbortError")),
        { once: true },
      );
    });
  };
  const aborted = () => sent.map((request) => request.signal.aborted);
  return { fetch, arrived, aborted };
}

/** The area's tests, one of each per sample row. `module` is the area's file (`import * as drops from "./drops"`). */
export function describeQueries(area: Area, module: Record<string, unknown>, samples: Samples) {
  const part = module[`${area}Part`] as QueryPart;
  const names = Object.keys(samples);

  describe(`the ${area} area's queries`, () => {
    const mock = setupMockServer();
    beforeAll(() => mock.listen());
    afterEach(() => mock.reset());
    afterAll(() => mock.close());

    it("every query the area exports has a sample row here, and no other", () => {
      expect(names.sort()).toEqual(queriesOf(module).sort());
    });

    it.each(names)(
      "%s reads paths of the area, under a key root of the area's part",
      async (name) => {
        const read = samples[name]!(
          createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => "t" }),
        );
        await fetchOnce(new QueryClient(), read);
        const paths = mock.log.map((entry) => entry.op.slice(entry.op.indexOf(" ") + 1));
        expect(paths.length).toBeGreaterThan(0);
        expect(paths.map((path) => [path, areaOf(path)])).toEqual(
          paths.map((path) => [path, area]),
        );
        expect(rootsOf(part)).toContain(read.queryKey[0]);
      },
    );

    it.each(names)("cancelling %s aborts its request", async (name) => {
      const network = silentNetwork();
      const api = createApiClient({
        baseUrl: MOCK_BASE_URL,
        getToken: () => "t",
        fetch: network.fetch,
      });
      const read = samples[name]!(api);
      const client = new QueryClient();
      const settled = fetchOnce(client, read).catch((error: unknown) => error);
      await network.arrived;
      expect(network.aborted()).toEqual([false]);
      await client.cancelQueries({ queryKey: read.queryKey });
      expect(network.aborted()).toEqual([true]);
      expect(isCancelledError(await settled)).toBe(true);
    });

    it.each(names)("the last observer of %s leaving mid-request aborts it", async (name) => {
      const network = silentNetwork();
      const api = createApiClient({
        baseUrl: MOCK_BASE_URL,
        getToken: () => "t",
        fetch: network.fetch,
      });
      const read = samples[name]!(api);
      const unsubscribe = observe(new QueryClient(), read);
      await network.arrived;
      expect(network.aborted()).toEqual([false]);
      unsubscribe();
      expect(network.aborted()).toEqual([true]);
    });
  });
}
