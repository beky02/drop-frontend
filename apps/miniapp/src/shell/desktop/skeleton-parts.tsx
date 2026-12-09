"use client";

// The desktop skeletons' slow note (F98), for the skeletons of Home, All drops and the drop page. In those pages' first
// loads: the exported HTML draws them from 1024 px. The shapes' classes are in skeleton-shapes.ts since F102: import them
// from there, so a skeleton without the note (the shell's bar, Winners') doesn't bring its hook, timer and copy along.
import { useT } from "@drop/i18n";
import { useSlow } from "../../features/home/use-slow";
import styles from "./skeleton.module.css";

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
