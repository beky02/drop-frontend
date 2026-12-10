"use client";

// The desktop bell's notifications panel (F108; the owner's board "Desktop · Notifications panel (bell)"), its own lazy
// chunk (use-bell-panel.tsx) with its copy and styles: "Notifications" and Mark all as read, the inbox's rows, the page's
// states, Notification settings ›. The inbox is the page's query (`notificationsPagesQuery(api, "all")`, its 2 min): read
// when the panel opens, not before, and not again within its lifetime. Mark all as read is the page's call (plan D8);
// the dots and the bell's count come from the server's answer, never patched (rule 2). A non-modal dialog: focus moves
// into it on open; any link in it closes it as it navigates (plan D6; Escape and outside presses are the hook's).
import { notificationsPagesQuery } from "@drop/api";
import { useT, WithMessages } from "@drop/i18n";
import { messages as notifications } from "@drop/i18n/messages/notifications";
import { useNow } from "@drop/ui";
import { Button } from "@drop/ui/kit";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useEffect, useId, useRef, type MouseEvent, type ReactNode } from "react";
import { api as appApi, session as appSession } from "../../../lib/api";
import { ShellLink } from "../../../shell/shell-link";
import type { ShellDeps } from "../../../shell/use-shell-data";
import { InboxEmpty, InboxError, InboxLoading } from "../components/inbox-states";
import { useMarkRead } from "../use-mark-read";
import styles from "./bell-panel.module.css";
import { PanelRow } from "./panel-row";

/** The chrome sits outside each page's messages: the panel brings the inbox's own (the page's namespace). */
const COPY = { notifications };

export interface BellPanelProps {
  /** The dialog's id, the bell's `aria-controls`. */
  id: string;
  deps: ShellDeps;
  /** Closes the panel (a link in it was followed). */
  onClose: () => void;
}

export function BellPanel(props: BellPanelProps) {
  return (
    <WithMessages add={COPY}>
      <Panel {...props} />
    </WithMessages>
  );
}

function Panel({ id, deps: { api = appApi, session = appSession }, onClose }: BellPanelProps) {
  const t = useT("notifications");
  const common = useT("common");
  const titleId = useId();
  const self = useRef<HTMLDivElement>(null);
  // Only a signed-in player has the bell (the bar's Account): no session gate of its own.
  const pages = useInfiniteQuery(notificationsPagesQuery(api, "all"));
  const marks = useMarkRead({ api, session });
  const now = useNow(60_000);

  // Opened: focus moves into the panel (the dialog itself, so it is announced by its name).
  useEffect(() => self.current?.focus(), []);

  const items = pages.data?.pages.flatMap((page) => page.items) ?? [];
  const unreadCount = pages.data?.pages[0]?.unreadCount ?? 0;
  // The newest notice the player has seen: the first row loaded (the page's rule, F32a plan D7).
  const newest = pages.data?.pages[0]?.items[0];

  let body: ReactNode;
  if (pages.isPending) {
    body = (
      <div className={styles.state}>
        <InboxLoading />
      </div>
    );
  } else if (pages.isError && pages.data === undefined) {
    body = (
      <div className={styles.state}>
        <InboxError
          error={pages.error}
          onRetry={() => void pages.refetch()}
          busy={pages.isFetching}
        />
      </div>
    );
  } else if (items.length === 0) {
    body = (
      <div className={styles.state}>
        <InboxEmpty />
      </div>
    );
  } else {
    const nowMs = now ?? Date.parse(items[0]!.createdAt);
    body = (
      <ul className={styles.list}>
        {items.map((notice) => (
          <li key={notice.id}>
            <PanelRow notice={notice} nowMs={nowMs} onOpen={marks.markOne} />
          </li>
        ))}
      </ul>
    );
  }

  // A link followed inside the panel (a row, Find a drop, the settings) closes it, after the link's own click.
  // A link followed here closes it; one opened in a new tab or window (a modifier key) leaves it open, as the bell does.
  const closeOnLink = (event: MouseEvent<HTMLDivElement>) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
      return;
    if (event.target instanceof Element && event.target.closest("a[href]")) onClose();
  };

  return (
    <div
      ref={self}
      id={id}
      role="dialog"
      aria-labelledby={titleId}
      tabIndex={-1}
      onClick={closeOnLink}
      data-bell-panel=""
      className={styles.panel}
    >
      <div className={styles.head}>
        <h2 id={titleId} className={styles.title}>
          {t("title")}
        </h2>
        {pages.data ? (
          <Button
            variant="link"
            className={styles.markAll}
            onClick={() => (newest ? marks.markAll(newest.id) : undefined)}
            disabled={!newest || !unreadCount}
            loading={marks.allBusy}
          >
            {t("panel.markAll")}
          </Button>
        ) : null}
      </div>
      {marks.allFailed && !marks.allBusy ? (
        <p role="alert" className={styles.alert}>
          {common("errorTitle")}
        </p>
      ) : null}
      <div className={styles.body}>{body}</div>
      <ShellLink href="/me/" className={`${styles.settings} focus-ring`}>
        {t("panel.settings")}
        <span aria-hidden="true">›</span>
      </ShellLink>
    </div>
  );
}
