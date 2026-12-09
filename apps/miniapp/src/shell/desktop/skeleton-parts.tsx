"use client";

// The desktop skeletons' shared parts (F98): the shapes' classes and the slow note, for each desktop page's skeleton
// (Home, All drops, the drop page). In those pages' first loads: the exported HTML draws them from 1024 px. The shell's
// neutral bar imports the shapes from skeleton-shapes.ts, so routes without a page skeleton don't carry the note (F102).
import { useT } from "@drop/i18n";
import { useSlow } from "../../features/home/use-slow";
import styles from "./skeleton.module.css";

export { CARD, PAGE, SHAPE, WELL, WRAP } from "./skeleton-shapes";

/**
 * The slow-network note (G1's, `states.loadingSlow`) at the right end of a heading row, where it moves nothing (plan D8).
 * A polite live region, mounted empty so its line is announced when it comes (States' pattern); keep it outside the
 * `aria-busy` shapes. `slow` from the loading the page waits on; without it, 3 s after this note mounted (a chunk's
 * holding).
 */
export function SlowNote({ slow }: { slow?: boolean }) {
  const states = useT("states");
  const own = useSlow(slow === undefined);
  return (
    <p role="status" data-slow-note="" className={styles.slow}>
      {(slow ?? own) ? states("loadingSlow") : ""}
    </p>
  );
}
