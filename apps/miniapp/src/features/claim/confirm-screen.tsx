"use client";

// H4 "Check your name and phone" (`/claim`; the owner's final board "Final · Claim your prize · check name and phone",
// F109; F32b's logic in use-confirm-form.ts): the prize card (YOU WON, the product, the won line from the result), the
// recipient's **Full name** and the **Phone number** the call desk will call, What happens next, **Confirm & request a
// call** and **Not now**. From 1024 px the desktop page draws the same form (desktop/desktop-claim.tsx).
import { useT } from "@drop/i18n";
import { Button, PhoneField, TextField } from "@drop/ui/kit";
import { useEffect, useId, useRef } from "react";
import { ShellLink } from "../../shell/shell-link";
import { BACK, ClaimPage, type ClaimDeps, type ClaimScreenProps } from "./claim-route";
import styles from "./claim.module.css";
import { ClaimPrize } from "./components/claim-prize";
import { NextSteps } from "./components/next-steps";
import { useConfirmForm } from "./use-confirm-form";
import { useWonLine } from "./use-won-line";

/** How long a phone keyboard takes to rise: then Confirm is scrolled into view (F66a, QA3). */
const KEYBOARD_RISE_MS = 350;

/** The board's pencil at the end of a field the user can change (decorative: the field is labelled). */
export function PencilMark({ className }: { className?: string | undefined }) {
  return (
    <span aria-hidden="true" className={className}>
      <svg
        width={18}
        height={18}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M4 20h4L19 9l-4-4L4 16v4z" />
        <path d="M13.5 6.5l4 4" />
      </svg>
    </span>
  );
}

export function ConfirmScreen(props: ClaimScreenProps) {
  const { claim, drop, api } = props;
  const t = useT("claimConfirm");
  const nameRef = useRef<HTMLDivElement>(null);
  const phoneRef = useRef<HTMLDivElement>(null);
  const form = useConfirmForm(props, { name: nameRef, phone: phoneRef });
  const wonLine = useWonLine({ api, dropId: claim.dropId });
  const formId = useId();
  const submitRef = useRef<HTMLDivElement>(null);
  /** The scroll that waits for the keyboard to rise: dropped when focus moves on first, or the screen goes (review Q5). */
  const rising = useRef<number | undefined>(undefined);
  const stopRising = () => window.clearTimeout(rising.current);
  useEffect(() => stopRising, []);
  return (
    <form id={formId} noValidate onSubmit={form.submit} className={styles.body}>
      <ClaimPrize drop={drop} won line={wonLine} />
      <div>
        <h2 className={styles.heading}>{t("heading")}</h2>
        <p className={styles.sub}>{t("sub")}</p>
      </div>
      <div ref={nameRef}>
        <TextField
          label={t("nameLabel")}
          value={form.nameValue}
          onChange={form.onName}
          readOnly={!form.editable}
          autoComplete="name"
          maxLength={form.nameMaxLength}
          help={form.editable ? t("nameHelp") : t("nameHelpKyc")}
          {...(form.editable ? { trailing: <PencilMark className={styles.pencil} /> } : {})}
          {...(form.nameError ? { error: form.nameError } : {})}
        />
      </div>
      <div
        ref={phoneRef}
        className="flex flex-col gap-s-2"
        // With the keyboard up (a 360 × 460 viewport), Confirm stays reachable: scrolled into view once it has risen.
        onFocus={() => {
          stopRising();
          rising.current = window.setTimeout(
            () => submitRef.current?.scrollIntoView?.({ block: "nearest", behavior: "smooth" }),
            KEYBOARD_RISE_MS,
          );
        }}
        onBlur={stopRising}
      >
        <p aria-hidden="true" className={styles.phoneLabel}>
          {t("phoneLabel")}
        </p>
        <PhoneField
          label={t("phoneLabel")}
          value={form.phone}
          onChange={form.onPhone}
          help={t("phoneHelp")}
          {...(form.phoneError ? { error: form.phoneError } : {})}
        />
      </div>
      <NextSteps titled />
      <div ref={submitRef} className={styles.actions}>
        {form.formError ? (
          <p role="alert" className="text-center text-caption font-semibold text-red-text">
            {form.formError}
          </p>
        ) : null}
        <Button type="submit" loading={form.pending}>
          {t("cta")}
        </Button>
        <ShellLink href={BACK} className={`${styles.later} focus-ring`}>
          {t("later")}
        </ShellLink>
      </div>
    </form>
  );
}

/** `/claim`'s page (a client component: the page file is a server one, and can't hand a function across). */
export function ConfirmRoute(deps: ClaimDeps) {
  return <ClaimPage path="/claim" screen={(props) => <ConfirmScreen {...props} />} {...deps} />;
}
