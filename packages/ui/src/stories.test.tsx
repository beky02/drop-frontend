/// <reference types="vite/client" />
import { I18nProvider, type Locale } from "@drop/i18n";
import { ALL_NAMESPACES } from "@drop/i18n/testing";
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
  "DesignSystem/Chip": ["Balance", "Tag", "Amounts"],
  "DesignSystem/Switch": ["Off", "On", "Saving"],
  "DesignSystem/Sheet": ["Summary", "Busy"],
  "DesignSystem/Toast": ["Info", "Success"],
  "DesignSystem/Banner": ["Phase", "Reconnecting", "Practice"],
  // F03c
  "DesignSystem/Tabs": ["Live", "Results"],
  "DesignSystem/BottomNav": ["Drops", "Wallet", "Settings"],
  "DesignSystem/DropCard": [
    "Join",
    "JoinFree",
    "Enter",
    "Joined",
    "Busy",
    "Result",
    "Details",
    "AsLink",
  ],
  // F04a
  "DesignSystem/WinnerRow": ["Recent"],
  "DesignSystem/ProductRow": ["Live"],
  "DesignSystem/LedgerRow": ["History"],
  "DesignSystem/Stepper": ["First", "Middle", "Done"],
  "DesignSystem/States": [
    "G1Loading",
    "G1Slow",
    "G2Empty",
    "G2AlertsOn",
    "G3Offline",
    "G4PaymentFailed",
    "G4Retrying",
    "G4NoRetry",
    "G5JoinClosed",
    "G6OnBreak",
    "G6OnBreakDays",
    "G6OnBreakDate",
    "G6Excluded",
    "G6ExcludedNoEnd",
    "G7Unreachable",
  ],
  // F10a
  "DesignSystem/LimitBar": ["Daily", "Near", "AtLimit", "Pending"],
  "DesignSystem/SettingsRow": ["List"],
  // F02c
  "DesignSystem/Checkbox": ["Unchecked", "Checked", "Disabled"],
  "DesignSystem/ToggleGroup": ["LanguageSwitch", "Disabled"],
  // F03b
  "DesignSystem/ClockCapsule": [
    "Live",
    "Phases",
    "Final",
    "Offline",
    "Paused",
    "PausedNoTime",
    "Ended",
  ],
  "DesignSystem/PhaseBar": ["WarmUp", "Heating", "Hot", "Final", "Offline"],
  // F07a
  "DesignSystem/StartCountdown": ["Counting", "Days", "Starting", "NoOffset"],
  "DesignSystem/PhaseBadge": ["All"],
  "DesignSystem/BidButton": [
    "Ready",
    "Back",
    "Sending",
    "Leading",
    "Topup",
    "TopupPaused",
    "AllUsed",
    "Daily",
    "Monthly",
    "Off",
    "Syncing",
    "Paused",
    "Ended",
    "Practice",
  ],
  "DesignSystem/StatusLine": [
    "NotYet",
    "Practice",
    "Leading",
    "Outbid",
    "Topup",
    "AllUsed",
    "Daily",
    "Monthly",
    "Paused",
    "Ended",
    "Offline",
  ],
  "DesignSystem/SpendBar": ["Start", "Midway", "Maxed", "NearLimit", "AtLimit"],
  "DesignSystem/FeedRow": ["Feed", "Bots"],
  "DesignSystem/LeaderRow": ["Other", "You"],
  // F04b
  "DesignSystem/FeeTable": ["Priced", "Free"],
  "DesignSystem/ActionBar": ["Join"],
  "DesignSystem/ProductPhoto": ["WithTag"],
  // F08a
  "DesignSystem/Confetti": ["Celebrate"],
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
  "DesignSystem/DropCard › Result": (page) =>
    expect(page.querySelector("article button.bg-surface")?.textContent).not.toContain("ETB"),
  "DesignSystem/DropCard › AsLink": (page) => {
    expect(page.querySelector("article button")).toBeNull();
    expect(page.querySelector('article a[href^="/drop/?id="]')?.textContent).toMatch(/ · ETB 10$/);
  },
  "DesignSystem/DropCard › Details": (page) =>
    expect(page.querySelector("article button.bg-surface")?.textContent).not.toContain("ETB"),
  // F04b
  "DesignSystem/FeeTable › Priced": (page) => {
    expect(page.querySelector("tbody tr th")?.textContent).toMatch(/·/);
    expect(page.querySelector("[data-last-total]")?.textContent).toBe("ETB 168");
  },
  "DesignSystem/FeeTable › Free": (page) => {
    expect(page.querySelectorAll("tbody tr")).toHaveLength(10);
    expect(page.querySelector("[data-last-total]")?.textContent).toBe("ETB 158");
  },
  "DesignSystem/ActionBar › Join": (page) =>
    expect(page.querySelector("[data-action-bar] button")?.textContent).toMatch(/ · ETB 10$/),
  "DesignSystem/ProductPhoto › WithTag": (page) => expect(page.querySelector("img")).not.toBeNull(),
  // F08a: the falling pieces, hidden from assistive tech.
  "DesignSystem/Confetti › Celebrate": (page) => {
    expect(page.querySelector('[data-confetti][aria-hidden="true"]')).not.toBeNull();
    expect(page.querySelectorAll("[data-confetti] > span").length).toBeGreaterThan(0);
  },
  "DesignSystem/ProductRow › Live": (page) => {
    expect(page.querySelector("img")?.getAttribute("referrerpolicy")).toBe("no-referrer");
    expect(page.textContent).toContain("Galaxy A17");
  },
  "DesignSystem/WinnerRow › Recent": (page) =>
    expect([...page.querySelectorAll("li")].map((li) => li.textContent)).toEqual([
      "Selam_42Galaxy A17",
      'Abel_77LG 55" TV',
    ]),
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
  "DesignSystem/States › G2AlertsOn": (page) => {
    buttons(page, 1);
    expect(page.querySelector('[role="status"]')?.textContent).not.toBe("");
  },
  "DesignSystem/States › G3Offline": (page) => buttons(page, 1),
  "DesignSystem/States › G4PaymentFailed": (page) => {
    // The retry button itself carries the amount (not just the row above it).
    expect(page.querySelector("dialog[open] button")?.textContent).toMatch(/^\S.* · ETB 100$/);
    expect(page.querySelector("dialog [aria-busy]")).toBeNull();
  },
  "DesignSystem/States › G4Retrying": (page) =>
    expect(page.querySelector('dialog[open] button[aria-busy="true"]')).not.toBeNull(),
  // Only "Change amount": no priced retry, in either language.
  "DesignSystem/States › G4NoRetry": (page) => {
    expect(page.querySelectorAll("dialog[open] button")).toHaveLength(1);
    expect(page.querySelector("dialog[open] button")?.textContent).not.toMatch(/ETB/);
  },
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
  // F03b
  "DesignSystem/ClockCapsule › Live": (page) => clock(page, "live", /^0:5\d$/),
  "DesignSystem/ClockCapsule › Phases": (page) =>
    expect(
      [...page.querySelectorAll('[data-look="live"]')].map((c) =>
        [...c.classList].find((k) => k.startsWith("ring-phase-")),
      ),
    ).toEqual(["ring-phase-1", "ring-phase-2", "ring-phase-3", "ring-phase-4"]),
  "DesignSystem/ClockCapsule › Final": (page) => {
    clock(page, "final", /^0:0\d$/);
    expect(page.querySelector("[data-digits]")).toHaveClass("motion-safe:animate-clock-pulse");
  },
  "DesignSystem/ClockCapsule › Offline": (page) => clock(page, "grey", /^0:3\d$/),
  "DesignSystem/ClockCapsule › Paused": (page) => clock(page, "grey", /^0:45$/),
  "DesignSystem/ClockCapsule › PausedNoTime": (page) => {
    expect(page.querySelector('[data-look="grey"] [data-digits]')).toBeNull();
    expect(page.querySelector('[role="timer"]')?.textContent).not.toMatch(/\d/);
  },
  "DesignSystem/ClockCapsule › Ended": (page) => clock(page, "grey", /^0:00$/),
  // F07a
  "DesignSystem/StartCountdown › Counting": (page) => {
    expect(page.querySelector("[data-digits]")?.textContent).toMatch(/^5:1[34]:\d\d$/);
    expect(page.querySelector("[data-days]")).toBeNull();
  },
  "DesignSystem/StartCountdown › Days": (page) => {
    expect(page.querySelector("[data-days]")?.textContent).toMatch(/^2 (days|ቀን)$/);
    expect(page.querySelector("[data-digits]")?.textContent).toMatch(/^[45]:\d\d:\d\d$/);
  },
  "DesignSystem/StartCountdown › Starting": (page) =>
    expect(page.querySelector("[data-digits]")?.textContent).toBe("0:00"),
  "DesignSystem/StartCountdown › NoOffset": (page) => {
    expect(page.querySelector('[role="timer"]')).toBeNull();
    expect(page.querySelector('[data-countdown="date"]')?.textContent).toMatch(/\d/);
  },
  "DesignSystem/PhaseBar › WarmUp": (page) => phaseBar(page, ["current", "next", "next", "next"]),
  "DesignSystem/PhaseBar › Heating": (page) => phaseBar(page, ["past", "current", "next", "next"]),
  "DesignSystem/PhaseBar › Hot": (page) => phaseBar(page, ["past", "past", "current", "next"]),
  "DesignSystem/PhaseBar › Final": (page) => phaseBar(page, ["past", "past", "past", "current"]),
  "DesignSystem/PhaseBar › Offline": (page) =>
    expect(
      [...page.querySelectorAll("[data-segment]")].every((s) => s.classList.contains("bg-offline")),
    ).toBe(true),
  "DesignSystem/PhaseBadge › All": (page) =>
    expect(
      [...page.querySelectorAll(".rounded-card > span")].map((b) => b.textContent?.split(" · ")[1]),
    ).toEqual(["5:00", "3:00", "1:00", "0:30"]),
  "DesignSystem/BidButton › Ready": (page) => bidButton(page, "tap", / · ETB 2$/),
  "DesignSystem/BidButton › Back": (page) => bidButton(page, "tap", / · ETB 10$/),
  "DesignSystem/BidButton › Sending": (page) => bidButton(page, "busy"),
  "DesignSystem/BidButton › Leading": (page) => bidButton(page, "locked"),
  "DesignSystem/BidButton › Topup": (page) => bidButton(page, "tap", /ETB 100/),
  "DesignSystem/BidButton › TopupPaused": (page) => bidButton(page, "locked"),
  "DesignSystem/BidButton › AllUsed": (page) => bidButton(page, "locked", /10/),
  "DesignSystem/BidButton › Daily": (page) => bidButton(page, "locked"),
  "DesignSystem/BidButton › Off": (page) => bidButton(page, "locked"),
  "DesignSystem/BidButton › Ended": (page) => bidButton(page, "locked"),
  "DesignSystem/BidButton › Syncing": (page) => bidButton(page, "busy", /^Checking|በማረጋገጥ/),
  "DesignSystem/BidButton › Paused": (page) => bidButton(page, "locked"),
  "DesignSystem/BidButton › Monthly": (page) => bidButton(page, "locked"),
  "DesignSystem/BidButton › Practice": (page) => {
    bidButton(page, "tap");
    expect(page.querySelector("button")?.textContent).not.toContain("ETB");
  },
  "DesignSystem/StatusLine › Outbid": (page) => {
    const line = page.querySelector('[data-status="outbid"] > p');
    expect(line).toHaveClass("text-outbid");
    expect(line?.textContent).toContain("Meron_19");
    // Mounted already outbid: nothing to announce (only becoming outbid is, StatusLine.test).
    expect(page.querySelector('[aria-live="assertive"]')?.textContent).toBe("");
  },
  "DesignSystem/StatusLine › Leading": (page) =>
    expect(page.querySelector('[data-status="leading"] > p')).toHaveClass("text-leading"),
  "DesignSystem/StatusLine › Topup": (page) =>
    expect(page.querySelector("[data-status] > p")?.textContent).toMatch(/ETB\s4 · .*ETB\s10$/),
  "DesignSystem/StatusLine › Daily": (page) =>
    expect(page.querySelector("[data-status] > p")?.textContent).toMatch(/ETB\s300/),
  "DesignSystem/StatusLine › Monthly": (page) =>
    expect(page.querySelector("[data-status] > p")?.textContent).toMatch(/ETB\s2,000/),
  "DesignSystem/StatusLine › Offline": (page) =>
    expect(page.querySelector('[data-status="offline"] svg')).toHaveClass("text-offline"),
  "DesignSystem/SpendBar › Start": (page) => spendBar(page, "bg-indigo", null),
  "DesignSystem/SpendBar › Midway": (page) => spendBar(page, "bg-indigo", null),
  "DesignSystem/SpendBar › Maxed": (page) => spendBar(page, "bg-outbid", null),
  "DesignSystem/SpendBar › NearLimit": (page) => spendBar(page, "bg-indigo", "near"),
  "DesignSystem/SpendBar › AtLimit": (page) => spendBar(page, "bg-indigo", "at"),
  "DesignSystem/FeedRow › Feed": (page) => {
    const rows = page.querySelectorAll("ul > li");
    expect(rows).toHaveLength(5);
    expect(page.querySelectorAll("li[data-you]")).toHaveLength(1);
  },
  "DesignSystem/FeedRow › Bots": (page) => expect(page.textContent).not.toMatch(/\u2022/), // bots never show a number
  "DesignSystem/LeaderRow › Other": (page) => expect(page.querySelector("[data-you]")).toBeNull(),
  "DesignSystem/LeaderRow › You": (page) =>
    expect(page.querySelector("[data-you]")).toHaveClass("bg-leading-bg"),
};

