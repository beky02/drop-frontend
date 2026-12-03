import { TagChip } from "../chip/Chip";
import { safePhoto } from "../photo";
import { Photo } from "./Photo";

type ProductPhotoProps = {
  /** The product photo (`Product.image`). Decorative: the page's heading names the product. */
  imageUrl: string;
  /** The yellow "Winner takes it home" tag (design-spec §2: its one use). */
  tag?: boolean;
};

/**
 * A3's image well (design-spec §4): the product photo, loaded at once (the page's largest paint), with the tag in its
 * corner. Only an https (or inline data) photo loads, with no referrer; otherwise the well stays empty.
 */
export function ProductPhoto({ imageUrl, tag = false }: ProductPhotoProps) {
  const photo = safePhoto(imageUrl);
  return (
    <div className="relative aspect-[4/3] overflow-hidden rounded-lg bg-stage">
      {photo ? (
        <Photo
          src={photo}
          alt=""
          loading="eager"
          fetchPriority="high"
          decoding="async"
          referrerPolicy="no-referrer"
          className="size-full object-cover"
        />
      ) : null}
      {tag ? (
        <span className="absolute top-3 left-3">
          <TagChip />
        </span>
      ) : null}
    </div>
  );
}
