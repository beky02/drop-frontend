"use client";

// H3 Notifications (`/me/notifications`, `?unread=true`; the boards V2Notifications and V2NotificationsEmpty; F32a):
// the player's notices newest first, 50 a page, each written by the app from its type (notification-row.tsx). A tap
// marks the row read and opens its screen; Mark all read marks everything up to the newest row loaded. The alerts line
// reads `preferences.newDropAlerts` (Manage → Me). Nothing is optimistic: the dots, the counts and the bell come from
// the server after each read call (rule 2). drop-backend doesn't serve the inbox before B22: in live mode the client's
// gate answers NOT_AVAILABLE_YET, and the page says "Coming soon".
import {
  meQuery,
  notificationsPagesQuery,
  toProblem,
  type ApiClient,
  type NotificationsTab,
} from "@drop/api";
import { useT } from "@drop/i18n";
import { States, useNow } from "@drop/ui";
import { BackBar, Button, EmptyState, Skeleton } from "@drop/ui/kit";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { GenericError } from "../../components/generic-error";
import { api as appApi, session as appSession } from "../../lib/api";
import type { Session } from "../../lib/session";
import { useSettledSession } from "../../lib/use-settled-session";
import { ShellLink } from "../../shell/shell-link";
import { NotificationRow, type Notice } from "./components/notification-row";
import { NotificationsTabs } from "./components/notifications-tabs";
import { useMarkRead } from "./use-mark-read";

export interface NotificationsDeps {
  api?: ApiClient;
  session?: Session;
}

export const tabOf = (unread: string | null): NotificationsTab =>
  unread === "true" ? "unread" : "all";

/** The route: the tab from the URL (`?unread=true`), read inside `<Suspense>` (static export). */
export function NotificationsRoute(deps: NotificationsDeps) {
  return (
    <Suspense fallback={<Frame tab="all" unreadCount={null} right={null} body={<Loading />} />}>
      <FromUrl {...deps} />
    </Suspense>
  );
}

function FromUrl({ api = appApi, session = appSession }: NotificationsDeps) {
  const tab = tabOf(useSearchParams().get("unread"));
  // Not keyed by the tab: the tabs stay mounted across a switch, so the keyboard's focus stays on them.
  return <NotificationsScreen tab={tab} api={api} session={session} />;
}

/** The page: the back bar (its h1, Mark all read), the tabs, the panel, and the alerts line. */
function Frame({
  tab,
  unreadCount,
  right,
  body,
  footer,
}: {
  tab: NotificationsTab;
  unreadCount: number | null;
  right: ReactNode;
  body: ReactNode;
  footer?: ReactNode;
}) {
  const t = useT("notifications");
  const router = useRouter();
  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <BackBar title={t("title")} backTo="/me/" right={right} Link={ShellLink} />
      <main className="flex flex-col gap-s-5 px-page-x pt-s-2 pb-s-10">
        <NotificationsTabs
          tab={tab}
          unreadCount={unreadCount}
          onChange={(next) =>
            router.replace(
              next === "unread" ? "/me/notifications/?unread=true" : "/me/notifications/",
              {
                scroll: false,
              },
            )
          }
        >
          {body}
        </NotificationsTabs>
        {footer}
      </main>
    </div>
  );
}

