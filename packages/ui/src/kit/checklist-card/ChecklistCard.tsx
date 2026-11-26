"use client";

import { useT } from "@drop/i18n";
import { useId, type ComponentType, type ReactNode } from "react";
import { cx } from "../../cx";
import { CheckIcon, ChevronRightIcon } from "../../icons";
import { PlainLink, type RowLinkAnchorProps } from "../row-link/RowLink";

export type ChecklistRow = {
  id: string;
  title: string;
  sub?: string;
  /** done ✓ on green · to do, an empty circle · amber, "!" on amber (a step that needs the user: "Top up"). */
  state: "done" | "todo" | "amber";
  /** Makes the whole row one link. */
  href?: string;
  /** The link's word at the row's end ("Go", "Top up"); a chevron alone without it. */
  linkLabel?: string;
  /**
   * The state in words for assistive tech, before the title (the marker is only drawn). A done row says `common`'s
   * "Done," unless this replaces it; to-do and amber rows say nothing unless given one ("Needs your action,").
   */
  stateLabel?: string;
};

type Fold =
  | { folded?: never; onToggleFold?: never; foldLabel?: never }
  | {
      /** The rows are hidden (the header and footer stay). */
      folded: boolean;
      onToggleFold: () => void;
      /** The fold button's name ("Fold the steps"): it is an icon. */
      foldLabel: string;
    };

type ChecklistCardProps = Fold & {
  /** "Get started", "Get ready". */
  title: string;
  /** A line under the title ("1 of 3 done"). */
  sub?: string;
  rows: ChecklistRow[];
  /** An action at the card's foot ("Don't show on Home"): the screen's button or link. */
  footer?: ReactNode;
  /** The app's router link (`next/link`) for rows with an `href`; a plain `<a>` by default. */
  Link?: ComponentType<RowLinkAnchorProps>;
};

const MARKER = {
  done: "bg-green-tint text-green-text",
  todo: "border-2 border-line-strong bg-white",
  amber: "bg-amber-tint text-amber-text",
} as const;

/**
 * A card of steps (Home's "Get started", V2HomeFirst; the waiting room's "Get ready", V2Waiting; 05-design-system §4
 * "ChecklistCard"). Each row is done, to do or amber, with a sub-line and a link when given; the state is drawn and,
 * for assistive tech, said in words. An optional fold button (`aria-expanded`) hides the rows, and an optional footer
 * holds one action.
 */
export function ChecklistCard({
  title,
  sub,
  rows,
  footer,
  Link = PlainLink,
  folded = false,
  onToggleFold,
  foldLabel,
}: ChecklistCardProps) {
  const t = useT("common");
  const titleId = useId();
  const listId = useId();
  return (
    <section
      aria-labelledby={titleId}
      className="rounded-v2-card bg-white p-s-7 inset-shadow-ring-1"
    >
      <div className="flex items-center gap-s-5">
        <div className="min-w-0 flex-1">
          <h2 id={titleId} className="text-body-l text-text">
            {title}
          </h2>
          {sub ? <p className="text-caption font-bold text-link">{sub}</p> : null}
        </div>
        {onToggleFold ? (
          <button
            type="button"
            aria-label={foldLabel}
            aria-expanded={!folded}
            aria-controls={listId}
            onClick={onToggleFold}
            className="flex size-tap-min shrink-0 items-center justify-center rounded-pill text-text-3 focus-ring"
          >
            <ChevronRightIcon
              className={cx(
                "transition-transform duration-fast ease-standard",
                folded ? "rotate-90" : "-rotate-90",
              )}
            />
          </button>
        ) : null}
      </div>
      <ol id={listId} hidden={folded} className="mt-s-3">
        {rows.map((row) => {
          const word = row.stateLabel ?? (row.state === "done" ? t("stepDone") : undefined);
          const content = (
            <>
              <span
                aria-hidden="true"
                className={cx(
                  "flex size-8 shrink-0 items-center justify-center rounded-pill",
                  MARKER[row.state],
                )}
              >
                {row.state === "done" ? <CheckIcon className="size-4" /> : null}
                {row.state === "amber" ? <span className="text-body-s font-bold">!</span> : null}
              </span>
              <span className="min-w-0 flex-1">
                <span
                  className={cx(
                    "block text-v2-body font-bold",
                    row.state === "done" ? "text-text-3 line-through" : "text-text",
                  )}
                >
                  {word ? <span className="sr-only">{word} </span> : null}
                  {row.title}
                </span>
                {row.sub ? <span className="block text-caption text-text-3">{row.sub}</span> : null}
              </span>
              {row.href ? (
                <>
                  {row.linkLabel ? (
                    <span className="shrink-0 text-body-s font-bold text-link">
                      {row.linkLabel}
                    </span>
                  ) : null}
                  <ChevronRightIcon
                    className={cx("size-4.5", row.linkLabel ? "text-link" : "text-muted")}
                  />
                </>
              ) : null}
            </>
          );
          const rowClass = "flex min-h-tap-min items-center gap-s-5 py-s-3";
          return (
            <li key={row.id}>
              {row.href ? (
                <Link href={row.href} className={cx("rounded-sm focus-ring", rowClass)}>
                  {content}
                </Link>
              ) : (
                <div className={rowClass}>{content}</div>
              )}
            </li>
          );
        })}
      </ol>
      {footer ? (
        <div className="mt-s-1 flex justify-end border-t border-line-soft pt-s-3">{footer}</div>
      ) : null}
    </section>
  );
}
