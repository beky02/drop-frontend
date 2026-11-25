import { safePhoto } from "../photo";

type ProductRowProps = {
  /** The product photo (`Product.image`); decorative — the name is next to it. */
  imageUrl: string;
  /** The product's name (`Product.name`). */
  name: string;
  /** The line under it ("Winner takes it home · entry paid"), from the caller. */
  sub: string;
};

/**
 * The live room's product row (design-spec §5, 72 px): a small photo, the product's name and one line under it. Only
 * an https (or inline data) photo loads, with no referrer; otherwise the well stays empty.
 */
export function ProductRow({ imageUrl, name, sub }: ProductRowProps) {
  const photo = safePhoto(imageUrl);
  return (
    <div className="flex min-h-18 items-center gap-3 rounded-card bg-white px-3 py-2">
      <span className="size-14 shrink-0 overflow-hidden rounded-chip bg-surface">
        {photo ? (
          <img
            src={photo}
            alt=""
            decoding="async"
            referrerPolicy="no-referrer"
            className="size-full object-cover"
          />
        ) : null}
      </span>
      <span className="min-w-0 break-words">
        <span className="block text-body font-bold text-indigo">{name}</span>
        <span className="block text-small text-v1-secondary">{sub}</span>
      </span>
    </div>
  );
}