/** A clock in this look, showing these digits. */
function clock(page: HTMLElement, look: string, digits: RegExp) {
  expect(page.querySelector("[data-look]")?.getAttribute("data-look")).toBe(look);
  expect(page.querySelector("[data-digits]")?.textContent).toMatch(digits);
}

/** The phase bar's segments in order. */
function phaseBar(page: HTMLElement, segments: string[]) {
  expect(
    [...page.querySelectorAll<HTMLElement>("[data-segment]")].map((s) => s.dataset.segment),
  ).toEqual(segments);
}

/** The bid button: tappable, busy (sending) or locked; and its label, when given. */
function bidButton(page: HTMLElement, kind: "tap" | "busy" | "locked", label?: RegExp) {
  const button = page.querySelector("button")!;
  expect(button.getAttribute("aria-busy")).toBe(kind === "busy" ? "true" : null);
  expect(button.getAttribute("aria-disabled")).toBe(kind === "tap" ? null : "true");
  if (label) expect(button.textContent).toMatch(label);
}

/** The spend bar's fill colour and its today line (none, near or at the limit). */
function spendBar(page: HTMLElement, fill: string, today: string | null) {
  expect(page.querySelector("[data-fill]")).toHaveClass(fill);
  expect(page.querySelector("[data-today]")?.getAttribute("data-today") ?? null).toBe(today);
}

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
const NO_TEXT = new Set([
  "DesignSystem/States › G1Loading",
  // Decoration over a photo: no text, nothing to read.
  "DesignSystem/Confetti › Celebrate",
  // An image named by its phase (aria-label), no text of its own.
  ...["WarmUp", "Heating", "Hot", "Final", "Offline"].map((s) => `DesignSystem/PhaseBar › ${s}`),
]);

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
            <I18nProvider messages={ALL_NAMESPACES} locale={locale}>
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
