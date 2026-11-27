import type { ReactNode } from "react";

type EmptyStateProps = {
  /** A line icon (decorative), drawn at 32 px in a 72 px circle. */
  icon?: ReactNode;
  title: string;
  body?: string;
  /** The one main action: a kit Button the screen passes, with its own copy. */
  cta?: ReactNode;
  /** A quieter second action under it (a link or a text button). */
  secondary?: ReactNode;
};

/**
 * What a list shows when it has nothing (05-design-system §4 EmptyState: "every list has one"; DesignSystem2 draws
 * it): centred, a 72 px icon circle, the title (H3), the body (paragraph, text-2), then the actions full width.
 */
export function EmptyState({ icon, title, body, cta, secondary }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center px-page-x py-s-10 text-center">
      {icon ? (
        <div
          aria-hidden="true"
          // The icon at the board's 32 px: a child variant sorts after the icon's own `size-5`, so it wins.
          className="flex size-18 items-center justify-center rounded-pill bg-line-soft text-text-3 *:size-8"
        >
          {icon}
        </div>
      ) : null}
      <h2 className={icon ? "mt-s-7 text-h3 text-text" : "text-h3 text-text"}>{title}</h2>
      {body ? <p className="mt-s-3 text-v2-para text-text-2">{body}</p> : null}
      {cta || secondary ? (
        <div className="mt-s-9 flex w-full flex-col items-stretch gap-s-3">
          {cta}
          {secondary}
        </div>
      ) : null}
    </div>
  );
}
