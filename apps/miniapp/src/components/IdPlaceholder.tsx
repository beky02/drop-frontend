"use client";

import { useSearchParams } from "next/navigation";
import type { RoutePath } from "../routes";
import { RoutePlaceholder } from "./RoutePlaceholder";

/**
 * Placeholder for a route that takes `?id=`. Static export has no dynamic segments, so the id is read
 * on the client; the page wraps this in <Suspense> as Next requires for useSearchParams.
 */
export function IdPlaceholder({ path }: { path: RoutePath }) {
  const id = useSearchParams().get("id");
  return <RoutePlaceholder path={path} id={id} />;
}
