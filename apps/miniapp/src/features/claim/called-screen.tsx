"use client";

// H5 "We'll call you" (`/claim/called`; the owner's final board "Final · Claim · we'll call you", F109): who we'll call
// and on which number (the user's own, in full: H4 and H5 are the only screens allowed to show it, rule 9), What happens
// next, the board's note (and the number calls come from, `config.support.callsFrom`, when sent: plan D5), **See prize
// status** (H6), and "Change name or phone" (H4) while the details can still change. The way back is the frame's
// (the board's arrow, plan D6). From 1024 px the desktop page draws it (desktop/desktop-claim.tsx).
import { useT } from "@drop/i18n";
import { noBreak } from "@drop/ui";
import { Button } from "@drop/ui/kit";
import type { ReactNode } from "react";
import { useConfig } from "../../config/use-config";
import { ShellLink } from "../../shell/shell-link";
import { ClaimPage, type ClaimDeps, type ClaimScreenProps } from "./claim-route";
import styles from "./claim.module.css";
import { NextSteps } from "./components/next-steps";

/** The user's own number grouped as the boards write it: `+251 912 345 142`, never split. */
export function spaced(e164: string) {
  const parts = /^\+251(\d{3})(\d{3})(\d{3})$/.exec(e164);
  return noBreak(parts ? `+251 ${parts[1]} ${parts[2]} ${parts[3]}` : e164);
}

/** The note under the steps: the board's line, then the number calls come from when `/config` sends one (plan D5). */
export function useCalledNote(
  api: ClaimScreenProps["api"],
  strong: string | undefined,
): ReactNode[] {
  const t = useT("claimCallBack");
  const { support } = useConfig(api);
  const lines: ReactNode[] = [t("note")];
  if (support.callsFrom.trim()) {
    lines.push(
      t.rich("from", {
        phone: noBreak(support.callsFrom),
        b: (chunks) => <b className={strong}>{chunks}</b>,
      }),
    );
  }
  return lines;
}

export function CalledScreen({ claim, drop, linkTo, api }: ClaimScreenProps) {
  const t = useT("claimCallBack");
  const note = useCalledNote(api, styles.noteStrong);
  return (
    <div className={styles.called}>
      <span aria-hidden="true" className={styles.callIcon}>
        <PhoneIcon size={34} />
      </span>
      <h1 className={styles.calledTitle}>{t("title")}</h1>
      <p className={styles.calledBody}>
        {t("body", { name: claim.recipientName ?? "", product: drop.product.name })}
      </p>
      {claim.contactPhone ? <p className={styles.number}>{spaced(claim.contactPhone)}</p> : null}
      <NextSteps titled={false} className={styles.calledSteps} />
      <p className={styles.note}>
        <InfoIcon className={styles.noteIcon} />
        <span className={styles.noteText}>
          {note.map((line, index) => (
            <span key={index}>{line}</span>
          ))}
        </span>
      </p>
      <div className={styles.calledActions}>
        <Button href={linkTo("/claim/status") as `/${string}`} Link={ShellLink}>
          {t("status")}
        </Button>
        {claim.detailsEditable ? (
          <ShellLink href={linkTo("/claim")} className={`${styles.change} focus-ring`}>
            {t("edit")}
          </ShellLink>
        ) : null}
      </div>
    </div>
  );
}

export function PhoneIcon({ size }: { size: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" />
    </svg>
  );
}

export function InfoIcon({ className }: { className?: string | undefined }) {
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
      className={className}
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5M12 8h.01" />
    </svg>
  );
}

/** `/claim/called`'s page (a client component: the page file is a server one, and can't hand a function across). */
export function CalledRoute(deps: ClaimDeps) {
  return (
    <ClaimPage path="/claim/called" screen={(props) => <CalledScreen {...props} />} {...deps} />
  );
}
