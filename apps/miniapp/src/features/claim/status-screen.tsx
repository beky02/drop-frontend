"use client";

// H6 "Prize status" (`/claim/status`; the owner's final board "Final · Claim · prize status", F109; F32b's logic): the
// prize with the recipient and the masked number called (never the full number here, rule 9; the owner, 28 Nov 2026: the
// claim's own `contactPhone`, masked in the app; the board draws it in full: rule 9 wins, F109 plan D2), the timeline
// (plan D8), the delivery-photo switch (plan D7), "Change name or phone" while the details can still change, and Help.
// The same page shows G7 while UNREACHABLE (V1's state: "Call me again", "Change phone number") and the forfeited claim.
// `?refused=1`: H4's write was refused for the claim's state (409), so the notice says it can't be changed in the app.
// The timeline's rows, the photo switch, G7 and the forfeited state are exported for the desktop page (F109 plan D1).
import { toProblem } from "@drop/api";
import { maskOwnMsisdn } from "@drop/core-ts";
import { useDateLine, useT } from "@drop/i18n";
import { States, noBreak, useNow } from "@drop/ui";
import { Button } from "@drop/ui/kit";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId } from "react";
import { useConfig } from "../../config/use-config";
import { ShellLink } from "../../shell/shell-link";
import { ClaimPage, type ClaimDeps, type ClaimScreenProps } from "./claim-route";
import { TIMELINE, timelineStep } from "./claim-view";
import styles from "./claim.module.css";
import { ClaimPrize } from "./components/claim-prize";
import { useClaimWrites } from "./use-claim-writes";
import { usePhotoConsent } from "./use-photo-consent";

export function StatusScreen(props: ClaimScreenProps) {
  const { claim } = props;
  if (claim.status === "UNREACHABLE") return <Unreachable {...props} />;
  if (claim.status === "FORFEITED") return <Forfeited {...props} />;
  return <Timeline {...props} />;
}

/** The user's own number as their own screen shows it, the contract's `phoneMaskedOwn` form, on one line; else none. */
const ownNumber = (e164: string | null) => {
  const masked = e164 === null ? null : maskOwnMsisdn(e164);
  return masked === null ? null : noBreak(masked);
};

/** One step of H6's timeline (plan D8): its title, its line (none when nothing is known), and where the claim is. */
export interface TimelineRow {
  key: (typeof TIMELINE)[number];
  title: string;
  detail: string | null;
  state: "done" | "now" | "next";
}

/**
 * H6's timeline rows, for both layouts: Claim received at `confirmedAt`; the call "within 24 hours" until it is made
 * (none once delivery is agreed: F109 plan D8); the agreed slot, or the board's line; the delivery, or what to bring.
 */
export function useTimeline(claim: ClaimScreenProps["claim"]): TimelineRow[] {
  const t = useT("claimStatus");
  const dateLine = useDateLine();
  const now = useNow(60_000);
  const step = timelineStep(claim.status);
  const nowMs = now ?? Date.parse(claim.confirmedAt ?? claim.claimDeadline);
  const slot = claim.agreedSlot;
  const details: Record<(typeof TIMELINE)[number], string | null> = {
    c1: claim.confirmedAt ? dateLine(claim.confirmedAt, nowMs) : null,
    c2: step <= 1 ? t("c2b") : null,
    c3: slot ? [dateLine(slot.at, nowMs), slot.place].filter(Boolean).join(" · ") : t("c3b"),
    c4: claim.deliveredAt ? dateLine(claim.deliveredAt, nowMs) : t("c4b"),
  };
  return TIMELINE.map((key, index) => ({
    key,
    title: t(key),
    detail: details[key],
    state: index < step ? "done" : index === step ? "now" : "next",
  }));
}

/** The class names a timeline is drawn with: the phone's (claim.module.css) or the desktop's. */
export type TimelineLook = Record<
  | "row"
  | "rail"
  | "mark"
  | "markDone"
  | "markNow"
  | "dot"
  | "line"
  | "lineDone"
  | "rowText"
  | "rowTitle"
  | "rowTitleNext"
  | "rowLine",
  string
>;

