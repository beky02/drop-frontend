"use client";

// The desktop join pop-up's last step (F107b; the owner's boards "Desktop · Join · you're in" and its kit variant, DkJoin
// step "done"): from 1024 px a pay join of an upcoming drop shows "You're in!" over the drop page (`/drop?sheet=joined`)
// instead of the phone page. The check, the title, "<name> · <when>", today's SMS line (only with drop alerts on and more
// than 15 minutes to the start: Answered 2), the chip "Paid ETB X · balance ETB Y", Go to the waiting room and Back to
// drops (Answered 1, every drop). Every number is the server's (joined-facts.ts, the phone page's rules): the join's
// answer, or after a possible replay the wallet read here, or after a reload `GET /drops/{id}/me` and `GET /wallet`
// answered here. Nothing says "You're in!" before one of those. The phone page's ways on hold: the drop starting goes
// to the room; the server not listing the user, an end or a cancel, or no session closes it onto the drop page.
import { toProblem, type ApiClient, type Schemas } from "@drop/api";
import { serverNowMs } from "@drop/core-ts";
import { useDateLine, useFormatEtb, useT } from "@drop/i18n";
import { CheckIcon, States, useNowSelect } from "@drop/ui";
import { Button, CloseIcon, Skeleton } from "@drop/ui/kit";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef } from "react";
import { GenericError } from "../../../components/generic-error";
import { dropHref } from "../../../lib/links";
import type { KitLinkProps } from "@drop/ui/kit";
import { SignInDialog } from "../../auth/components/sign-in-dialog";
import { isFreeEntry } from "../entry-label";
import { useJoinedFacts } from "../joined-facts";
import { useDoubleTapHeld } from "../pay-tap";
import { remindsBeforeStart } from "../sms-reminder";
import styles from "./joined-popup.module.css";

const RUNNING = new Set<Schemas["DropStatus"]>(["LIVE", "PAUSED"]);
const SOON = new Set<Schemas["DropStatus"]>(["SCHEDULED", "DRAFT"]);

export interface JoinedPopupProps {
  /** `?sheet=joined` on the desktop drop page (and no close on its way). */
  open: boolean;
  /** ✕, Escape, the backdrop, or a way on that ends on the drop page: closes as the page's sheets do (Back to it). */
  onClose: () => void;
  drop: Schemas["DropDetail"];
  /** The socket's status first, else the drop's read (the phone page's rule, review L2). */
  status: Schemas["DropStatus"];
  /** The pong's offset; null until the first pong (no SMS promise before it, review L2). */
  serverOffsetMs: number | null;
  /** `Preferences.smsReminders`; null until `/me` answers (no line yet). */
  smsReminders: boolean | null;
  signedIn: boolean;
  api: ApiClient;
}

/**
 * Mounted closed with the desktop page (so its chunk is in before any 201); its content mounts only while open, so this
 * page load's join answer is latched after the 201 (joined-facts.ts).
 */
export function JoinedPopupPart(props: JoinedPopupProps) {
  return props.open ? <JoinedPopup {...props} /> : null;
}

/** The waiting room in the pop-up's place: Back from it lands on the drop page without the pop-up (F58 scope 6). */
function HandOverLink(props: KitLinkProps) {
  return <Link replace {...props} />;
}

