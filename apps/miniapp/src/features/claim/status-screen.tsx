"use client";

// H6 "Prize status" (`/claim/status`; E3Status; F32b): the prize with the recipient and the masked number called (never
// the full number here, rule 9; the owner, 28 Nov 2026: the claim's own `contactPhone`, masked in the app), the timeline
// (plan D8), the delivery-photo switch (plan D7), "Change name or phone" while the details can still change, and Help.
// The same page shows G7 while UNREACHABLE (V1's state: "Call me again", "Change phone number") and the forfeited claim.
// `?refused=1`: H4's write was refused for the claim's state (409), so the notice says it can't be changed in the app.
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

function Timeline({ claim, drop, linkTo, api, session }: ClaimScreenProps) {
  const t = useT("claimStatus");
  const dateLine = useDateLine();
  const now = useNow(60_000);
  const refused = useSearchParams().get("refused") === "1";
  const masked = ownNumber(claim.contactPhone);
  const step = timelineStep(claim.status);
  const nowMs = now ?? Date.parse(claim.confirmedAt ?? claim.claimDeadline);
  const slot = claim.agreedSlot;
  const details: Record<(typeof TIMELINE)[number], string | null> = {
    c1: claim.confirmedAt ? dateLine(claim.confirmedAt, nowMs) : null,
    c2: masked ? t("c2b", { phone: noBreak(masked) }) : null,
    c3: slot ? [dateLine(slot.at, nowMs), slot.place].filter(Boolean).join(" · ") : t("c3b"),
    c4: claim.deliveredAt ? dateLine(claim.deliveredAt, nowMs) : t("c4b"),
  };
  return (
    <div className="flex flex-1 flex-col gap-s-5 px-page-x pt-s-2 pb-s-7">
      {/* The 409's notice (H4 sent the winner here), or an UNCLAIMED claim past its deadline: only while nothing can change
          in the app, so a link carrying `refused=1` can't make an editable claim say it (review SEC2, Q3). */}
      {!claim.detailsEditable && (refused || claim.status === "UNCLAIMED") ? (
        <p
          role="status"
          className="rounded-v2-card bg-amber-tint p-s-6 text-body-s text-amber-text"
        >
          {t("invalidState")}
        </p>
      ) : null}
      <ClaimPrize
        drop={drop}
        tone="white"
        line={
          claim.recipientName && masked
            ? t("who", { name: claim.recipientName, phone: noBreak(masked) })
            : (claim.recipientName ?? (masked ? noBreak(masked) : ""))
        }
      />
      <ol className="flex flex-col rounded-v2-card bg-white p-s-6">
        {TIMELINE.map((key, index) => {
          const done = index < step;
          const current = index === step;
          const last = index === TIMELINE.length - 1;
          return (
            <li key={key} aria-current={current ? "step" : undefined} className="flex gap-s-5">
              <div className="flex flex-col items-center">
                <span
                  aria-hidden="true"
                  className={`flex size-6.5 shrink-0 items-center justify-center rounded-pill ${
                    done
                      ? "bg-green-text"
                      : current
                        ? "bg-text shadow-[0_0_0_5px_var(--color-indigo-tint)]"
                        : "border-2 border-muted bg-white"
                  }`}
                >
                  {done ? (
                    <TickIcon />
                  ) : current ? (
                    <span className="size-2 rounded-pill bg-white" />
                  ) : null}
                </span>
                {last ? null : (
                  <span
                    aria-hidden="true"
                    className={`min-h-8 w-0.5 flex-1 ${done ? "bg-green-text" : "bg-line"}`}
                  />
                )}
              </div>
              <div className={`pt-0.5 ${last ? "" : "pb-s-5"}`}>
                <p
                  className={`text-v2-body font-bold ${done || current ? "text-text" : "text-text-3"}`}
                >
                  {t(key)}
                </p>
                {details[key] ? <p className="text-caption text-text-3">{details[key]}</p> : null}
              </div>
            </li>
          );
        })}
      </ol>
      <PhotoSwitch claim={claim} api={api} session={session} />
      <div className="flex-1" />
      <div className={`grid gap-s-4 ${claim.detailsEditable ? "grid-cols-2" : "grid-cols-1"}`}>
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

/**
 * "Show my delivery photo in Recent winners" (plan D7): the server's value, a tap asks for the other one and the switch
 * stays busy until the claim is read again. An API before 0.13.30 has no value: "Coming soon" stands in for the switch.
 */
function PhotoSwitch({ claim, api, session }: Pick<ClaimScreenProps, "claim" | "api" | "session">) {
  const t = useT("claimStatus");
  const id = useId();
  const consent = usePhotoConsent({ api, session, dropId: claim.dropId });
  // Required since 0.13.30, but an API before it answers without it (the deploy order): "Coming soon" then, nothing
  // sent. Retires once every API runs 0.13.30 (F50).
  const checked = (claim as Partial<typeof claim>).showDeliveryPhoto;
  return (
    <div className="flex flex-col gap-s-2 rounded-v2-card bg-white px-s-6 py-s-4 inset-shadow-ring-1">
      <div className="flex min-h-12 items-center gap-s-5">
        <span id={`${id}-label`} className="min-w-0 flex-1 text-body-s text-text">
          {t("share")}
        </span>
        {checked === undefined ? (
          <span className="shrink-0 text-caption font-semibold text-text-3">{t("soon")}</span>
        ) : (
          <button
            type="button"
            role="switch"
            aria-checked={checked}
            aria-labelledby={`${id}-label`}
            aria-busy={consent.busy || undefined}
            aria-disabled={consent.busy || undefined}
            onClick={() => {
              if (!consent.busy) consent.set(!checked);
            }}
            className="flex h-12 w-14 shrink-0 items-center justify-center rounded-pill focus-ring"
          >
            <span
              aria-hidden="true"
              className={[
                "flex h-8 w-13 items-center rounded-pill p-1 transition-colors duration-fast ease-standard",
                checked ? "justify-end bg-indigo" : "justify-start bg-muted",
                consent.busy ? "opacity-60" : "",
              ].join(" ")}
            >
              <span className="size-6 rounded-pill bg-white" />
            </span>
          </button>
        )}
      </div>
      {consent.failed ? (
        <p role="alert" className="text-caption font-semibold text-red-text">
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
function Unreachable({ claim, linkTo, api, session }: ClaimScreenProps) {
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
function Forfeited({ drop, api }: ClaimScreenProps) {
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
