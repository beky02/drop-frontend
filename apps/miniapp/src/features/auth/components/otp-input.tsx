"use client";

// A3's code (F33 AC 3; the boards V2AuthCode, V2AuthCodeError): `length` boxes 56 px tall drawn over one transparent
// `<input autocomplete="one-time-code" inputmode="numeric">`, so the keyboard, paste and the SMS autofill all go to a
// single field. Digits only; a paste fills every box; the last digit hands the code over once (`onComplete`). Where
// the browser has WebOTP, the SMS's code fills it too; leaving the screen aborts that wait.
import { forwardRef, useEffect, useRef, type Ref } from "react";

/** WebOTP's credential (not in every TypeScript DOM lib). */
type OtpCredential = Credential & { code?: string };

export const OtpInput = forwardRef(function OtpInput(
  {
    length,
    value,
    onChange,
    onComplete,
    label,
    describedBy,
    invalid = false,
    disabled = false,
    readOnly = false,
  }: {
    length: number;
    value: string;
    onChange: (value: string) => void;
    /** The full code, once per code that reaches `length` digits. */
    onComplete: (code: string) => void;
    label: string;
    describedBy?: string;
    /** A wrong code: the boxes turn red. */
    invalid?: boolean;
    disabled?: boolean;
    /** While the code is checked: no typing, but focus stays (a wrong code is typed again in place). */
    readOnly?: boolean;
  },
  ref: Ref<HTMLInputElement>,
) {
  const complete = useRef(onComplete);
  complete.current = onComplete;
  const changed = useRef(onChange);
  changed.current = onChange;
  const handedOver = useRef<string | null>(null);

  const take = (raw: string) => {
    const code = raw.replace(/\D/g, "").slice(0, length);
    changed.current(code);
    if (code.length === length && handedOver.current !== code) {
      handedOver.current = code;
      complete.current(code);
    }
    if (code.length < length) handedOver.current = null;
  };
  const takeRef = useRef(take);
  takeRef.current = take;

  useEffect(() => {
    if (typeof window === "undefined" || !("OTPCredential" in window) || !navigator.credentials) {
      return;
    }
    const abort = new AbortController();
    navigator.credentials
      .get({ otp: { transport: ["sms"] }, signal: abort.signal } as CredentialRequestOptions)
      .then((credential) => {
        const code = (credential as OtpCredential | null)?.code;
        if (code) takeRef.current(code);
      })
      .catch(() => {
        // Aborted on leave, or the user dismissed it: typing still works.
      });
    return () => abort.abort();
  }, []);

  return (
    <div role="group" aria-label={label} className="relative">
      <div
        aria-hidden="true"
        // One row of equal boxes, whatever the length: classes, never an inline style (the strict CSP, F42).
        className="grid auto-cols-fr grid-flow-col gap-s-3"
      >
        {Array.from({ length }, (_, index) => {
          const digit = value[index] ?? "";
          const current = index === Math.min(value.length, length - 1) && !disabled;
          return (
            <span
              key={index}
              className={`flex h-14 items-center justify-center rounded-box text-h2 tabular-nums ${
                invalid
                  ? "bg-red-tint text-red-text inset-shadow-ring-error"
                  : current || digit
                    ? "bg-white inset-shadow-ring-focus"
                    : "bg-paper inset-shadow-ring-field"
              }`}
            >
              {digit}
            </span>
          );
        })}
      </div>
      <input
        ref={ref}
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]*"
        value={value}
        disabled={disabled}
        readOnly={readOnly}
        aria-label={label}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        onChange={(event) => take(event.target.value)}
        className="absolute inset-0 h-full w-full cursor-text opacity-0"
      />
    </div>
  );
});
