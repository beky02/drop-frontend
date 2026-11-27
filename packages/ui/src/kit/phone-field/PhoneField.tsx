"use client";

import { useT } from "@drop/i18n";
import { useId, useRef } from "react";
import { cx } from "../../cx";
import { CloseIcon } from "../icons";

type PhoneFieldProps = {
  /** The national digits the user is typing (their own number: never anyone else's, CLAUDE.md rule 9). */
  value: string;
  /** Every change as typed; the screen checks and normalises it. */
  onChange: (value: string) => void;
  /** The input's name for assistive tech ("Phone number"); the screen shows its own label above. */
  label: string;
  /** A line under the field ("We'll text you a code"). */
  help?: string;
  /** What is wrong ("Enter 9 digits"): a red ring and tint, `aria-invalid`, and this line in place of the help. */
  error?: string;
  /** The hint in the empty field ("9•• ••• •••"). */
  placeholder?: string;
  id?: string;
};

/**
 * The phone number field (V2Auth A2; 05-design-system §4 "PhoneField"): 60 px, a fixed `+251` cell the user can't
 * edit, the national digits, and a clear × once there is text. A field border at 3:1 (the owner, 26 Nov 2026), the
 * 2 px indigo ring while typing; an error makes it red on a red tint (with an outline while focused). It shows only
 * what the user types and formats nothing.
 */
export function PhoneField({
  value,
  onChange,
  label,
  help,
  error,
  placeholder,
  id,
}: PhoneFieldProps) {
  const t = useT("common");
  const ownId = useId();
  const inputId = id ?? ownId;
  const prefixId = `${inputId}-prefix`;
  const lineId = `${inputId}-line`;
  const line = error ?? help;
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="flex flex-col gap-s-3">
      <div
        dir="ltr"
        className={cx(
          "flex h-phone-field-h items-center rounded-v2-card",
          error
            ? "bg-red-tint inset-shadow-ring-error has-[input:focus]:outline-2 has-[input:focus]:outline-offset-2 has-[input:focus]:outline-indigo"
            : "bg-white inset-shadow-ring-field has-[input:focus]:inset-shadow-ring-focus",
        )}
      >
        <span
          id={prefixId}
          lang="en"
          translate="no"
          className="flex h-full shrink-0 items-center border-r border-line pr-s-5 pl-s-6 text-v2-title text-text tabular-nums"
        >
          +251
        </span>
        <input
          ref={input}
          id={inputId}
          type="text"
          inputMode="numeric"
          autoComplete="tel-national"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          aria-label={label}
          aria-invalid={error ? true : undefined}
          // The country code is read with the field, then the help or error line.
          aria-describedby={line ? `${prefixId} ${lineId}` : prefixId}
          className="h-full min-w-0 flex-1 bg-transparent px-s-5 text-h3 text-text tabular-nums outline-none placeholder:text-muted-strong"
        />
        {value ? (
          <button
            type="button"
            aria-label={t("clear")}
            onClick={() => {
              onChange("");
              input.current?.focus();
            }}
            className="mr-s-1 flex size-tap-min shrink-0 items-center justify-center rounded-pill text-muted-strong focus-ring"
          >
            <CloseIcon className="size-4.5" />
          </button>
        ) : null}
      </div>
      {line ? (
        <p
          id={lineId}
          className={cx("text-caption", error ? "font-bold text-red-text" : "text-text-3")}
        >
          {line}
        </p>
      ) : null}
    </div>
  );
}
