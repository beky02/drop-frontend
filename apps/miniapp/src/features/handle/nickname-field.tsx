"use client";

// The nickname field (F30c's rename sheet; F33's sign-up adds Suggest in `trailing`): the kit TextField with the check's
// line under it. A rule or TAKEN is the field's error (red, `aria-invalid`, the input described by it); checking and
// free are its help, and also said once in a polite status region, so a screen reader hears the answer without moving.
import type { Schemas } from "@drop/api";
import { useT } from "@drop/i18n";
import { TextField } from "@drop/ui/kit";
import type { ReactNode } from "react";
import { reasonLine } from "./handle-lines";
import type { HandleCheck } from "./use-handle-check";

export function NicknameField({
  value,
  onChange,
  check,
  rule,
  help,
  error,
  trailing,
  disabled,
}: {
  value: string;
  onChange: (value: string) => void;
  check: HandleCheck;
  rule: Pick<Schemas["TextRule"], "minLength" | "maxLength">;
  /** The screen's line when the check has nothing to say ("This is your nickname now"). */
  help?: string;
  /** A refusal the screen got for this value (the rename's own answer), over the check's line. */
  error?: string;
  trailing?: ReactNode;
  disabled?: boolean;
}) {
  const t = useT("auth");
  const checkError =
    check.kind === "taken"
      ? t("nickTaken")
      : check.kind === "invalid"
        ? reasonLine(t, check.reason, rule)
        : undefined;
  const status =
    check.kind === "checking"
      ? t("nickChecking")
      : check.kind === "free"
        ? t("nickFree")
        : undefined;
  const shownError = error ?? checkError;
  return (
    <>
      <TextField
        label={t("nickL")}
        value={value}
        onChange={onChange}
        {...(shownError ? { error: shownError } : {})}
        {...(!shownError && (status ?? help) ? { help: status ?? help } : {})}
        {...(trailing ? { trailing } : {})}
        autoComplete="off"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="done"
        disabled={disabled}
      />
      <p role="status" className="sr-only">
        {shownError ? "" : (status ?? "")}
      </p>
    </>
  );
}
