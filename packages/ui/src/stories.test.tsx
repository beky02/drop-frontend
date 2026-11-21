/// <reference types="vite/client" />
import { I18nProvider, type Locale } from "@drop/i18n";
import { composeStories } from "@storybook/react-vite";
import { cleanup, render } from "@testing-library/react";
import type { ComponentType } from "react";
import { afterEach, describe, expect, it } from "vitest";

/**
 * F03 #1: Storybook shows every state. Each component's states — design-spec §3, plus the F03 plan's decisions
 * for the components §3 doesn't spell out — must each have a story, named after the state. A new story file
 * must add its component here, so a state can't go missing unnoticed. e2e/stories.spec.ts then runs axe, the
 * 48 px check and the Amharic check on every one of them in Chromium.
 */
const COVERAGE: Record<string, string[]> = {
  "DesignSystem/Tokens": ["Board"],
  "DesignSystem/Button": ["Primary", "Busy", "Dark", "Text", "Disabled"],
  "DesignSystem/Chip": ["Balance", "FreeBids", "Tag", "Amounts"],
  "DesignSystem/Switch": ["Off", "On", "Saving"],
  "DesignSystem/Sheet": ["Summary", "Busy"],
  "DesignSystem/Toast": ["Info", "Success"],
  "DesignSystem/Banner": ["Phase", "Reconnecting", "Practice"],
  "DesignSystem/Checkbox": ["Unchecked", "Checked", "Disabled"],
  "DesignSystem/ToggleGroup": ["LanguageSwitch", "Disabled"],
};

/**
 * What each state looks like in the DOM, so a story named `Busy` that forgot `busy` fails here rather than only in a
 * screenshot someone has to notice.
 */
const STATE: Record<string, (page: HTMLElement) => void> = {
  "DesignSystem/Button › Busy": (page) =>
    expect(page.querySelector('button[aria-busy="true"]')).not.toBeNull(),
  "DesignSystem/Button › Disabled": (page) =>
    expect(page.querySelector('button[aria-disabled="true"]:not([aria-busy])')).not.toBeNull(),
  "DesignSystem/Switch › Off": (page) =>
    expect(
      page.querySelector('[role="switch"][aria-checked="false"]:not([aria-busy])'),
    ).not.toBeNull(),
  "DesignSystem/Switch › On": (page) =>
    expect(page.querySelector('[role="switch"][aria-checked="true"]')).not.toBeNull(),
  "DesignSystem/Switch › Saving": (page) =>
    expect(page.querySelector('[role="switch"][aria-busy="true"]')).not.toBeNull(),
  "DesignSystem/Chip › Amounts": (page) =>
    expect(page.querySelectorAll('[aria-pressed="true"]')).toHaveLength(1),
  "DesignSystem/Sheet › Summary": (page) => {
    expect(page.querySelector("dialog[open]")).not.toBeNull();
    expect(page.querySelector("dialog [aria-busy]")).toBeNull();
  },
  "DesignSystem/Sheet › Busy": (page) =>
    expect(page.querySelector('dialog[open] button[aria-busy="true"]')).not.toBeNull(),
  "DesignSystem/Toast › Info": (page) =>
    expect(page.querySelector('[role="status"] svg')).not.toBeNull(),
  "DesignSystem/Toast › Success": (page) =>
    expect(page.querySelector('[role="status"] svg')).not.toBeNull(),
  "DesignSystem/Banner › Phase": (page) =>
    expect(page.querySelector('[role="alert"]')).not.toBeNull(),
  "DesignSystem/Checkbox › Unchecked": (page) =>
    expect(page.querySelector('input[type="checkbox"]:not(:checked)')).not.toBeNull(),
  "DesignSystem/Checkbox › Checked": (page) =>
    expect(
      page.querySelector('input[type="checkbox"]:checked:not([aria-disabled])'),
    ).not.toBeNull(),
  "DesignSystem/Checkbox › Disabled": (page) =>
    expect(page.querySelector('input[type="checkbox"][aria-disabled="true"]')).not.toBeNull(),
  "DesignSystem/ToggleGroup › LanguageSwitch": (page) => {
    expect(page.querySelectorAll('[role="group"] [aria-pressed="true"]')).toHaveLength(1);
    expect(page.querySelector('[role="group"] [aria-disabled]')).toBeNull();
  },
  "DesignSystem/ToggleGroup › Disabled": (page) =>
    expect(page.querySelectorAll('[role="group"] [aria-disabled="true"]')).toHaveLength(2),
};

type StoryModule = Parameters<typeof composeStories>[0];
const modules = import.meta.glob<StoryModule>("./**/*.stories.tsx", { eager: true });
const byTitle = new Map(
  Object.entries(modules).map(([path, mod]) => [mod.default.title ?? path, mod] as const),
);

describe("stories", () => {
  afterEach(cleanup);

  it("every state in the coverage table has a story", () => {
    for (const [title, states] of Object.entries(COVERAGE)) {
      const mod = byTitle.get(title);
      expect(mod, `${title} has no stories file`).toBeDefined();
      const stories = Object.keys(composeStories(mod!));
      expect(stories, title).toEqual(expect.arrayContaining(states));
    }
  });

  it("every state check names a story in the coverage table", () => {
    const covered = Object.entries(COVERAGE).flatMap(([title, states]) =>
      states.map((state) => `${title} › ${state}`),
    );
    expect(Object.keys(STATE).filter((key) => !covered.includes(key))).toEqual([]);
  });

  it("every stories file is in the coverage table", () => {
    expect([...byTitle.keys()].filter((title) => !(title in COVERAGE))).toEqual([]);
  });

  for (const [title, mod] of byTitle) {
    // No project annotations: the test wraps each story in the language itself.
    const stories = composeStories(mod) as Record<string, ComponentType>;
    for (const [name, Story] of Object.entries(stories)) {
      for (const locale of ["am", "en"] satisfies Locale[]) {
        it(`${title} › ${name} renders in ${locale}`, () => {
          const { container } = render(
            <I18nProvider locale={locale}>
              <Story />
            </I18nProvider>,
          );
          expect(container.textContent?.trim()).not.toBe("");
          expect(document.body.textContent).not.toContain("TODO(am)");
          STATE[`${title} › ${name}`]?.(document.body);
        });
      }
    }
  }
});
