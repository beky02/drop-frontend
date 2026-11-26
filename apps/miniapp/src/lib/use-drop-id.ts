"use client";

// The drop a page is for, from its URL (F21c). Every drop page gets its drop here, except the V1 waiting room and
// live room until F23. F25 teaches it `?code=` (`GET /drops/by-code/{code}`); until then a `?code=` is not available.
import { useSearchParams } from "next/navigation";
import { readDropRef } from "./links";

export type DropFromUrl =
  /** No `?id=` and no `?code=`: the page's own "no drop" view (V1 Fairness: its general page). */
  | { kind: "none" }
  /** A drop id. */
  | { kind: "id"; id: string }
  /** An `?id=` that isn't a drop id, or a `?code=` (until F25): the page's "not available" state. */
  | { kind: "unavailable" };

export function dropFromParams(params: Pick<URLSearchParams, "get">): DropFromUrl {
  const ref = readDropRef(params);
  if (ref) return { kind: "id", id: ref.id };
  return params.get("id") === null && params.get("code") === null
    ? { kind: "none" }
    : { kind: "unavailable" };
}

/**
 * The page's drop. Reads `useSearchParams()`: call it inside the page's `<Suspense>` (static export). A new object on
 * each render: depend on `drop.kind` and `drop.id`, not on the object.
 */
export function useDropId(): DropFromUrl {
  return dropFromParams(useSearchParams());
}

/**
 * The V1 screens' string, until they're deleted (F36): the drop id; `null` for no drop; `""` for one that isn't
 * available, which every V1 screen already reads as "not available" (a non-UUID string).
 */
export function useV1DropId(): string | null {
  const drop = useDropId();
  return drop.kind === "id" ? drop.id : drop.kind === "none" ? null : "";
}
