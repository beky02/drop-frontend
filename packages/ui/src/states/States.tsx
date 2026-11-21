"use client";

import { countdownParts, remainingMs } from "@drop/core-ts";
import { useFormatEtb, useT } from "@drop/i18n";
import { useId, type ReactNode } from "react";
import { Button } from "../button/Button";
import { cx } from "../cx";
import { useNow } from "../hooks/use-now";
import {
  AlertIcon,
  BellIcon,
  DropsIcon,
  LockIcon,
  PauseIcon,
  PhoneMissedIcon,
  WifiOffIcon,
} from "../icons";
import { Sheet, SheetRows } from "../sheet/Sheet";

/**
 * G1–G7 (design-spec §3, §6): one component for every edge state, picked by `state`. Each variant takes only its own
 * props; every button is a callback, and an action that waits for the server has a `…Busy` flag that locks it
 * (rule 2). The screens map error codes to states: network → `offline`, `JOIN_CLOSED` → `joinClosed`, `ON_BREAK` /
 * `EXCLUDED` → `onBreak`, telebirr `FAILED` → `paymentFailed`, claim `UNREACHABLE` → `unreachable`.
 */
export type StatesProps =
  /** G1: drop-card skeletons while the list loads; `slow` adds the slow-network note (the caller times it). */
  | { state: "loading"; count?: number; slow?: boolean }
  /** G2: no drops. `onAlerts` omitted → no alerts button (e.g. alerts are already on). */
  | { state: "empty"; onAlerts?: () => void; alertsBusy?: boolean; onPractice: () => void }
  /** G3: offline. "Try again" re-sends what failed — the caller's (never a new action). */
  | { state: "offline"; onRetry: () => void; retryBusy?: boolean }
  /** G4: telebirr didn't confirm a top-up — a sheet; `amountSantim` is the top-up's amount. */
  | {
      state: "paymentFailed";
      open: boolean;
      onClose: () => void;
      amountSantim: number;
      onRetry: () => void;
      retryBusy?: boolean;
      onChangeAmount: () => void;
    }
  /** G5: joining closed — watch instead, or other drops. */
  | { state: "joinClosed"; onWatch: () => void; onUpcoming: () => void }
  /**
   * G6: on a break until `breakUntil` (ISO, from `/me` or the `ON_BREAK` problem), counted down in server time:
   * `serverOffsetMs` from time sync (0 only where none runs).
   */
  | { state: "onBreak"; breakUntil: string; serverOffsetMs: number; onLimits?: () => void }
  /**
   * G7: the claim team couldn't reach the winner. `phoneMasked` is the user's **own masked** number, shown exactly as
   * given (rule 9: G7 is not E1/E2, so never a full number).
   */
  | {
      state: "unreachable";
      phoneMasked: string;
      onCallAgain: () => void;
      callBusy?: boolean;
      onChangePhone: () => void;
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

/** The icon's circle: its fill and the icon's colour (an icon is never text, so `offline` may colour it). */
const TONES = {
  neutral: "bg-surface text-indigo",
  offline: "bg-surface text-offline",
  danger: "bg-danger-bg text-phase-4",
  pause: "bg-practice-bg text-indigo-2",
  warning: "bg-outbid-bg text-outbid",
} as const;

function StateIcon({ tone, children }: { tone: keyof typeof TONES; children: ReactNode }) {
  return (
    <span
      aria-hidden="true"
      className={cx("flex size-16 shrink-0 items-center justify-center rounded-full", TONES[tone])}
    >
      {children}
    </span>
  );
}

/** A full-screen state: icon, title, body, anything else, then its buttons (one primary, one text). */
function StateLayout({
  icon,
  tone,
  title,
  body,
  children,
  actions,
}: {
  icon: ReactNode;
  tone: keyof typeof TONES;
  title: ReactNode;
  body: ReactNode;
  children?: ReactNode;
  actions?: ReactNode;
}) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className="flex flex-col items-center py-8 text-center">
      <StateIcon tone={tone}>{icon}</StateIcon>
      <h2 id={titleId} className="mt-4 text-title text-indigo">
        {title}
      </h2>
      <p className="mt-2 text-body text-text-2">{body}</p>
      {children}
      {actions ? <div className="mt-6 flex w-full flex-col gap-1">{actions}</div> : null}
    </section>
  );
}

const BIG_ICON = "size-8";

/** G1 — no shimmer under reduced motion: the pulse is `motion-safe:` only. */
function Loading({ count = 2, slow = false }: Props<"loading">) {
  const t = useT("states");
  const block = "rounded-chip bg-surface motion-safe:animate-pulse";
  return (
    <div aria-busy="true" className="flex flex-col gap-3">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} data-skeleton aria-hidden="true" className="rounded-card bg-white p-3">
          <div className={cx(block, "h-40 rounded-btn")} />
          <div className={cx(block, "mt-3 h-6 w-2/3")} />
          <div className={cx(block, "mt-2 h-4 w-1/3")} />
          <div className={cx(block, "mt-3 h-13 rounded-btn")} />
        </div>
      ))}
      {/* Mounted before the note, so screen readers announce it when it appears. */}
      <p role="status" className="text-center text-small text-text-2">
        {slow ? t("loadingSlow") : null}
      </p>
    </div>
  );
}

