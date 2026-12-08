"use client";

// The desktop skeletons' shared parts (F98): the shapes' classes and the slow note, for the shell's neutral bar and each
// desktop page's skeleton (Home, All drops, the drop page). In the first load: the exported HTML draws them from 1024 px.
import { useT } from "@drop/i18n";
import { useSlow } from "../../features/home/use-slow";
import styles from "./skeleton.module.css";

/** A grey bar: the pulse only under motion-safe (no shimmer under reduced motion: G1). */
export const SHAPE = `${styles.shape} bg-line-soft motion-safe:animate-pulse`;
/** A grey well (a picture's or a stage's place): the darker grey, as the kit's G1 card. */
export const WELL = `${styles.shape} bg-line motion-safe:animate-pulse`;
/** A white card around shapes. */
export const CARD = styles.card;
/** The pages' content box (1,200 px at most, 48 px each side under 1280). */
export const WRAP = styles.wrap;
/** The page under a skeleton. */
export const PAGE = styles.page;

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
