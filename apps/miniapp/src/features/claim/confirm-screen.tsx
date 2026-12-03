"use client";

// H4 "Check your name and phone" (`/claim`; E1Confirm; F32b): the prize, the recipient's **Full name** and the **Phone
// number** the call desk will call, then **Confirm & request a call** (`POST /awards/{dropId}/claim`, one key per tap,
// the button locked until the answer: rules 2, 5).
// - A phone account types its name (`nameEditable`), checked against `config.claimName` before it is sent (plan D4).
// - A telebirr KYC name is read-only and never sent (sending it is NAME_LOCKED).
// - The number is the user's own, in full: H4 and H5 are the only screens allowed to show it (rule 9).
// After the 200 the claim is read again and H5 replaces this page; a 409 replaces it with H6 and its notice (plan D1).
import { toProblem } from "@drop/api";
import { normalizeMsisdn } from "@drop/core-ts";
import { useT } from "@drop/i18n";
import { Button, PhoneField, TextField } from "@drop/ui/kit";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { useConfig } from "../../config/use-config";
import { useActingAs } from "../../lib/acting-as";
import { checkClaimName } from "./claim-name";
import { ClaimPage, type ClaimDeps, type ClaimScreenProps } from "./claim-route";
import { ClaimPrize } from "./components/claim-prize";
import { useClaimWrites } from "./use-claim-writes";

/** Characters the name field takes beyond `claimName.maxLength` (the rule's line shows for them). */
const NAME_SLACK = 10;

/**
 * The user's own number for the field, grouped as E2 writes it ("+251912345142" → "912 345 142"; 02-rules §12, F66a
 * QA3). The claim sends it normalised (normalizeMsisdn drops the spaces).
 */
const nationalOf = (e164: string | null) => {
  const national = e164 ? e164.replace(/^\+251/, "") : "";
  const parts = /^(\d{3})(\d{3})(\d{3})$/.exec(national);
  return parts ? `${parts[1]} ${parts[2]} ${parts[3]}` : national;
};

/** How long a phone keyboard takes to rise: then Confirm is scrolled into view (F66a, QA3). */
const KEYBOARD_RISE_MS = 350;

