"use client";

import { Children, useId, type ReactNode } from "react";

type RowGroupProps = {
  /** The group's small title above the card ("Play", "Money"); a level-2 heading that names the list. */
  title?: string;
  /** The rows ({@link RowLink}, SupportRow…): each becomes one item of the list. */
  children: ReactNode;
};

/**
 * A group of rows (V2Me; 05-design-system §4 "Group"): a small title, then a white card whose rows are one list with
 * line-soft dividers between them.
 */
export function RowGroup({ title, children }: RowGroupProps) {
  const id = useId();
  return (
    <div>
      {title ? (
        <h2 id={id} className="mx-s-1 mb-s-3 text-caption font-bold text-text-3">
          {title}
        </h2>
      ) : null}
      <ul
        aria-labelledby={title ? id : undefined}
        className="divide-y divide-line-soft rounded-v2-card bg-white px-s-6 inset-shadow-ring-1"
      >
        {/* Children.map keys each item; an empty child (null, false) is no item. */}
        {Children.map(children, (row) => (row == null ? null : <li>{row}</li>))}
      </ul>
    </div>
  );
}
