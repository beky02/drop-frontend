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
  "DesignSystem/Button": ["Primary", "Busy", "Dark", "Secondary", "Text", "Disabled"],
  "DesignSystem/Chip": ["Balance", "FreeBids", "Tag", "Amounts"],
  "DesignSystem/Switch": ["Off", "On", "Saving"],
  "DesignSystem/Sheet": ["Summary", "Busy"],
  "DesignSystem/Toast": ["Info", "Success"],
  "DesignSystem/Banner": ["Phase", "Reconnecting", "Practice"],
  // F03c
  "DesignSystem/Tabs": ["Live", "Results"],
  "DesignSystem/BottomNav": ["Drops", "Wallet", "Settings"],
  "DesignSystem/DropCard": ["Join", "JoinFree", "Enter", "Joined", "Busy"],
  "DesignSystem/LedgerRow": ["History"],
  "DesignSystem/Stepper": ["First", "Middle", "Done"],
  "DesignSystem/States": [
    "G1Loading",
    "G1Slow",
    "G2Empty",
    "G3Offline",
    "G4PaymentFailed",
    "G4Retrying",
    "G5JoinClosed",
    "G6OnBreak",
    "G6OnBreakDays",
    "G7Unreachable",
  ],
  // F02c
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
  // F03c
  "DesignSystem/Button › Secondary": (page) =>
    expect(page.querySelector("button.bg-surface:not([aria-disabled])")).not.toBeNull(),
  "DesignSystem/Tabs › Live": (page) => selectedTab(page, 0),
  "DesignSystem/Tabs › Results": (page) => selectedTab(page, 2),
  "DesignSystem/BottomNav › Drops": (page) => currentLink(page, 0),
  "DesignSystem/BottomNav › Wallet": (page) => currentLink(page, 1),
  "DesignSystem/BottomNav › Settings": (page) => currentLink(page, 2),
  "DesignSystem/DropCard › Join": (page) =>
    expect(page.querySelector("article button:not([aria-busy])")?.textContent).toMatch(
      /^\S.* · ETB 10$/,
    ),
  "DesignSystem/DropCard › JoinFree": (page) =>
    expect(page.querySelector("article")?.textContent).not.toContain("ETB"),
  "DesignSystem/DropCard › Enter": (page) =>
    expect(page.querySelector("article [data-live-dot]")).not.toBeNull(),
  "DesignSystem/DropCard › Joined": (page) =>
    expect(page.querySelector("article button.bg-surface")).not.toBeNull(),
  "DesignSystem/DropCard › Busy": (page) =>
    expect(page.querySelector('article button[aria-busy="true"]')).not.toBeNull(),
  "DesignSystem/LedgerRow › History": (page) => {
    const amounts = [...page.querySelectorAll("li")].map((li) => li.lastElementChild?.textContent);
    expect(amounts).toEqual(["\u2212ETB 8", "\u2212ETB 10", "+ETB 100"]);
  },
  "DesignSystem/Stepper › First": (page) => steps(page, ["current", "todo", "todo"]),
  "DesignSystem/Stepper › Middle": (page) => steps(page, ["done", "current", "todo"]),
  "DesignSystem/Stepper › Done": (page) => steps(page, ["done", "done", "done"]),
  "DesignSystem/States › G1Loading": (page) => {
    expect(page.querySelector('[aria-busy="true"] [data-skeleton]')).not.toBeNull();
    expect(page.querySelector('[role="status"]')?.textContent).toBe("");
  },
  "DesignSystem/States › G1Slow": (page) =>
    expect(page.querySelector('[role="status"]')?.textContent).not.toBe(""),
  "DesignSystem/States › G2Empty": (page) => buttons(page, 2),
  "DesignSystem/States › G3Offline": (page) => buttons(page, 1),
  "DesignSystem/States › G4PaymentFailed": (page) => {
    // The retry button itself carries the amount (not just the row above it).
    expect(page.querySelector("dialog[open] button")?.textContent).toMatch(/^\S.* · ETB 100$/);
    expect(page.querySelector("dialog [aria-busy]")).toBeNull();
  },
  "DesignSystem/States › G4Retrying": (page) =>
    expect(page.querySelector('dialog[open] button[aria-busy="true"]')).not.toBeNull(),
  "DesignSystem/States › G5JoinClosed": (page) => buttons(page, 2),
  // Under a day: the clock only. Days: "6 days · 23:59:59".
  "DesignSystem/States › G6OnBreak": (page) =>
    expect(page.querySelector('[role="timer"]')?.textContent).toMatch(/^\d+:\d\d:\d\d$/),
  "DesignSystem/States › G6OnBreakDays": (page) =>
    expect(page.querySelector('[role="timer"]')?.textContent).toMatch(/^6 \S+ · 23:59:5\d$/),
  "DesignSystem/States › G7Unreachable": (page) =>
    expect(page.textContent?.replace(/\D/g, "")).toBe("251942"),
  // F02c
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

/** A state with exactly this many buttons, none of them busy. */
function buttons(page: HTMLElement, count: number) {
  expect(page.querySelectorAll("section button")).toHaveLength(count);
  expect(page.querySelector("section button[aria-busy]")).toBeNull();
}

/** The steps' states in order; only the current one is `aria-current="step"`. */
function steps(page: HTMLElement, states: string[]) {
  const items = [...page.querySelectorAll<HTMLElement>("ol > li")];
  expect(items.map((item) => item.dataset.state)).toEqual(states);
  expect(items.map((item) => item.getAttribute("aria-current"))).toEqual(
    states.map((state) => (state === "current" ? "step" : null)),
  );
}

/** The n-th tab is the one selected, and its panel is there. */
function selectedTab(page: HTMLElement, n: number) {
  const tabs = [...page.querySelectorAll('[role="tab"]')];
  expect(tabs.map((tab) => tab.getAttribute("aria-selected"))).toEqual(
    tabs.map((_, i) => String(i === n)),
  );
  expect(page.querySelector('[role="tabpanel"]')).not.toBeNull();
}

/** The n-th nav link is the current page, and only it. */
function currentLink(page: HTMLElement, n: number) {
  const links = [...page.querySelectorAll("nav a")];
  expect(links.map((link) => link.getAttribute("aria-current"))).toEqual(
    links.map((_, i) => (i === n ? "page" : null)),
  );
}

/** Stories that show no text by design (their `STATE` check proves what they do show). */
const NO_TEXT = new Set(["DesignSystem/States › G1Loading"]);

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
    // A story allowed to show no text must still be checked for what it does show.
    expect([...NO_TEXT].filter((key) => !(key in STATE))).toEqual([]);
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
          if (!NO_TEXT.has(`${title} › ${name}`))
            expect(container.textContent?.trim()).not.toBe("");
          expect(document.body.textContent).not.toContain("TODO(am)");
          STATE[`${title} › ${name}`]?.(document.body);
        });
      }
    }
  }
});
