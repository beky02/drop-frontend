"use client";

// H3's tabs (V2Notifications; F32a): All · Unread as a raised white segment on the grey track, as My drops' tabs (F30b
// D7), with V1's keyboard behaviour: ←/→ move and wrap, Home and End go to the ends, one tab is in the tab order
// (roving tabindex), and moving selects (the tab is in the URL, `?unread=true`). Unread carries the server's count; All
// has none (the API sends no total; plan D5). 48 px tall (rule 10).
import type { NotificationsTab } from "@drop/api";
import { useFormatNumber, useT } from "@drop/i18n";
import { useId, useRef, type KeyboardEvent, type ReactNode } from "react";

const TABS: readonly NotificationsTab[] = ["all", "unread"];

export function NotificationsTabs({
  tab,
  unreadCount,
  onChange,
  children,
}: {
  tab: NotificationsTab;
  /** The server's `unreadCount`, once a page has it. */
  unreadCount: number | null;
  onChange: (tab: NotificationsTab) => void;
  /** The selected tab's panel. */
  children: ReactNode;
}) {
  const t = useT("notifications");
  const num = useFormatNumber();
  const id = useId();
  const refs = useRef<Record<NotificationsTab, HTMLButtonElement | null>>({
    all: null,
    unread: null,
  });
  const label = (value: NotificationsTab) =>
    value === "all"
      ? t("all")
      : unreadCount === null
        ? t("unread")
        : t("tabCount", { label: t("unread"), count: num(unreadCount) });

  const move = (next: NotificationsTab) => {
    refs.current[next]?.focus();
    if (next !== tab) onChange(next);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const index = TABS.indexOf(tab);
    const to =
      event.key === "ArrowRight"
        ? TABS[(index + 1) % TABS.length]
        : event.key === "ArrowLeft"
          ? TABS[(index - 1 + TABS.length) % TABS.length]
          : event.key === "Home"
            ? TABS[0]
            : event.key === "End"
              ? TABS[TABS.length - 1]
              : undefined;
    if (to === undefined) return;
    event.preventDefault();
    move(to);
  };

  return (
    <>
      <div
        role="tablist"
        aria-label={t("title")}
        className="flex gap-s-1 rounded-v2-card bg-line-soft p-s-1"
      >
        {TABS.map((value) => {
          const selected = value === tab;
          return (
            <button
              key={value}
              ref={(node) => {
                refs.current[value] = node;
              }}
              type="button"
              role="tab"
              id={`${id}-${value}`}
              aria-selected={selected}
              aria-controls={`${id}-panel`}
              tabIndex={selected ? 0 : -1}
              onClick={() => move(value)}
              onKeyDown={onKeyDown}
              className={`flex min-h-12 flex-1 items-center justify-center rounded-md text-body-s focus-ring ${
                selected
                  ? "bg-white font-bold text-text shadow-[0_1px_4px_rgba(27,26,58,0.12)]"
                  : "font-semibold text-text-3"
              }`}
            >
              {label(value)}
            </button>
          );
        })}
      </div>
      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${tab}`}>
        {children}
      </div>
    </>
  );
}
