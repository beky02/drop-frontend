"use client";

import { countdownParts, remainingMs } from "@drop/core-ts";
import { useFormatDate, useFormatEtb, useT } from "@drop/i18n";
import { useEffect, useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { Button } from "../button/Button";
import { cx } from "../cx";
import { CloseIcon } from "../kit/icons";
import { NO_TIME, useNow } from "../hooks/use-now";
import { BellIcon, DropsIcon, LockIcon, PauseIcon, PhoneMissedIcon, WifiOffIcon } from "../icons";
import { Sheet, SheetRows } from "../sheet/Sheet";

/**
 * G1–G7 (design-spec §3, §6): one component for every edge state, picked by `state`. Each variant takes only its own
 * props; every button is a callback, and an action that waits for the server has a `…Busy` flag that locks it
 * (rule 2) and reads "Please wait…" to screen readers. The screens map error codes to states: network → `offline`,
 * `JOIN_CLOSED` → `joinClosed`, `ON_BREAK` / `EXCLUDED` → `onBreak`, telebirr `FAILED` → `paymentFailed`, claim
 * `UNREACHABLE` → `unreachable`.
 */
export type StatesProps =
  /** G1: drop-card skeletons while the list loads; `slow` adds the slow-network note (the caller times it). */
  | { state: "loading"; count?: number; slow?: boolean }
  /**
   * G2: no drops. `onAlerts` omitted → no alerts button (alerts already on, or no session to save them to), and the
   * body no longer asks to turn them on. `note` is a status line in the button's place ("Drop alerts are on…", or why
   * saving failed): its live region is always in the tree, and when the focused button goes away focus moves to it.
   */
  | {
      state: "empty";
      onAlerts?: () => void;
      alertsBusy?: boolean;
      onPractice: () => void;
      note?: ReactNode;
    }
  /**
   * G3: offline. "Try again" re-sends what failed — the caller's, with the same variables and idempotency key, never
   * a new action. When that is a charge (a join whose answer was lost), pass its amount: the button then reads
   * "Try again · ETB 10" (rule 7).
   */
  | { state: "offline"; onRetry: () => void; retryBusy?: boolean; retryAmountSantim?: number }
  /**
   * G4: a top-up the server reports as `FAILED` — a sheet; `amountSantim` is that top-up's amount. Only on that
   * answer: never on a polling timeout or while the order is still `PENDING` (it may yet be paid). "Try again" is a
   * new top-up with a new idempotency key; an A4b join keeps its own key for the join after `PAID`.
   */
  | {
      state: "paymentFailed";
      open: boolean;
      onClose: () => void;
      amountSantim: number;
      /** The server's balance (`GET /wallet`), unchanged by the failed top-up: its row is left out until it is known. */
      balanceSantim?: number | null;
      /** "Try again · ETB 100"; left out where no top-up may be ordered now (the live room's final phase). */
      onRetry?: () => void;
      retryBusy?: boolean;
      onChangeAmount: () => void;
      /** Where focus goes on close when what opened the sheet is gone (`Sheet`'s `returnFocus`). */
      returnFocus?: () => HTMLElement | null | undefined;
    }
  /**
   * G5: joining closed — watch instead, or other drops. Its body says nothing was charged (money-copy.md's line), so it
   * shows only when the caller vouches for it (`nothingCharged`: no earlier send of the same tap may have charged, as
   * V2 Detail's `saysNothingCharged`; F42, money review M1); otherwise the state has no body.
   */
  | { state: "joinClosed"; onWatch: () => void; onUpcoming: () => void; nothingCharged?: boolean }
  /**
   * G6: on a break until `breakUntil` (ISO): `/me.breakUntil` or the `ON_BREAK` problem's; for `EXCLUDED`,
   * `/me.excludedUntil`. `null` (or a date that doesn't parse) shows the state without its end. With a server clock
   * (`serverOffsetMs` from time sync — the live room's) the end is counted down in server time, and `onEnded` is
   * called once when it reaches 0 (refetch `/me` then). Without one (`null`: every screen without the drop's socket,
   * contract request 010) the end is a date and time in Addis, never a countdown from the phone's clock.
   */
  | {
      state: "onBreak";
      breakUntil: string | null;
      serverOffsetMs: number | null;
      /** `EXCLUDED`: an exclusion set by DROP's operations ("Your account is paused"), not the user's own break. */
      excluded?: boolean;
      onLimits?: () => void;
      onEnded?: () => void;
      /**
       * Focus the title when G6 mounts: for a caller that shows it in place of what the user was on (the live room
       * after a refused bid, F06b), where focus would otherwise fall to the page and nothing would be read.
       */
      focusTitle?: boolean;
    }
  /**
   * G7: the claim team couldn't reach the winner. `phoneMasked` is the user's **own masked** number, in the contract's
   * `phoneMaskedOwn` form (`+251 9•• ••• 142`, F66a) — the number that was called — shown exactly as given (rule 9: G7
   * is not E1/E2).
   * `null` (no number to mask, or it was deleted), an empty string, or a string with more digits than a masked number
   * has is never shown: the message then names no number.
   */
  | {
      state: "unreachable";
      phoneMasked: string | null;
      onCallAgain: () => void;
      callBusy?: boolean;
      onChangePhone: () => void;
      /** Take focus on the title when mounted: it replaced another screen (a claim's write or poll, F09). */
      focusTitle?: boolean;
    };

export function States(props: StatesProps) {
  switch (props.state) {
    case "loading":
      return <Loading {...props} />;
    case "empty":
      return <Empty {...props} />;
    case "offline":
      return <Offline {...props} />;
    case "paymentFailed":
      return <PaymentFailed {...props} />;
    case "joinClosed":
      return <JoinClosed {...props} />;
    case "onBreak":
      return <OnBreak {...props} />;
    case "unreachable":
      return <Unreachable {...props} />;
  }
}

type Props<S extends StatesProps["state"]> = Omit<Extract<StatesProps, { state: S }>, "state">;

/** The icon's circle: its fill and the icon's colour, as the States board draws them (F39). */
const TONES = {
  neutral: "bg-line-soft text-text-3",
  offline: "bg-line-soft text-text-3",
  pause: "bg-indigo-tint text-indigo-2",
  warning: "bg-amber-tint text-amber-text",
} as const;

function StateIcon({ tone, children }: { tone: keyof typeof TONES; children: ReactNode }) {
  return (
    <span
      aria-hidden="true"
      className={cx("flex size-22 shrink-0 items-center justify-center rounded-full", TONES[tone])}
    >
      {children}
    </span>
  );
}

/**
 * A full-screen state: icon, title, body, anything else, then its buttons (one primary, one text). The States board
 * (F39): an 88 px icon circle, a 22 px title, the body in `text-2`, 12 px between them, 28 px from the screen's edges
 * (the screen's 16 and these 12). The body keeps 05-design-system's paragraph line (15/22), over the board's 24. The
 * frame every G-state and the app's generic error share (F42), so the board's look lives in one place.
 */
export function StateFrame({
  icon,
  tone,
  title,
  body,
  children,
  actions,
  focusTitle = false,
}: {
  icon: ReactNode;
  tone: keyof typeof TONES;
  title: ReactNode;
  /** Left out, the state has no body line (G5 without its caller's word on the charge). */
  body?: ReactNode;
  children?: ReactNode;
  actions?: ReactNode;
  /** Take focus on the title when mounted (a state that replaces what had focus). */
  focusTitle?: boolean;
}) {
  const titleId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    if (focusTitle) heading.current?.focus({ preventScroll: true });
  }, [focusTitle]);
  return (
    <section aria-labelledby={titleId} className="flex flex-col items-center px-3 py-8 text-center">
      <StateIcon tone={tone}>{icon}</StateIcon>
      <h2
        id={titleId}
        ref={heading}
        tabIndex={focusTitle ? -1 : undefined}
        className="mt-3 text-h2 text-text outline-none"
      >
        {title}
      </h2>
      {body === undefined ? null : (
        <p className="mt-3 text-v2-para text-balance text-text-2">{body}</p>
      )}
      {children}
      {actions ? (
        <div className={cx("flex w-full flex-col gap-1", children ? "mt-3" : "mt-5")}>
          {actions}
        </div>
      ) : null}
    </section>
  );
}

