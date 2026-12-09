// The `public` area's reads (`/public…`, F22a's path rule): the published fairness hashes and a drop's log as a file.
import { queryOptions } from "@tanstack/react-query";
import { asSpectator, type ApiClient } from "../client";
import { toProblem, unwrap } from "../problem";
import type { paths } from "../schema";
import type { QueryPart } from "./keys";

const keys = {
  /** `GET /public/hash/daily/{date}` (F4, F10b): public, read without a token. */
  dailyRoot: (date: string) => ["dailyRoot", date, false] as const,
};

/** `public`'s part of `queryKeys` (keys.ts composes it; features read `queryKeys`). Every read is public. */
export const publicPart = { keys, spectatorRoots: ["dailyRoot"] } satisfies QueryPart;

/** A published day's root (`GET /public/hash/daily/{date}` 200): the contract has it inline, so it is named here. */
export type DailyRoot =
  paths["/public/hash/daily/{date}"]["get"]["responses"][200]["content"]["application/json"];

/**
 * F4's daily root (`GET /public/hash/daily/{date}`, F10b) for an Africa/Addis_Ababa `YYYY-MM-DD` day. `null`: that day
 * isn't published yet (404, from 00:05 Addis the next day). Once published a root never changes, so it stays fresh; a
 * `null` is asked again on the next mount or focus. Public: never sends a token.
 */
export function dailyRootQuery(api: ApiClient, date: string) {
  return queryOptions({
    queryKey: keys.dailyRoot(date),
    // Before `staleTime`: both take an argument, and TypeScript infers the data's type from the first one it reads.
    queryFn: ({ signal }) =>
      unwrap(
        api.GET("/public/hash/daily/{date}", {
          params: { path: { date } },
          middleware: [asSpectator],
          signal,
        }),
      ).catch((error: unknown) => {
        if (toProblem(error).code === "NOT_FOUND") return null;
        throw error;
      }),
    staleTime: (query) => (query.state.data ? Infinity : 0),
  });
}

/**
 * A finished drop's whole bid log as its CSV (`GET /public/drops/{dropId}/log.csv`; F103's Download CSV): the file's
 * text, read when the user asks for it and never cached (a file to save, not state). 409 `INVALID_STATE` before the drop
 * ends. Public: never sends a token.
 */
export function readLogCsv(api: ApiClient, dropId: string, signal?: AbortSignal): Promise<string> {
  return unwrap(
    api.GET("/public/drops/{dropId}/log.csv", {
      params: { path: { dropId } },
      parseAs: "text",
      middleware: [asSpectator],
      signal,
    }),
  );
}