/** The timeline's steps: the marks on their rail, each step's title and line; the current step is `aria-current`. */
export function TimelineSteps({
  rows,
  look,
  className,
}: {
  rows: TimelineRow[];
  look: TimelineLook;
  className: string;
}) {
  return (
    <ol className={className}>
      {rows.map((row, index) => {
        const last = index === rows.length - 1;
        return (
          <li
            key={row.key}
            aria-current={row.state === "now" ? "step" : undefined}
            className={look.row}
          >
            <span aria-hidden="true" className={look.rail}>
              <span
                className={`${look.mark} ${
                  row.state === "done" ? look.markDone : row.state === "now" ? look.markNow : ""
                }`}
              >
                {row.state === "done" ? (
                  <TickIcon />
                ) : row.state === "now" ? (
                  <span className={look.dot} />
                ) : null}
              </span>
              {last ? null : (
                <span className={`${look.line} ${row.state === "done" ? look.lineDone : ""}`} />
              )}
            </span>
            <span className={look.rowText}>
              <b className={`${look.rowTitle} ${row.state === "next" ? look.rowTitleNext : ""}`}>
                {row.title}
              </b>
              {row.detail ? <span className={look.rowLine}>{row.detail}</span> : null}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** The prize card's line on H6: the recipient and the masked number called (rule 9: never the full number here). */
export function useWhoLine(claim: ClaimScreenProps["claim"]): string | null {
  const t = useT("claimStatus");
  const masked = ownNumber(claim.contactPhone);
  if (claim.recipientName && masked) return t("who", { name: claim.recipientName, phone: masked });
  return claim.recipientName ?? masked;
}

/**
 * The notice above H6: the 409's (H4 sent the winner here), or an UNCLAIMED claim past its deadline; only while nothing
 * can change in the app, so a link carrying `refused=1` can't make an editable claim say it (review SEC2, Q3).
 */
export function useRefusedNotice(claim: ClaimScreenProps["claim"]): boolean {
  const refused = useSearchParams().get("refused") === "1";
  return !claim.detailsEditable && (refused || claim.status === "UNCLAIMED");
}

function Timeline({ claim, drop, linkTo, api, session }: ClaimScreenProps) {
  const t = useT("claimStatus");
  const rows = useTimeline(claim);
  const who = useWhoLine(claim);
  const notice = useRefusedNotice(claim);
  return (
    <div className={`${styles.body} ${styles.bodyTight}`}>
      {notice ? (
        <p
          role="status"
          className="rounded-v2-card bg-amber-tint p-s-6 text-body-s text-amber-text"
        >
          {t("invalidState")}
        </p>
      ) : null}
      <ClaimPrize drop={drop} line={who} />
      <TimelineSteps
        rows={rows}
        look={styles as TimelineLook}
        className={`${styles.card} ${styles.timeline}`}
      />
      <PhotoSwitch claim={claim} api={api} session={session} />
      <div
        className={`${styles.statusActions} ${claim.detailsEditable ? "" : styles.statusActionsOne}`}
      >
        {claim.detailsEditable ? (
          <Button variant="secondary" href={linkTo("/claim") as `/${string}`} Link={ShellLink}>
            {t("edit")}
          </Button>
        ) : null}
        <Button variant="strong" href="/help/" Link={ShellLink}>
          {t("help")}
        </Button>
      </div>
    </div>
  );
}

/** The class names the photo switch's card is drawn with: the phone's (claim.module.css) or the desktop aside's. */
export type PhotoLook = Record<"card" | "title" | "sub", string>;

const PHONE_PHOTO: PhotoLook = {
  card: `${styles.card} ${styles.photoCard}`,
  title: styles.photoTitle!,
  sub: styles.photoSub!,
};

/**
 * "Show my delivery photo in Recent winners" (plan D7): the server's value, a tap asks for the other one and the switch
 * stays busy until the claim is read again. An API before 0.13.30 has no value: "Coming soon" stands in for the switch.
 */
export function PhotoSwitch({
  claim,
  api,
  session,
  look = PHONE_PHOTO,
}: Pick<ClaimScreenProps, "claim" | "api" | "session"> & { look?: PhotoLook }) {
  const t = useT("claimStatus");
  const id = useId();
  const consent = usePhotoConsent({ api, session, dropId: claim.dropId });
  // Required since 0.13.30, but an API before it answers without it (the deploy order): "Coming soon" then, nothing
  // sent. Retires once every API runs 0.13.30 (F50).
  const checked = (claim as Partial<typeof claim>).showDeliveryPhoto;
  return (
    <div className={look.card}>
      <div className={styles.photoRow}>
        <span className={styles.photoText}>
          <span id={`${id}-label`} className={look.title}>
            {t("share")}
          </span>
          <span id={`${id}-sub`} className={look.sub}>
            {t("shareSub")}
          </span>
        </span>
        {checked === undefined ? (
          <span className={styles.soon}>{t("soon")}</span>
        ) : (
          <button
            type="button"
            role="switch"
            aria-checked={checked}
            aria-labelledby={`${id}-label`}
            aria-describedby={`${id}-sub`}
            aria-busy={consent.busy || undefined}
            aria-disabled={consent.busy || undefined}
            onClick={() => {
              if (!consent.busy) consent.set(!checked);
            }}
            className={`${styles.switch} focus-ring`}
          >
            <span
              aria-hidden="true"
              className={[
                styles.track,
                checked ? styles.trackOn : "",
                consent.busy ? styles.trackBusy : "",
              ].join(" ")}
            >
              <span className={styles.knob} />
            </span>
          </button>
        )}
      </div>
      {consent.failed ? (
        <p role="alert" className={styles.failed}>
          {t("saveFailed")}
        </p>
      ) : null}
    </div>
  );
}

/**
 * G7 (States board): two calls went unanswered; the called number masked (rule 9). Under it, what a "Call me again"
 * that didn't land says (V1's lines, review C1/Q1): no answer or a failure (the next tap of the same action resends its
 * key), or a 409 refused for the claim's state.
 */
export function Unreachable({ claim, linkTo, api, session }: ClaimScreenProps) {
  const t = useT("claimStatus");
  const confirm = useT("claimConfirm");
  const router = useRouter();
  const writes = useClaimWrites({ api, session, dropId: claim.dropId });
  // A new status settles an action whose answer never came (plan D6).
  const { forgetOpen } = writes;
  useEffect(() => forgetOpen(), [claim.status, forgetOpen]);
  const code = writes.callbackError ? toProblem(writes.callbackError).code : null;
  const failure =
    code === null ||
    writes.callbackPending ||
    ["INVALID_STATE", "FORBIDDEN", "CONSENT_REQUIRED"].includes(code)
      ? null
      : code === "NETWORK"
        ? confirm("offline")
        : t("saveFailed");
  return (
    // G7 is the page's body: centred in the space under the app bar, as the States board draws it (F42).
    <div className="flex flex-1 flex-col justify-center px-page-x">
      <States
        state="unreachable"
        // The user's own screen: the contract's own form (F66a D3, the PM).
        phoneMasked={ownNumber(claim.contactPhone)}
        onCallAgain={() => void writes.callAgain(claim.status)}
        callBusy={writes.callbackPending}
        onChangePhone={() => router.push(linkTo("/claim"))}
      />
      <div role="status">
        {writes.invalidState ? (
          <p className="rounded-v2-card bg-amber-tint p-s-6 text-body-s text-amber-text">
            {t("invalidState")}
          </p>
        ) : null}
      </div>
      {failure ? (
        <p role="alert" className="mt-s-4 text-center text-caption font-semibold text-red-text">
          {failure}
        </p>
      ) : null}
    </div>
  );
}

/** The claim ended without a delivery: the period ran out, or the call desk ended it (the contract doesn't say which). */
export function Forfeited({ drop, api }: ClaimScreenProps) {
  const t = useT("claimStatus");
  const states = useT("states");
  const { support } = useConfig(api);
  return (
    <section className="flex flex-col items-center gap-s-5 px-page-x py-s-10 text-center">
      <h2 className="text-h2 text-text">{t("forfeitedTitle")}</h2>
      <p className="text-v2-para text-text-2">
        {t("forfeitedBody", { product: drop.product.name })}
      </p>
      {support.phone.trim() ? (
        <p className="text-caption text-text-3">
          {t.rich("helpLine", {
            phone: noBreak(support.phone),
            b: (chunks) => <b className="text-text">{chunks}</b>,
          })}
        </p>
      ) : null}
      <Button variant="secondary" href="/drops/" Link={ShellLink}>
        {states("nextDrops")}
      </Button>
    </section>
  );
}

function TickIcon() {
  return (
    <svg
      aria-hidden="true"
      width={14}
      height={14}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="text-white"
    >
      <path d="M5 12l5 5 9-10" />
    </svg>
  );
}

/** `/claim/status`'s page (a client component: the page file is a server one, and can't hand a function across). */
export function StatusRoute(deps: ClaimDeps) {
  return (
    <ClaimPage path="/claim/status" screen={(props) => <StatusScreen {...props} />} {...deps} />
  );
}