const BIG_ICON = "size-10";

/**
 * G1 — no shimmer under reduced motion: the pulse is `motion-safe:` only. The skeletons are the busy part; the
 * slow-network note's live region sits beside them, since updates inside a busy subtree may never be read.
 */
function Loading({ count = 2, slow = false }: Props<"loading">) {
  const t = useT("states");
  // The States board's card (F39): a 112 px photo well, then two bars, on a white card with 18 px corners.
  const pulse = "motion-safe:animate-pulse";
  return (
    <div className="flex flex-col gap-3">
      <div aria-busy="true" className="flex flex-col gap-3">
        {Array.from({ length: count }, (_, i) => (
          <div
            key={i}
            data-skeleton
            aria-hidden="true"
            className="overflow-hidden rounded-v2-btn bg-white"
          >
            <div className={cx(pulse, "h-28 bg-line")} />
            <div className="flex flex-col gap-2 p-3">
              <div className={cx(pulse, "h-3.5 w-3/5 rounded-full bg-line")} />
              <div className={cx(pulse, "h-3 w-4/5 rounded-full bg-line-soft")} />
            </div>
          </div>
        ))}
      </div>
      {/* Mounted before the note, so screen readers announce it when it appears. */}
      <p role="status" className="text-center text-caption text-text-3">
        {slow ? t("loadingSlow") : null}
      </p>
    </div>
  );
}

