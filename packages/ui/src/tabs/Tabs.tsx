"use client";

import { useId, useRef, type KeyboardEvent, type ReactNode } from "react";
import { cx } from "../cx";

export type TabItem<T extends string> = { id: T; label: ReactNode };

type TabsProps<T extends string> = {
  /** Names the tab list for screen readers ("Drops"). */
  label: string;
  items: readonly TabItem<T>[];
  /** The selected tab. The parent owns it: a tap or an arrow key asks through `onChange`. */
  value: T;
  onChange: (id: T) => void;
  /** The selected tab's content, in the one tab panel. */
  children?: ReactNode;
};

/**
 * The segmented tabs (design-spec §3: Live now · Upcoming · Results), as the WAI-ARIA tabs pattern: only the
 * selected tab is in the Tab order; ← / → move along (wrapping) and Home / End jump to the ends, selecting as they
 * go (automatic activation, like any segmented control — the panel shows its loading state meanwhile). One panel
 * holds the selected tab's content, labelled by that tab.
 */
export function Tabs<T extends string>({ label, items, value, onChange, children }: TabsProps<T>) {
  const base = useId();
  const tabs = useRef(new Map<T, HTMLButtonElement>());
  const tabId = (id: T) => `${base}-tab-${id}`;
  const panelId = `${base}-panel`;
  const hasPanel = children !== undefined && children !== null;

  const select = (id: T) => {
    if (id !== value) onChange(id);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const last = items.length - 1;
    const to =
      event.key === "ArrowRight"
        ? index === last
          ? 0
          : index + 1
        : event.key === "ArrowLeft"
          ? index === 0
            ? last
            : index - 1
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? last
              : null;
    const next = to === null ? undefined : items[to];
    if (!next) return;
    event.preventDefault();
    tabs.current.get(next.id)?.focus();
    select(next.id);
  };

  return (
    <div>
      <div role="tablist" aria-label={label} className="flex gap-1 rounded-btn bg-surface p-1">
        {items.map((item, index) => {
          const selected = item.id === value;
          return (
            <button
              key={item.id}
              ref={(node) => {
                if (node) tabs.current.set(item.id, node);
                else tabs.current.delete(item.id);
              }}
              type="button"
              role="tab"
              id={tabId(item.id)}
              aria-selected={selected}
              aria-controls={hasPanel ? panelId : undefined}
              tabIndex={selected ? 0 : -1}
              onClick={() => select(item.id)}
              onKeyDown={(event) => onKeyDown(event, index)}
              className={cx(
                "min-h-12 flex-1 rounded-chip px-2 text-body font-bold",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo",
                selected ? "bg-white text-indigo" : "text-v1-secondary",
              )}
            >
              {item.label}
            </button>
          );
        })}
      </div>
      {hasPanel ? (
        <div
          role="tabpanel"
          id={panelId}
          aria-labelledby={tabId(value)}
          // Reachable by Tab even when its content has nothing to focus (a skeleton, an empty state).
          tabIndex={0}
          className="mt-4 rounded-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo"
        >
          {children}
        </div>
      ) : null}
    </div>
  );
}
