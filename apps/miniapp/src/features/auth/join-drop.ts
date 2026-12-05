"use client";

// The drop the sheet's join heading names (F79 §2: "Sign in to join" + picture, product, when, fee): from what the app
// already read — the drop's by-code answer, its own read, or a row of a drop list — and only when none has it, one
// `GET /drops/by-code/{code}` (B31's shared answer, without a token).
import {
  dropByCodeQuery,
  normalizeDropCode,
  queryKeys,
  type ApiClient,
  type Schemas,
} from "@drop/api";
import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useMemo } from "react";

/** What the heading shows of the drop. */
export type JoinDrop = Pick<
  Schemas["DropSummary"],
  "code" | "status" | "startAt" | "entryFeeSantim" | "product"
>;

const isDrop = (value: unknown): value is JoinDrop =>
  value !== null &&
  typeof value === "object" &&
  typeof (value as JoinDrop).code === "string" &&
  typeof (value as JoinDrop).entryFeeSantim === "number" &&
  typeof (value as JoinDrop).product?.name === "string";

/** The drop by `code` in what the cache holds: the by-code answer, a drop's own read, a drop list's row. */
export function cachedJoinDrop(client: QueryClient, code: string): JoinDrop | null {
  const byCode = client.getQueryData(queryKeys.byCode(code));
  if (isDrop(byCode)) return byCode;
  const same = (drop: unknown) =>
    isDrop(drop) && drop.code !== null && normalizeDropCode(drop.code) === code;
  // Every drop's own read (`queryKeys.drop(id)` and its kin share the root "drop").
  for (const [, data] of client.getQueriesData({ queryKey: ["drop"] })) {
    if (same(data)) return data as JoinDrop;
  }
  for (const [, data] of client.getQueriesData({ queryKey: queryKeys.allDrops })) {
    const pages = (data as { pages?: unknown[] } | undefined)?.pages ?? [data];
    for (const page of pages) {
      const found = ((page as { items?: unknown[] } | undefined)?.items ?? []).find(same);
      if (found) return found as JoinDrop;
    }
  }
  return null;
}

/** The drop for the join heading: the cache's copy, else one read (null while it reads, or when it can't be had). */
export function useJoinDrop(api: ApiClient, code: string | null): JoinDrop | null {
  const client = useQueryClient();
  // Looked up per code, when the heading opens: never copied into the cache (a list row isn't a drop's by-code answer).
  const cached = useMemo(
    () => (code === null ? null : cachedJoinDrop(client, code)),
    [client, code],
  );
  const read = useQuery({
    ...dropByCodeQuery(api, code ?? ""),
    enabled: code !== null && cached === null,
  });
  return cached ?? (isDrop(read.data) ? read.data : null);
}