function Empty({ onAlerts, alertsBusy = false, onPractice, note }: Props<"empty">) {
  const t = useT();
  const noteRef = useRef<HTMLParagraphElement>(null);
  const hasNote = Boolean(note);
  // The alerts button unmounts on success: if it had focus, focus would fall to the page. Hand it to the line that
  // says what happened — only when focus was lost, never away from where the user put it.
  useLayoutEffect(() => {
    if (hasNote && !onAlerts && document.activeElement === document.body) noteRef.current?.focus();
  }, [hasNote, onAlerts]);
  return (
    <StateFrame
      icon={<DropsIcon className={BIG_ICON} />}
      tone="neutral"
      title={t("states.emptyTitle")}
      body={onAlerts ? t("states.emptyBody") : t("states.emptyBodyNoAlerts")}
      actions={
        <>
          {/* Always in the accessibility tree (never display:none), so its text is read when it appears. */}
          <p
            ref={noteRef}
            role="status"
            tabIndex={-1}
            className="text-caption text-text-3 outline-none empty:min-h-0"
          >
            {note}
          </p>
          {onAlerts ? (
            <Button
              onClick={onAlerts}
              busy={alertsBusy}
              busyLabel={t("common.busy")}
              icon={<BellIcon />}
            >
              {t("states.emptyBtn")}
            </Button>
          ) : null}
          <Button variant="text" size="md" onClick={onPractice} disabled={alertsBusy}>
            {t("states.emptyLink")}
          </Button>
        </>
      }
    />
  );
}

function Offline({ onRetry, retryBusy = false, retryAmountSantim }: Props<"offline">) {
  const t = useT();
  const etb = useFormatEtb();
  return (
    <StateFrame
      icon={<WifiOffIcon className={BIG_ICON} />}
      tone="offline"
      title={t("states.offTitle")}
      body={t("states.offBody")}
      actions={
        <Button variant="dark" onClick={onRetry} busy={retryBusy} busyLabel={t("common.busy")}>
          {retryAmountSantim === undefined
            ? t("common.tryAgain")
            : t("states.pfRetry", { amount: etb(retryAmountSantim) })}
        </Button>
      }
    />
  );
}

/** G4 in a sheet: nothing closes it while the retry waits for telebirr (Sheet's `primary.busy`). */
function PaymentFailed({
  open,
  onClose,
  amountSantim,
  balanceSantim = null,
  onRetry,
  retryBusy = false,
  onChangeAmount,
  returnFocus,
}: Props<"paymentFailed">) {
  const t = useT();
  const etb = useFormatEtb();
  const amount = etb(amountSantim);
  const rows = [{ label: t("states.amount"), value: amount }];
  if (balanceSantim !== null) rows.push({ label: t("common.balance"), value: etb(balanceSantim) });
  return (
    <Sheet
      open={open}
      onClose={onClose}
      returnFocus={returnFocus}
      title={
        // The States board's G4 (F39): a 56 px red-tint circle with a cross, the title and body from the start.
        <span className="flex flex-col items-start gap-3.5">
          <span
            aria-hidden="true"
            className="flex size-14 items-center justify-center rounded-full bg-red-tint text-red"
          >
            <CloseIcon className="size-6.5" />
          </span>
          {t("states.pfTitle")}
        </span>
      }
      primary={
        onRetry
          ? {
              label: t("states.pfRetry", { amount }),
              onClick: onRetry,
              busy: retryBusy,
              busyLabel: t("common.busy"),
            }
          : undefined
      }
      secondary={{ label: t("states.change"), onClick: onChangeAmount, variant: "plain" }}
    >
      <p className="text-v2-para text-text-2">{t("states.pfBody")}</p>
      <div className="mt-3.5">
        <SheetRows rows={rows} />
      </div>
    </Sheet>
  );
}

function JoinClosed({ onWatch, onUpcoming, nothingCharged = false }: Props<"joinClosed">) {
  const t = useT("states");
  return (
    <StateFrame
      icon={<LockIcon className={BIG_ICON} />}
      tone="neutral"
      title={t("closedTitle")}
      body={nothingCharged ? t("closedBody") : undefined}
      actions={
        <>
          <Button onClick={onWatch}>{t("watch")}</Button>
          <Button variant="text" size="md" onClick={onUpcoming}>
            {t("nextDrops")}
          </Button>
        </>
      }
    />
  );
}

