"use client";

// H5 "We'll call you" (`/claim/called`; E2CallBack; F32b): who we'll call and on which number (the user's own, in full:
// H4 and H5 are the only screens allowed to show it, rule 9), the three steps, the number calls come from
// (`config.support.callsFrom`, plan D9), the PIN line, **See prize status** (H6), and "Change name or phone" (H4) while
// the details can still change (plan D10).
import { noBreak } from "@drop/ui";
import { useT } from "@drop/i18n";
import { Button, CloseIcon } from "@drop/ui/kit";
import { useConfig } from "../../config/use-config";
import { ShellLink } from "../../shell/shell-link";
import { ClaimPage, type ClaimDeps, type ClaimScreenProps } from "./claim-route";

/** The user's own number grouped as the boards write it: `+251 912 345 142`, never split. */
export function spaced(e164: string) {
  const parts = /^\+251(\d{3})(\d{3})(\d{3})$/.exec(e164);
  return noBreak(parts ? `+251 ${parts[1]} ${parts[2]} ${parts[3]}` : e164);
}

export function CalledScreen({ claim, drop, linkTo, api }: ClaimScreenProps) {
  const t = useT("claimCallBack");
  const common = useT("common");
  const { support } = useConfig(api);
  const steps = [t("s1"), t("s2"), t("s3")];
  return (
    <div className="flex flex-1 flex-col px-page-x pb-s-7">
      {/* The way out once the claim is sent (the owner, 3 Dec 2026; E2 draws none): Home, as You're in's Close. The
          bar's 52 px plus the 12 px below keep the icon where the board puts it (64 px down). */}
      <div className="-mr-s-3 flex h-13 items-center justify-end">
        <ShellLink
          href="/"
          aria-label={common("close")}
          className="flex size-12 items-center justify-center rounded-full text-text focus-ring"
        >
          <CloseIcon className="size-5.5" />
        </ShellLink>
      </div>
      <div className="flex flex-col items-center gap-s-5 pt-3 text-center">
        <span
          aria-hidden="true"
          className="flex size-19 items-center justify-center rounded-pill bg-green-tint text-green-text"
        >
          <PhoneIcon />
        </span>
        <h1 className="mt-s-3 text-h1 text-text">{t("title")}</h1>
        <p className="text-v2-para text-text-2">
          {t("body", { name: claim.recipientName ?? "", product: drop.product.name })}
        </p>
        {claim.contactPhone ? (
          <p className="inline-flex min-h-10 items-center rounded-md bg-line-soft px-s-6 text-v2-body font-bold text-text tabular-nums">
            {spaced(claim.contactPhone)}
          </p>
        ) : null}
      </div>
      <ol className="mt-s-9 flex flex-col rounded-v2-card bg-line-soft px-s-6 py-s-1">
        {steps.map((step, index) => (
          <li
            key={step}
            className={`flex min-h-13 items-center gap-s-5 ${index < steps.length - 1 ? "border-b border-line" : ""}`}
          >
            <b
              aria-hidden="true"
              className={`flex size-6.5 shrink-0 items-center justify-center rounded-pill text-caption ${
                index === 0 ? "bg-text text-white" : "bg-white text-text inset-shadow-ring-1"
              }`}
            >
              {index + 1}
            </b>
            <span className="text-body-s text-text">{step}</span>
          </li>
        ))}
      </ol>
      <p className="mt-s-5 flex items-start gap-s-3 text-caption text-text-3">
        <InfoIcon />
        <span className="flex flex-col">
          {support.callsFrom.trim() ? (
            <span>
              {t.rich("from", {
                phone: noBreak(support.callsFrom),
                b: (chunks) => <b className="text-text">{chunks}</b>,
              })}
            </span>
          ) : null}
          <span>{t("never")}</span>
        </span>
      </p>
      <div className="flex-1" />
      <div className="mt-s-9 flex flex-col gap-s-3">
        <Button href={linkTo("/claim/status") as `/${string}`} Link={ShellLink}>
          {t("status")}
        </Button>
        {claim.detailsEditable ? (
          <ShellLink
            href={linkTo("/claim")}
            className="flex min-h-12 items-center justify-center rounded-v2-btn text-v2-body font-bold text-text focus-ring"
          >
            {t("edit")}
          </ShellLink>
        ) : null}
      </div>
    </div>
  );
}

function PhoneIcon() {
  return (
    <svg
      width={36}
      height={36}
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

function InfoIcon() {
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
      className="mt-0.5 shrink-0"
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