function NotificationsScreen({
  tab,
  api,
  session,
}: {
  tab: NotificationsTab;
  api: ApiClient;
  session: Session;
}) {
  const t = useT("notifications");
  const common = useT("common");
  const { settled, signedIn } = useSettledSession(session);
  const pages = useInfiniteQuery({ ...notificationsPagesQuery(api, tab), enabled: signedIn });
  const me = useQuery({ ...meQuery(api), enabled: signedIn });
  const marks = useMarkRead({ api, session });
  const now = useNow(60_000);

  const items = pages.data?.pages.flatMap((page) => page.items) ?? [];
  const unreadCount = pages.data?.pages[0]?.unreadCount ?? null;
  // The newest notice the player has seen: the first row of the first page loaded (plan D7).
  const newest = pages.data?.pages[0]?.items[0];
  const markAll = (
    <Button
      variant="link"
      onClick={() => (newest ? marks.markAll(newest.id) : undefined)}
      disabled={!newest || !unreadCount}
      loading={marks.allBusy}
    >
      {t("markAll")}
    </Button>
  );

  let body: ReactNode;
  if (!settled || (signedIn && pages.isPending)) {
    body = <Loading />;
  } else if (signedIn && pages.isError && pages.data === undefined) {
    const code = toProblem(pages.error).code;
    const retry = () => void pages.refetch();
    body =
      code === "NOT_AVAILABLE_YET" ? (
        <EmptyState title={t("title")} body={t("soon")} />
      ) : code === "NETWORK" ? (
        <States state="offline" onRetry={retry} retryBusy={pages.isFetching} />
      ) : (
        <GenericError onRetry={retry} busy={pages.isFetching} />
      );
  } else if (items.length === 0) {
    body = tab === "unread" ? <UnreadEmpty /> : <Empty />;
  } else {
    body = (
      <List
        items={items}
        nowMs={now ?? Date.parse(items[0]!.createdAt)}
        onOpen={(notice) => marks.markOne(notice.id)}
        more={
          pages.hasNextPage ? (
            <div className="mt-s-5 flex flex-col gap-s-3">
              {pages.isFetchNextPageError && !pages.isFetchingNextPage ? (
                <p role="alert" className="text-center text-caption font-semibold text-red-text">
                  {common("errorTitle")}
                </p>
              ) : null}
              <Button
                variant="quiet"
                onClick={() => void pages.fetchNextPage()}
                loading={pages.isFetchingNextPage}
              >
                {t("more")}
              </Button>
            </div>
          ) : null
        }
      />
    );
  }

  const alerts = me.data?.preferences.newDropAlerts;
  return (
    <Frame
      tab={tab}
      unreadCount={unreadCount}
      right={pages.data ? markAll : null}
      body={
        <>
          {marks.allFailed && !marks.allBusy ? (
            <p role="alert" className="mt-s-4 text-center text-caption font-semibold text-red-text">
              {common("errorTitle")}
            </p>
          ) : null}
          {body}
        </>
      }
      footer={alerts === undefined ? null : <AlertsLine on={alerts} />}
    />
  );
}

function List({
  items,
  nowMs,
  onOpen,
  more,
}: {
  items: Notice[];
  nowMs: number;
  onOpen: (notice: Notice) => void;
  more: ReactNode;
}) {
  return (
    <>
      <ul className="mt-s-5 overflow-hidden rounded-v2-card bg-white shadow-[inset_0_0_0_1px_var(--color-line)]">
        {items.map((notice, index) => (
          <li key={notice.id} className={index ? "border-t border-line-soft" : undefined}>
            <NotificationRow notice={notice} nowMs={nowMs} onOpen={onOpen} />
          </li>
        ))}
      </ul>
      {more}
    </>
  );
}

/** "Alerts on this phone: On · Manage" (the board's last card): Me holds the switch. */
function AlertsLine({ on }: { on: boolean }) {
  const t = useT("notifications");
  return (
    <ShellLink
      href="/me/"
      className="flex min-h-12 items-center gap-s-4 rounded-v2-card bg-white px-s-6 py-s-4 text-caption text-text focus-ring"
    >
      <BellLine />
      <span className="min-w-0 flex-1">
        {t("onPhone")}{" "}
        <b className={on ? "text-green-text" : "text-text-3"}>{on ? t("on") : t("off")}</b>
      </span>
      <b className="shrink-0 text-link">{t("manage")} ›</b>
    </ShellLink>
  );
}

function BellLine() {
  return (
    <svg
      aria-hidden="true"
      width={16}
      height={16}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="shrink-0 text-text-3"
    >
      <path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z" />
      <path d="M10 20a2 2 0 0 0 4 0" />
    </svg>
  );
}

function Empty() {
  const t = useT("notifications");
  return (
    <div className="mt-s-5 rounded-v2-card bg-white">
      <EmptyState
        icon={<BellLine />}
        title={t("emptyTitle")}
        body={t("emptyBody")}
        cta={
          <Button href="/drops/" Link={ShellLink}>
            {t("findDrop")}
          </Button>
        }
      />
    </div>
  );
}

function UnreadEmpty() {
  const t = useT("notifications");
  return (
    <div className="mt-s-5 rounded-v2-card bg-white">
      <EmptyState title={t("unreadEmpty")} />
    </div>
  );
}

function Loading() {
  return (
    <div aria-busy="true" className="mt-s-5 flex flex-col gap-s-3">
      <Skeleton variant="row" />
      <Skeleton variant="row" />
      <Skeleton variant="row" />
    </div>
  );
}
