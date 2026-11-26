import { safePhoto } from "../photo";

type WinnerRowProps = {
  /** The winner's pseudonymous handle (`DropSummary.winnerHandle`): never a phone number (CLAUDE.md rule 9). */
  handle: string;
  /** What they took home (`DropSummary.product.name`). */
  productName: string;
  /** The product photo (`DropSummary.product.image`). Decorative: the name says what it is. */
  imageUrl: string;
};

/**
 * One of Home's recent winners (PRD S1): the product photo, the handle, the product. An `<li>` — put it in a `<ul>`
 * under the strip's heading. No phone line, no amount: a winner is a handle and a product.
 */
export function WinnerRow({ handle, productName, imageUrl }: WinnerRowProps) {
  const photo = safePhoto(imageUrl);
  return (
    <li className="flex items-center gap-3 py-2">
      <span className="size-12 shrink-0 overflow-hidden rounded-chip bg-surface">
        {photo ? (
          <img
            src={photo}
            alt=""
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            className="size-full object-cover"
          />
        ) : null}
      </span>
      <span className="min-w-0 break-words">
        <span className="block text-body font-bold text-indigo">{handle}</span>
        <span className="block text-small text-v1-secondary">{productName}</span>
      </span>
    </li>
  );
}
