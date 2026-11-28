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
import { useId, useRef, useState, type FormEvent } from "react";
import { useConfig } from "../../config/use-config";
import { checkClaimName } from "./claim-name";
import { ClaimPage, type ClaimDeps, type ClaimScreenProps } from "./claim-route";
import { ClaimPrize } from "./components/claim-prize";
import { useClaimWrites } from "./use-claim-writes";

/** The national digits of the user's own E.164 number, for the field ("+251912345142" → "912345142"). */
const nationalOf = (e164: string | null) => (e164 ? e164.replace(/^\+251/, "") : "");

export function ConfirmScreen({ claim, drop, linkTo, api, session }: ClaimScreenProps) {
  const t = useT("claimConfirm");
  const router = useRouter();
  const { claimName } = useConfig(api);
  const writes = useClaimWrites({ api, session, dropId: claim.dropId });
  const formId = useId();
  const nameRef = useRef<HTMLDivElement>(null);
  const phoneRef = useRef<HTMLDivElement>(null);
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
            value={name}
            onChange={(value) => {
              setName(value);
              setNameCheck(null);
              if (code === "NAME_REQUIRED" || code === "VALIDATION") writes.clear();
            }}
            readOnly={!editable}
            autoComplete="name"
            maxLength={claimName.maxLength + 10}
            help={editable ? t("nameHelp") : t("nameHelpKyc")}
            {...(nameError ? { error: nameError } : {})}
          />
        </div>
        <div ref={phoneRef} className="flex flex-col gap-s-2">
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
      <div className="mt-s-9 flex flex-col gap-s-4">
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
