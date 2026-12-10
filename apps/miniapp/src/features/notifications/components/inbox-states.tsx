"use client";

// The inbox's states (V2NotificationsEmpty; F32a), drawn the same on the page (`/me/notifications`, in its cards) and in
// the desktop bell's panel (F108): loading, no notices, no unread ones, and a read that failed (offline or any other).
import { toProblem } from "@drop/api";
import { useT } from "@drop/i18n";
import { States } from "@drop/ui";
import { Button, EmptyState, Skeleton } from "@drop/ui/kit";
import { GenericError } from "../../../components/generic-error";
import { ShellLink } from "../../../shell/shell-link";

/** The inbox's bell line icon (16 px, decorative). */
export function BellLine() {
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

/** Three skeleton rows while the inbox loads. */
export function InboxLoading() {
  return (
    <div aria-busy="true" className="flex flex-col gap-s-3">
      <Skeleton variant="row" />
      <Skeleton variant="row" />
      <Skeleton variant="row" />
    </div>
  );
}

/** No notices yet, and Find a drop. */
export function InboxEmpty() {
  const t = useT("notifications");
  return (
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
  );
}

/** No unread notices (the Unread tab). */
export function InboxUnreadEmpty() {
  const t = useT("notifications");
  return <EmptyState title={t("unreadEmpty")} />;
}

/** The inbox's read failed: offline (G1) or anything else (G-error), each with its retry. */
export function InboxError({
  error,
  onRetry,
  busy,
}: {
  error: unknown;
  onRetry: () => void;
  busy: boolean;
}) {
  return toProblem(error).code === "NETWORK" ? (
    <States state="offline" onRetry={onRetry} retryBusy={busy} />
  ) : (
    <GenericError onRetry={onRetry} busy={busy} />
  );
}
