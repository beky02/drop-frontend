import { cx } from "../../cx";
import { UserIcon } from "../icons";

/** The avatar palette (tokens.css): each colour with its initial's colour, white on avatar-2 and avatar-4 at 4.5:1. */
export const AVATAR_PALETTE = [
  "bg-avatar-1 text-avatar-1-fg",
  "bg-avatar-2 text-avatar-2-fg",
  "bg-avatar-3 text-avatar-3-fg",
  "bg-avatar-4 text-avatar-4-fg",
] as const;

/**
 * A nickname's palette colour: a stable hash (FNV-1a over its UTF-16 code units, then a 32-bit finaliser so the low
 * bits mix) into {@link AVATAR_PALETTE}. The same nickname always gets the same colour, on every screen and device.
 */
export function avatarColour(nickname: string): (typeof AVATAR_PALETTE)[number] {
  let hash = 2166136261;
  for (let i = 0; i < nickname.length; i++) {
    hash ^= nickname.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 2246822507);
  hash ^= hash >>> 13;
  hash = Math.imul(hash, 3266489909);
  hash ^= hash >>> 16;
  return AVATAR_PALETTE[(hash >>> 0) % AVATAR_PALETTE.length]!;
}

let graphemes: Intl.Segmenter | null | undefined;

/** The first character as the eye reads it (one grapheme: an Ethiopic syllable, an accented letter), uppercased. */
export function avatarInitial(nickname: string): string {
  const name = nickname.trim();
  if (!name) return "";
  // Older WebViews have no Intl.Segmenter: one code point then (whole for Ethiopic, which needs no combining marks).
  graphemes ??=
    typeof Intl.Segmenter === "function"
      ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
      : null;
  const first = graphemes ? graphemes.segment(name).containing(0)?.segment : Array.from(name)[0];
  return (first ?? "").toUpperCase();
}

const SIZES = {
  sm: "size-7 text-caption",
  md: "size-8 text-body-s",
  lg: "size-10 text-v2-body",
} as const;

type AvatarProps = {
  nickname: string;
  /** 28, 32 or 40 px (the boards' feed, list and leader avatars). */
  size?: keyof typeof SIZES;
  /**
   * Decorative by default: the nickname is printed beside it. `false` when it stands alone, so it is named by the
   * nickname.
   */
  decorative?: boolean;
};

/** A player's initial on a palette colour hashed from the nickname (05-design-system §4 "Avatar"). */
export function Avatar({ nickname, size = "md", decorative = true }: AvatarProps) {
  const initial = avatarInitial(nickname);
  return (
    <span
      {...(decorative ? { "aria-hidden": true } : { role: "img", "aria-label": nickname })}
      className={cx(
        "flex shrink-0 items-center justify-center rounded-pill font-bold",
        SIZES[size],
        avatarColour(nickname),
      )}
    >
      {initial || <UserIcon className="size-1/2" />}
    </span>
  );
}
