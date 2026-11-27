"use client";

import { useId, type InputHTMLAttributes, type ReactNode } from "react";
import { cx } from "../../cx";

/** The native input attributes a screen may set (type, inputMode, autoComplete, maxLength…); the field owns the rest. */
type InputProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "value" | "onChange" | "id" | "className" | "aria-invalid" | "aria-describedby" | "children"
>;

type TextFieldProps = InputProps & {
  /** The visible label above the field ("Nickname"). */
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** A line under the field ("3–20 letters or numbers"). */
  help?: string;
  /** What is wrong ("That nickname is taken"): a red ring, and this line in place of the help. */
  error?: string;
  /** A control inside the field's right end (V2Auth's "Suggest"). */
  trailing?: ReactNode;
  id?: string;
};

/**
 * A labelled text field (V2Auth; 05-design-system §4 "TextField"): 56 px, a field border at 3:1 (the owner, 26 Nov
 * 2026), the 2 px indigo ring while typing; an error makes it red, marks it `aria-invalid` and shows its line, which
 * the input is described by (as it is by the help). With an error the ring stays red, so focus shows as an outline.
 */
export function TextField({
  label,
  value,
  onChange,
  help,
  error,
  trailing,
  id,
  ...input
}: TextFieldProps) {
  const ownId = useId();
  const inputId = id ?? ownId;
  const lineId = `${inputId}-line`;
  const line = error ?? help;
  return (
    <div className="flex flex-col gap-s-2">
      <label htmlFor={inputId} className="text-caption font-bold text-text">
        {label}
      </label>
      <div
        className={cx(
          "flex h-field-h items-center rounded-v2-card bg-white",
          error
            ? "inset-shadow-ring-error has-[input:focus]:outline-2 has-[input:focus]:outline-offset-2 has-[input:focus]:outline-indigo"
            : "inset-shadow-ring-field has-[input:focus]:inset-shadow-ring-focus",
        )}
      >
        <input
          {...input}
          id={inputId}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={line ? lineId : undefined}
          className="h-full min-w-0 flex-1 rounded-v2-card bg-transparent px-s-6 text-body-l text-text outline-none placeholder:text-muted-strong"
        />
        {trailing ? <div className="flex shrink-0 items-center pr-s-3">{trailing}</div> : null}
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