export function ConfirmScreen({ claim, drop, linkTo, api, session }: ClaimScreenProps) {
  const t = useT("claimConfirm");
  const router = useRouter();
  const { claimName } = useConfig(api);
  const writes = useClaimWrites({ api, session, dropId: claim.dropId });
  const acting = useActingAs(session);
  // The answer may come after the user left (Back while the button spins) or another account took the session: then it
  // moves nobody anywhere (review Q2; detail-screen's `here`).
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  // A read that shows the claim in another status settles an action whose answer never came: the next tap is a new
  // action with a new key, even if the claim comes back to the status it was sent from (plan D6; F09 review Q1).
  const { forgetOpen } = writes;
  useEffect(() => forgetOpen(), [claim.status, forgetOpen]);
  const formId = useId();
  const nameRef = useRef<HTMLDivElement>(null);
  const phoneRef = useRef<HTMLDivElement>(null);
  const submitRef = useRef<HTMLDivElement>(null);
  /** The scroll that waits for the keyboard to rise: dropped when focus moves on first, or the screen goes (review Q5). */
  const rising = useRef<number | undefined>(undefined);
  const stopRising = () => window.clearTimeout(rising.current);
  useEffect(() => stopRising, []);
  const editable = claim.nameEditable;
  const [name, setName] = useState(claim.recipientName ?? "");
  const [phone, setPhone] = useState(nationalOf(claim.contactPhone));
  /** What the client found before sending; cleared by an edit. */
  const [nameCheck, setNameCheck] = useState<"required" | "rule" | null>(null);
  const [phoneBad, setPhoneBad] = useState(false);
  /** Whether the last send carried a name (a 422 VALIDATION then points at it; plan D5). */
  const [sentName, setSentName] = useState(false);

  const code = writes.claimError ? toProblem(writes.claimError).code : null;
  const nameError =
    nameCheck === "required" || code === "NAME_REQUIRED"
      ? t("nameRequired")
      : nameCheck === "rule" || (code === "VALIDATION" && sentName)
        ? t("nameRule", { min: String(claimName.minLength), max: String(claimName.maxLength) })
        : code === "NAME_LOCKED"
          ? t("nameLocked")
          : undefined;
  // VALIDATION points at the name when one was sent: the phone was checked first, the body has only the two fields,
  // and a key is reused only for the same details, so the name is what the server can still refuse (contract C5).
  const phoneError =
    phoneBad || (code === "VALIDATION" && !sentName) ? t("phoneInvalid") : undefined;
  // A write that may or may not have landed, or failed on the server's side: a line above the button. The codes the
  // fields or the next page show are not repeated here.
  const formError =
    code === null ||
    [
      "VALIDATION",
      "NAME_REQUIRED",
      "NAME_LOCKED",
      "INVALID_STATE",
      "FORBIDDEN",
      "CONSENT_REQUIRED",
    ].includes(code)
      ? null
      : code === "NETWORK"
        ? t("offline")
        : t("saveFailed");

  const focusField = (field: HTMLDivElement | null) => field?.querySelector("input")?.focus();

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (writes.claimPending) return;
    const contactPhone = normalizeMsisdn(phone);
    const check = editable ? checkClaimName(name, claimName) : "ok";
    setNameCheck(check === "ok" ? null : check);
    setPhoneBad(contactPhone === null);
    if (check !== "ok") return focusField(nameRef.current);
    if (contactPhone === null) return focusField(phoneRef.current);
    setSentName(editable);
    const outcome = await writes.confirm(
      editable ? { contactPhone, recipientName: name.trim() } : { contactPhone },
      claim.status,
    );
    if (!mounted.current || !acting.current()) return;
    if (outcome === "done") router.replace(linkTo("/claim/called"));
    else if (outcome === "invalidState") router.replace(linkTo("/claim/status", { refused: "1" }));
  };

  return (
    <form
      id={formId}
      noValidate
      onSubmit={submit}
      className="flex flex-1 flex-col px-page-x pt-s-2 pb-s-7"
    >
      <div className="flex flex-col gap-s-7">
        <ClaimPrize drop={drop} line={t("yourPrize")} tone="grey" />
        <div>
          <h2 className="text-h2 text-text">{t("heading")}</h2>
          <p className="mt-s-2 text-v2-para text-text-3">{t("sub")}</p>
        </div>
        <div ref={nameRef}>
          <TextField
            label={t("nameLabel")}
            // A KYC name is the server's, as it is now (it may change while UNCLAIMED): never a copy (review Q5).
            value={editable ? name : (claim.recipientName ?? "")}
            onChange={(value) => {
              setName(value);
              setNameCheck(null);
              if (code === "NAME_REQUIRED" || code === "VALIDATION") writes.clear();
            }}
            readOnly={!editable}
            autoComplete="name"
            // A little over the rule, so a name too long says so (the rule's line) rather than being cut short.
            maxLength={claimName.maxLength + NAME_SLACK}
            help={editable ? t("nameHelp") : t("nameHelpKyc")}
            {...(nameError ? { error: nameError } : {})}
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
          <p aria-hidden="true" className="text-body-s font-bold text-text">
            {t("phoneLabel")}
          </p>
          <PhoneField
            label={t("phoneLabel")}
            value={phone}
            onChange={(value) => {
              setPhone(value);
              setPhoneBad(false);
              if (code === "VALIDATION") writes.clear();
            }}
            help={t("phoneHelp")}
            {...(phoneError ? { error: phoneError } : {})}
          />
        </div>
      </div>
      <div className="flex-1" />
      <div ref={submitRef} className="mt-s-9 flex flex-col gap-s-4">
        {formError ? (
          <p role="alert" className="text-center text-caption font-semibold text-red-text">
            {formError}
          </p>
        ) : null}
        <Button type="submit" loading={writes.claimPending}>
          {t("cta")}
        </Button>
      </div>
    </form>
  );
}

/** `/claim`'s page (a client component: the page file is a server one, and can't hand a function across). */
export function ConfirmRoute(deps: ClaimDeps) {
  return <ClaimPage path="/claim" screen={(props) => <ConfirmScreen {...props} />} {...deps} />;
}
