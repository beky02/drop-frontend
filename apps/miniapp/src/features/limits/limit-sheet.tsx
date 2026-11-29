"use client";

import { toProblem, type Schemas } from "@drop/api";
import { useFormatDate, useFormatEtb, useT } from "@drop/i18n";
import { Sheet, noBreak } from "@drop/ui";
import { useId, useState, type FormEvent } from "react";
import {
  FIELDS,
  LIMIT_MAX_SANTIM,
  limitChange,
  wholeEtbToSantim,
  type LimitKind,
} from "./limit-input";
import type { useSetLimit } from "./use-limits";

/**
 * F5's change sheet for one limit (F10a plan D5, D6): a whole amount in birr, a button that says what it would do
 * ("Lower to ETB 200", "Raise to ETB 300") and notes by the contract's rules — "Applies now." or "Takes effect in 24 h."
 * before the confirm. The server's answer is the truth: the sheet closes only when `/me` has been read again, and
 * `onSaved` gets the answer for the page's status line. A refused amount (422) says the range; no answer says so, and
 * the next confirm of the same amount sends the same key. Mount it with a new `key` for each opening, so each starts
 * empty, without the last one's message.
 */
export function LimitSheet({
  kind,
  limits,
  open,
  onClose,
  onSaved,
  write,
}: {
  kind: LimitKind;
  /** `/me.limits` as the server sent it. */
  limits: Schemas["Limits"];
  open: boolean;
  onClose: () => void;
  onSaved: (answer: Schemas["Limits"], kind: LimitKind) => void;
  write: ReturnType<typeof useSetLimit>;
}) {
  const t = useT("limits");
  const tAll = useT();
  const etb = useFormatEtb();
  const formatDate = useFormatDate();
  const inputId = useId();
  const hintId = useId();
  const noteId = useId();
  const [typed, setTyped] = useState("");
  const [problem, setProblem] = useState<"invalid" | "failed" | null>(null);

  const max = LIMIT_MAX_SANTIM[kind];
  const parsed = wholeEtbToSantim(typed);
  const value = parsed !== null && parsed <= max ? parsed : null;
  const change = value === null ? null : limitChange(limits, kind, value);
  const current = limits[FIELDS[kind].limit];
  const range = { min: noBreak(etb(0)), max: noBreak(etb(max)) };
  const amount = value === null ? "" : etb(value);

  const label =
    change === null
      ? t("enterAmount")
      : change.kind === "lower"
        ? t("lowerBtn", { amount })
        : change.kind === "raise"
          ? t("raiseBtn", { amount })
          : t("keepBtn", { amount });

  const notes: string[] = [];
  if (change?.kind === "lower") notes.push(t("lowerNote"));
  if ((change?.kind === "lower" || change?.kind === "keep") && change.cancelsPending !== null) {
    notes.push(t("cancelsPending", { amount: noBreak(etb(change.cancelsPending)) }));
  }
  if (change?.kind === "raise") {
    notes.push(
      change.keepsTime && limits.pendingEffectiveAt
        ? t("raiseKeepsTime", { time: formatDate(limits.pendingEffectiveAt, "startsAt") })
        : t("raiseNote", { current: noBreak(etb(current)) }),
    );
    if (change.restartsOther) notes.push(t(kind === "daily" ? "restartsMonthly" : "restartsDaily"));
  }

  const confirm = () => {
    if (write.isPending) return;
    if (value === null || change === null) {
      setProblem("invalid");
      return;
    }
    if (change.kind === "none") {
      onClose();
      return;
    }
    setProblem(null);
    write.run({ kind, valueSantim: value }).then(
      (answer) => onSaved(answer, kind),
      (error: unknown) => setProblem(toProblem(error).code === "VALIDATION" ? "invalid" : "failed"),
    );
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    confirm();
  };

  const showInvalid = problem === "invalid" || (typed.trim() !== "" && value === null);
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t(kind === "daily" ? "sheetDaily" : "sheetMonthly")}
      primary={{
        label,
        onClick: confirm,
        busy: write.isPending,
        busyLabel: tAll("common.busy"),
      }}
      secondary={{ label: tAll("common.notNow"), onClick: onClose }}
    >
      <form noValidate onSubmit={submit} className="flex flex-col gap-1">
        <label htmlFor={inputId} className="text-caption font-bold text-indigo">
          {t("inputLabel")}
        </label>
        <input
          id={inputId}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={typed}
          onChange={(event) => {
            setTyped(event.target.value);
            setProblem(null);
          }}
          aria-invalid={showInvalid || undefined}
          aria-describedby={`${hintId} ${noteId}`}
          className="min-h-12 rounded-v2-btn border-2 border-text-3 bg-white px-4 text-v2-title text-indigo tabular-nums focus-visible:border-indigo focus-visible:outline-none aria-invalid:border-amber-text"
        />
        <p id={hintId} className="text-caption text-text-3">
          {t("nowRange", { amount: noBreak(etb(current)), ...range })}
        </p>
        <div id={noteId} className="mt-2 flex flex-col gap-1">
          {notes.map((note) => (
            <p key={note} className="text-caption text-indigo">
              {note}
            </p>
          ))}
        </div>
        {/* Always in the tree, so a refusal is read when its text arrives. */}
        <p role="alert" className="text-caption text-amber-text">
          {showInvalid
            ? t("invalid", range)
            : problem === "failed"
              ? tAll("settings.saveFailed")
              : null}
        </p>
      </form>
    </Sheet>
  );
}
