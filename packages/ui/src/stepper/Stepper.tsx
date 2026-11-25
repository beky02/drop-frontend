"use client";

import { useT } from "@drop/i18n";
import type { ReactNode } from "react";
import { cx } from "../cx";
import { CheckIcon } from "../icons";

type Step = { label: ReactNode; detail?: ReactNode };

type StepperProps = {
  steps: readonly Step[];
  /**
   * The step under way (0-based): the ones before it are done, the ones after it to do. `steps.length` means every
   * step is done.
   */
  current: number;
};

/**
 * The claim steps (E2 "We'll call you", E3 status): an ordered list where done steps have a check (and say "Done"
 * to screen readers), the current one is `aria-current="step"`, and the rest are to do.
 */
export function Stepper({ steps, current }: StepperProps) {
  const t = useT("common");
  return (
    <ol className="flex flex-col">
      {steps.map((step, index) => {
        const state = index < current ? "done" : index === current ? "current" : "todo";
        const last = index === steps.length - 1;
        return (
          <li
            key={index}
            data-state={state}
            aria-current={state === "current" ? "step" : undefined}
            className="relative flex gap-3 pb-5 last:pb-0"
          >
            {last ? null : (
              <span
                aria-hidden="true"
                className="absolute top-8 bottom-0 left-[15px] w-0.5 bg-line"
              />
            )}
            <span
              aria-hidden="true"
              className={cx(
                "flex size-8 shrink-0 items-center justify-center rounded-full text-small font-bold",
                state === "done" && "bg-mint text-indigo",
                state === "current" && "bg-indigo text-white",
                state === "todo" && "border-2 border-line bg-white text-v1-secondary",
              )}
            >
              {state === "done" ? <CheckIcon className="size-4" /> : index + 1}
            </span>
            <div className="min-w-0 pt-1">
              <p
                className={cx(
                  "text-body",
                  state === "current" ? "font-bold text-indigo" : "text-v1-body",
                )}
              >
                {state === "done" ? <span className="sr-only">{t("stepDone")} </span> : null}
                {step.label}
              </p>
              {step.detail ? <p className="text-small text-v1-secondary">{step.detail}</p> : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
