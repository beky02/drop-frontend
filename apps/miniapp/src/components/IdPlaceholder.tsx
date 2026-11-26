"use client";

import type { DropPath } from "../lib/links";
import { useDropId } from "../lib/use-drop-id";
import { RoutePlaceholder } from "./RoutePlaceholder";

/**
 * Placeholder for a route that shows one drop. Static export has no dynamic segments, so the drop is read on the
 * client with `useDropId()` (F21c); the page wraps this in <Suspense> as Next requires for useSearchParams. It shows
 * the drop id it read, and nothing for an `?id=` that isn't one.
 */
export function IdPlaceholder({ path }: { path: DropPath }) {
  const drop = useDropId();
  return <RoutePlaceholder path={path} id={drop.kind === "id" ? drop.id : null} />;
}