function JoinedPopup({
  onClose,
  drop,
  status,
  serverOffsetMs,
  smsReminders,
  signedIn,
  api,
}: JoinedPopupProps) {
  const t = useT("join");
  const detail = useT("detail");
  const common = useT("common");
  const etb = useFormatEtb();
  const router = useRouter();
  const titleId = useId();
  const { joined, balanceSantim, balanceFailed, retryBalance, mine } = useJoinedFacts(drop.id, {
    api,
    signedIn,
  });
  const held = useDoubleTapHeld();

  // The phone page's ways on (plan D8), once each: the room for a running drop, the drop page for anything else that
  // isn't "in, before the start".
  const way = !signedIn
    ? "close"
    : joined === null
      ? null
      : !joined.isRegistered
        ? "close"
        : RUNNING.has(status)
          ? "room"
          : SOON.has(status)
            ? null
            : "close"; // ended or cancelled: the drop page's panel has the result
  const latest = useRef(onClose);
  useEffect(() => {
    latest.current = onClose;
  });
  const went = useRef<string | null>(null);
  useEffect(() => {
    if (way === null || went.current === way) return;
    went.current = way;
    if (way === "room") router.replace(dropHref("/drop/live", drop) ?? "/");
    else latest.current();
  }, [way, drop, router]);

  // No join answer and the server's read failed: 404 → the drop page; else Try again (never "You're in!" unconfirmed).
  const failure = joined === null && mine.isError ? toProblem(mine.error).code : null;
  useEffect(() => {
    if (failure === "NOT_FOUND" || failure === "VALIDATION") latest.current();
  }, [failure]);

  const shown = way === null && joined !== null && joined.isRegistered;
  const wait = dropHref("/drop/wait", drop) ?? "/";
  return (
    <SignInDialog onClose={onClose} labelledBy={titleId}>
      <button
        type="button"
        aria-label={common("close")}
        onClick={onClose}
        className={`${styles.close} focus-ring`}
      >
        <span className={styles.closeDot}>
          <CloseIcon className={styles.closeIcon} />
        </span>
      </button>
      {shown ? (
        <div className={styles.body}>
          <div className={styles.head}>
            <span aria-hidden="true" className={styles.check}>
              <CheckIcon className={styles.checkIcon} />
            </span>
            <h2 id={titleId} tabIndex={-1} className={styles.title}>
              {t("joined.title")}
            </h2>
            <WhenLine drop={drop} serverOffsetMs={serverOffsetMs} />
            <Reminder
              smsReminders={smsReminders}
              startAt={drop.startAt}
              serverOffsetMs={serverOffsetMs}
            />
            <p data-testid="joined-chip" className={styles.chip}>
              <span>
                {isFreeEntry(joined.entryPaidSantim)
                  ? `${t("joined.entryFreeL")} · ${t("sheet.free")}`
                  : t("desk.paid", { entry: etb(joined.entryPaidSantim) })}
              </span>
              <span aria-hidden="true">·</span>
              {balanceSantim !== null ? (
                <span>{t("desk.balance", { balance: etb(balanceSantim) })}</span>
              ) : balanceFailed ? (
                <Button onClick={retryBalance} variant="link" className={styles.retry}>
                  {common("tryAgain")}
                </Button>
              ) : (
                <span data-testid="balance-pending" aria-busy="true" className={styles.pending}>
                  <Skeleton variant="line" />
                </span>
              )}
            </p>
          </div>
          <div className={styles.actions}>
            {held ? (
              // A double tap's second touch lands here, where Pay was: disabled for what is left of its window (F66a).
              <Button disabled>{t("desk.toWaiting")}</Button>
            ) : (
              <Button href={wait as `/${string}`} Link={HandOverLink}>
                {t("desk.toWaiting")}
              </Button>
            )}
            {/* The board's outlined button (52 px, 16 px type): taller than the kit's quiet one. It replaces the
                pop-up's entry as the waiting room link does, so Back from the drops lands on the drop page (review Q3). */}
            <Link href="/drops/" replace className={`${styles.back} focus-ring`}>
              {t("desk.back")}
            </Link>
          </div>
        </div>
      ) : (
        <div className={styles.body}>
          {/* Never "You're in!" before the server (the phone page's plan D4): the page's own title, read out. */}
          <h2 id={titleId} tabIndex={-1} className="sr-only">
            {detail("title")}
          </h2>
          {failure === "NETWORK" ? (
            // The phone page's G3 (review Q2): offline, with Try again.
            <States
              state="offline"
              onRetry={() => void mine.refetch()}
              retryBusy={mine.isFetching}
            />
          ) : failure !== null && failure !== "NOT_FOUND" && failure !== "VALIDATION" ? (
            <GenericError onRetry={() => void mine.refetch()} busy={mine.isFetching} />
          ) : (
            <div aria-busy="true" data-testid="joined-loading" className={styles.loading}>
              <Skeleton variant="card" />
              <Skeleton variant="line" count={2} className="mt-s-6" />
            </div>
          )}
        </div>
      )}
    </SignInDialog>
  );
}

/** "<name> · <when>": the product and its start on the server's clock (the phone page's date line). Re-renders only
 * when the words change (the shared ticker's selector), not every second. */
function WhenLine({
  drop,
  serverOffsetMs,
}: {
  drop: Schemas["DropDetail"];
  serverOffsetMs: number | null;
}) {
  const dateLine = useDateLine();
  const when = useNowSelect(1000, (now) =>
    dateLine(
      drop.startAt,
      now === null
        ? Date.parse(drop.startAt)
        : serverNowMs({ clientNowMs: now, serverOffsetMs: serverOffsetMs ?? 0 }),
    ),
  );
  return (
    <p className={styles.when}>
      {drop.product.name} · {when}
    </p>
  );
}

/** Today's SMS line, only while it is true (Answered 2, plan D5); otherwise none: the line above already says when. */
function Reminder({
  smsReminders,
  startAt,
  serverOffsetMs,
}: {
  smsReminders: boolean | null;
  startAt: string;
  serverOffsetMs: number | null;
}) {
  const t = useT("join");
  // Flips once (15 minutes before the start), so it re-renders then, not every second.
  const reminds = useNowSelect(
    1000,
    (now) =>
      smsReminders === true &&
      remindsBeforeStart(
        true,
        startAt,
        now === null || serverOffsetMs === null
          ? null
          : serverNowMs({ clientNowMs: now, serverOffsetMs }),
      ),
  );
  if (!reminds) return null;
  return <p className={styles.remind}>{t("joined.doneSub")}</p>;
}
