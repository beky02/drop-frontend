import { Suspense } from "react";
import type { RoutePath } from "../routes";
import { IdPlaceholder } from "./IdPlaceholder";
import { RoutePlaceholder } from "./RoutePlaceholder";

/**
 * A route that takes `?id=`. Static export can't know the id at build time, so `useSearchParams`
 * suspends there; the fallback is what the exported HTML shows until the JS runs — the screen itself,
 * never a blank page. The one place F04 swaps in the G1 skeleton for every id route.
 */
export function IdRoute({ path }: { path: RoutePath }) {
  return (
    <Suspense fallback={<RoutePlaceholder path={path} />}>
      <IdPlaceholder path={path} />
    </Suspense>
  );
}
