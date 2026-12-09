"use client";

// I5's Report a problem (F34c; plan D8): the kit's sheet with the drop the report is about, the category, the message,
// a note and Send; "Sent" with the server's case id replaces the form after the 201. The parent owns the form's values
// and the send (`use-report.ts`), so a closed sheet keeps what was typed until the report is sent.
import type { SupportCaseBody } from "@drop/api";
import { formatCountdown } from "@drop/core-ts";
import { useT } from "@drop/i18n";
import { Button, Sheet } from "@drop/ui/kit";
import { useId } from "react";
import { reportLine } from "./report-error";
import type { ReportDrop } from "./use-report-drop";

export type Category = SupportCaseBody["category"];
export const CATEGORIES = [
  "BID",
  "PAYMENT",
  "PRIZE",
  "ACCOUNT",
  "OTHER",
] as const satisfies readonly Category[];

/** The contract's limit on `message`. */
export const MESSAGE_MAX = 2000;

export type ReportForm = { category: Category | null; message: string };

type ReportSheetProps = {
  open: boolean;
  onClose: () => void;
  drop: ReportDrop | null;
  /** The drop is still being read: Send waits for it, so the report never leaves without it. */
  dropPending: boolean;
  /** The drop's read failed: its line and Try again, and Send waits (quality review Q2). */
  dropFailed: boolean;
  onDropRetry: () => void;
  dropRetrying: boolean;
  form: ReportForm;
  onForm: (form: ReportForm) => void;
  onSend: () => void;
  busy: boolean;
  error: unknown;
  sent: { caseId: string } | null;
  /** On the desktop page (F99): the kit Sheet's centred pop-up from 1024 px (F95's join pop-up). */
  modal?: boolean;
};

export function ReportSheet({
  open,
  onClose,
  drop,
  dropPending,
  dropFailed,
  onDropRetry,
  dropRetrying,
  form,
  onForm,
  onSend,
  busy,
  error,
  sent,
  modal = false,
}: ReportSheetProps) {
  const t = useT("help");
  const common = useT("common");
  const messageId = useId();
  const helpId = useId();
  if (sent) {
    return (
      <Sheet
        open={open}
        onClose={onClose}
        modal={modal}
        title={t("sentTitle")}
        footer={
          <Button variant="primary" onClick={onClose}>
            {t("sentDone")}
          </Button>
        }
      >
        <div role="status" className="flex flex-col gap-s-3 pb-s-4">
          <p className="text-body-s text-text-2">{t("sentBody")}</p>
          <p className="text-caption text-text-3">
            {t.rich("sentRef", {
              caseId: sent.caseId,
              // The id stays in one piece, on its own line when it doesn't fit (design review D1).
              id: (chunks) => (
                <span className="inline-block whitespace-nowrap tabular-nums">{chunks}</span>
              ),
            })}
          </p>
        </div>
      </Sheet>
    );
  }
  const line = reportLine(error);
  const ready = form.category !== null && form.message.trim() !== "" && !dropPending && !dropFailed;
  return (
    <Sheet
      open={open}
      onClose={onClose}
      modal={modal}
      title={t("formTitle")}
      footer={
        <div className="flex flex-col gap-s-4">
          {line ? (
            <p role="alert" className="text-caption font-bold text-red-text">
              {line.key === "generic"
                ? common("errorTitle")
                : line.key === "eRate"
                  ? t("eRate", { time: formatCountdown(line.waitS * 1000) })
                  : t(line.key)}
            </p>
          ) : null}
          <Button variant="primary" onClick={onSend} loading={busy} disabled={!ready}>
            {line ? common("tryAgain") : t("send")}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-s-6 pb-s-4">
        {dropFailed ? (
          <div className="flex flex-col gap-s-3">
            <p role="alert" className="text-caption font-bold text-red-text">
              {common("errorTitle")}
            </p>
            <Button variant="quiet" onClick={onDropRetry} loading={dropRetrying}>
              {common("tryAgain")}
            </Button>
          </div>
        ) : null}
        {drop ? (
          <div className="flex flex-col gap-s-1">
            <p className="text-body-s font-bold text-text">
              {t("formDrop", { product: drop.product, code: drop.code })}
            </p>
            {drop.bidIds ? (
              <p className="text-caption text-text-3">
                {t("formBids", { count: drop.bidIds.length })}
              </p>
            ) : null}
          </div>
        ) : null}
        <fieldset className="flex flex-col gap-s-2">
          <legend className="pb-s-2 text-caption font-bold text-text">{t("about")}</legend>
          <div className="flex flex-wrap gap-x-s-2">
            {CATEGORIES.map((category) => {
              const selected = form.category === category;
              return (
                <label
                  key={category}
                  // The label is the 48 px target; the 36 px pill is drawn inside it (as the kit's filter chips).
                  className="flex min-h-tap-min min-w-tap-min cursor-pointer items-center justify-center rounded-pill has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-indigo"
                >
                  <input
                    type="radio"
                    name="report-category"
                    value={category}
                    checked={selected}
                    onChange={() => onForm({ ...form, category })}
                    className="sr-only"
                  />
                  <span
                    className={
                      selected
                        ? "flex h-chip-h items-center rounded-pill bg-indigo px-s-6 text-caption font-bold text-white"
                        : "flex h-chip-h items-center rounded-pill bg-white px-s-6 text-caption font-semibold text-text inset-shadow-ring-1"
                    }
                  >
                    {t(`cat.${category}`)}
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
        <div className="flex flex-col gap-s-2">
          <label htmlFor={messageId} className="text-caption font-bold text-text">
            {t("message")}
          </label>
          <textarea
            id={messageId}
            value={form.message}
            onChange={(event) => onForm({ ...form, message: event.target.value })}
            maxLength={MESSAGE_MAX}
            rows={5}
            aria-describedby={helpId}
            className="min-h-32 resize-none rounded-v2-card bg-white px-s-6 py-s-4 text-body-s text-text inset-shadow-ring-field outline-none focus:inset-shadow-ring-focus"
          />
          <p id={helpId} className="text-caption text-text-3">
            {t("messageHelp")}
          </p>
        </div>
        <p className="text-caption text-text-3">{t("note")}</p>
      </div>
    </Sheet>
  );
}