function Empty({ onAlerts, alertsBusy = false, onPractice }: Props<"empty">) {
  const t = useT("states");
  return (
    <StateLayout
      icon={<DropsIcon className={BIG_ICON} />}
      tone="neutral"
      title={t("emptyTitle")}
      body={t("emptyBody")}
      actions={
        <>
          {onAlerts ? (
            <Button onClick={onAlerts} busy={alertsBusy} icon={<BellIcon />}>
              {t("emptyBtn")}
            </Button>
          ) : null}
          <Button variant="text" size="md" onClick={onPractice} disabled={alertsBusy}>
            {t("emptyLink")}
          </Button>
        </>
      }
    />
  );
}

function Offline({ onRetry, retryBusy = false }: Props<"offline">) {
  const t = useT();
  return (
    <StateLayout
      icon={<WifiOffIcon className={BIG_ICON} />}
      tone="offline"
      title={t("states.offTitle")}
      body={t("states.offBody")}
      actions={
        <Button onClick={onRetry} busy={retryBusy}>
          {t("common.tryAgain")}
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
  onRetry,
  retryBusy = false,
  onChangeAmount,
}: Props<"paymentFailed">) {
  const t = useT("states");
  const etb = useFormatEtb();
  const amount = etb(amountSantim);
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={
        <span className="flex flex-col items-center gap-3 text-center">
          <StateIcon tone="danger">
            <AlertIcon className={BIG_ICON} />
          </StateIcon>
          {t("pfTitle")}
        </span>
      }
      primary={{ label: t("pfRetry", { amount }), onClick: onRetry, busy: retryBusy }}
      secondary={{ label: t("change"), onClick: onChangeAmount }}
    >
      <p className="text-center text-body text-text-2">{t("pfBody")}</p>
      <div className="mt-4">
        <SheetRows rows={[{ label: t("amount"), value: amount }]} />
      </div>
    </Sheet>
  );
}

function JoinClosed({ onWatch, onUpcoming }: Props<"joinClosed">) {
  const t = useT("states");
  return (
    <StateLayout
      icon={<LockIcon className={BIG_ICON} />}
      tone="neutral"
      title={t("closedTitle")}
      body={t("closedBody")}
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

/**
 * G6 — the time left on the server's clock (core-ts `remainingMs` with the caller's offset), from the shared ticker
 * at one second (a seconds display), as days + `h:mm:ss` (`countdownParts`). `0:00` at the end; ending the break
 * (`/me` again) is the caller's.
 */
function OnBreak({ breakUntil, serverOffsetMs, onLimits }: Props<"onBreak">) {
  const t = useT();
  const labelId = useId();
  const clientNowMs = useNow(1000);
  const left = remainingMs({ deadlineMs: Date.parse(breakUntil), clientNowMs, serverOffsetMs });
  const { days, clock } = countdownParts(left);
  return (
    <StateLayout
      icon={<PauseIcon className={BIG_ICON} />}
      tone="pause"
      title={t("states.breakTitle")}
      body={t("states.breakBody")}
      actions={
        onLimits ? (
          <Button variant="text" size="md" onClick={onLimits}>
            {t("live.dailyLink")}
          </Button>
        ) : undefined
      }
    >
      <div className="mt-6 w-full rounded-card bg-white px-4 py-3">
        <p id={labelId} className="text-small text-text-2">
          {t("states.breakEnds")}
        </p>
        <p
          role="timer"
          aria-live="off"
          aria-labelledby={labelId}
          className="text-display text-indigo tabular-nums"
        >
          {t("states.breakLeft", { days, clock })}
        </p>
      </div>
    </StateLayout>
  );
}

/** No-break spaces: the number never splits across two lines at 360 px. The characters shown are the caller's. */
const keepTogether = (text: string) => text.replace(/ /g, " ");

function Unreachable({
  phoneMasked,
  onCallAgain,
  callBusy = false,
  onChangePhone,
}: Props<"unreachable">) {
  const t = useT();
  return (
    <StateLayout
      icon={<PhoneMissedIcon className={BIG_ICON} />}
      tone="warning"
      title={t("states.urTitle")}
      body={t("states.urBody", { phone: keepTogether(phoneMasked) })}
      actions={
        <>
          <Button onClick={onCallAgain} busy={callBusy}>
            {t("states.callAgain")}
          </Button>
          <Button variant="text" size="md" onClick={onChangePhone} disabled={callBusy}>
            {t("claim.editPhone")}
          </Button>
        </>
      }
    />
  );
}