/** G6 — the state itself; only its countdown ticks. */
function OnBreak({
  breakUntil,
  serverOffsetMs,
  excluded = false,
  onLimits,
  onEnded,
  focusTitle,
}: Props<"onBreak">) {
  const t = useT();
  const formatDate = useFormatDate();
  const deadlineMs = breakUntil ? Date.parse(breakUntil) : Number.NaN;
  const hasEnd = breakUntil !== null && Number.isSafeInteger(deadlineMs);
  return (
    <StateFrame
      icon={<PauseIcon className={BIG_ICON} />}
      tone="pause"
      title={t(excluded ? "states.excludedTitle" : "states.breakTitle")}
      body={t(excluded ? "states.excludedBody" : "states.breakBody")}
      focusTitle={focusTitle}
      actions={
        onLimits ? (
          <Button variant="text" size="md" onClick={onLimits}>
            {t("live.dailyLink")}
          </Button>
        ) : undefined
      }
    >
      {!hasEnd ? null : serverOffsetMs === null ? (
        <p
          data-break-end
          className="mt-3 w-full rounded-lg bg-white px-4 py-3 text-v2-title text-balance text-indigo ring-1 ring-line"
        >
          {t(excluded ? "states.excludedEndsAt" : "states.breakEndsAt", {
            time: formatDate(breakUntil, "startsAt"),
          })}
        </p>
      ) : (
        <BreakCountdown
          deadlineMs={deadlineMs}
          serverOffsetMs={serverOffsetMs}
          onEnded={onEnded}
          label={t(excluded ? "states.excludedEnds" : "states.breakEnds")}
        />
      )}
    </StateFrame>
  );
}

/**
 * The time left on the server's clock (core-ts `remainingMs` with the caller's offset), on the shared ticker at
 * 250 ms — the live clock's, so a second never lags or skips — as days + `h:mm:ss` (`countdownParts`). The only part
 * of G6 that re-renders on a tick. `0:00` at the end, where `onEnded` is called once.
 */
function BreakCountdown({
  deadlineMs,
  serverOffsetMs,
  onEnded,
  label,
}: {
  deadlineMs: number;
  serverOffsetMs: number;
  onEnded?: () => void;
  label: string;
}) {
  const t = useT("states");
  const labelId = useId();
  const now = useNow(250);
  // `null` in the exported HTML: no time yet, so no countdown (and no "ended").
  const left = now === null ? null : remainingMs({ deadlineMs, clientNowMs: now, serverOffsetMs });

  const report = useRef(onEnded);
  useLayoutEffect(() => {
    report.current = onEnded;
  });
  const ended = useRef(false);
  useEffect(() => {
    if (left === null || left > 0 || ended.current) return;
    ended.current = true;
    report.current?.();
  }, [left]);

  return (
    <div data-countdown className="mt-3 w-full rounded-lg bg-white px-4 py-3 ring-1 ring-line">
      <p id={labelId} className="text-caption text-text-3">
        {label}
      </p>
      <p
        role="timer"
        aria-live="off"
        aria-labelledby={labelId}
        className="text-h1 text-indigo tabular-nums"
      >
        {left === null ? (
          <span aria-hidden="true">{NO_TIME}</span>
        ) : (
          t("breakLeft", countdownParts(left))
        )}
      </p>
    </div>
  );
}

/** A masked number keeps 6 digits: the country code, the first national digit and the last two (`+251 9•• ••• •42`). */
/** The own form's digits (`+251 9•• ••• 142`: 251, the first and the last three; F66a): a full number has twelve. */
const MASKED_DIGITS = 7;
/** A masked number has some digits (the country code, the first and the last two), never more than a mask keeps. */
const looksMasked = (text: string | null): text is string => {
  const digits = text?.replace(/\D/g, "").length ?? 0;
  return digits > 0 && digits <= MASKED_DIGITS;
};

/** No-break spaces: the number never splits across two lines at 360 px. The characters shown are the caller's. */
const keepTogether = (text: string) => text.replace(/ /g, "\u00a0");

function Unreachable({
  phoneMasked,
  onCallAgain,
  callBusy = false,
  onChangePhone,
  focusTitle,
}: Props<"unreachable">) {
  const t = useT();
  return (
    <StateFrame
      icon={<PhoneMissedIcon className={BIG_ICON} />}
      tone="warning"
      title={t("states.urTitle")}
      focusTitle={focusTitle}
      body={
        looksMasked(phoneMasked)
          ? t("states.urBody", { phone: keepTogether(phoneMasked) })
          : t("states.urBodyNoPhone")
      }
      actions={
        <>
          <Button onClick={onCallAgain} busy={callBusy} busyLabel={t("common.busy")}>
            {t("states.callAgain")}
          </Button>
          <Button variant="plain" size="md" onClick={onChangePhone} disabled={callBusy}>
            {t("claim.editPhone")}
          </Button>
        </>
      }
    />
  );
}
