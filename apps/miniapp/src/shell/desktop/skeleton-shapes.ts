// The desktop skeletons' shape classes (F98), apart from the slow note (skeleton-parts.tsx) since F102: the shell's
// neutral bar is in every route's first load and needs only these strings, not the note's hook, timer and copy. Plain
// strings, no client code: a module any skeleton can import.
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
