// F38: what the old `stories.test.tsx` proved for every story, now in each component's own test. Each state
// renders in Amharic and English; it shows some text (unless it shows none by design), no `TODO(am)`, and passes its
// own check of what that state looks like in the DOM.
import type { Locale } from "@drop/i18n";
import type { ReactElement } from "react";
import { expect, it } from "vitest";
import { renderIntl } from "./render";

export interface StateCase {
  /** The state's name (the old story's: "Busy", "G4PaymentFailed"…). */
  name: string;
  render: () => ReactElement;
  /** What this state looks like in the DOM (the old `STATE` check), given the whole page. */
  check?: (page: HTMLElement) => void;
  /** Shows no text by design (decoration, a loading shape, an image named by its label); `check` proves what it shows. */
  noText?: boolean;
}

export const STATE_LOCALES = ["am", "en"] as const satisfies readonly Locale[];

/** One test per state and language: "<name> renders in am", "<name> renders in en". */
export function itRendersEachState(cases: readonly StateCase[]) {
  for (const { name, render, check, noText = false } of cases) {
    for (const locale of STATE_LOCALES) {
      it(`${name} renders in ${locale}`, () => {
        const { container } = renderIntl(render(), locale);
        if (!noText) expect(container.textContent?.trim()).not.toBe("");
        expect(document.body.textContent).not.toContain("TODO(am)");
        check?.(document.body);
      });
    }
  }
}
