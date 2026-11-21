import { existsSync, readFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import type { Locale } from "./routes";

/** The built Storybook (`pnpm storybook:build`), served by playwright.config.ts when E2E_STORIES=1. */
export const STORYBOOK_URL = "http://127.0.0.1:6007";
export const STORYBOOK_DIR = "packages/ui/storybook-static";

export type StoryEntry = { id: string; title: string; name: string; type: string };

/**
 * Every design-system story in the built Storybook's index (the same list Storybook shows) — only when the story
 * projects run (`E2E_STORIES=1`, set by `pnpm verify` and `pnpm screens`). Otherwise none, so a plain
 * `playwright test -g …` on a checkout without a Storybook build still collects the other specs.
 */
export function designSystemStories(): StoryEntry[] {
  if (!process.env.E2E_STORIES) return [];
  const index = `${STORYBOOK_DIR}/index.json`;
  if (!existsSync(index)) {
    throw new Error(`${index} is missing: run \`pnpm storybook:build\` first.`);
  }
  const { entries } = JSON.parse(readFileSync(index, "utf8")) as {
    entries: Record<string, StoryEntry>;
  };
  const stories = Object.values(entries).filter(
    (entry) => entry.type === "story" && entry.title.startsWith("DesignSystem/"),
  );
  if (stories.length === 0) throw new Error(`${index} lists no DesignSystem stories.`);
  return stories;
}

/** "designsystem-chip--free-bids" → "DesignSystem-chip-free-bids" (e2e/screenshots/<this>-<locale>.png). */
export function shotName(story: StoryEntry): string {
  const [component, state] = story.id.replace(/^designsystem-/, "").split("--");
  return `DesignSystem-${component}-${state}`;
}

/**
 * Open one story on its own, in a language, and wait until it has rendered in it: `<html lang>` follows the
 * story's I18nProvider, and fonts have loaded. Fails on a render error Storybook would show in its place.
 */
export async function openStory(page: Page, story: StoryEntry, locale: Locale) {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(`/iframe.html?id=${story.id}&viewMode=story&globals=locale:${locale}`);
  await page.locator("#storybook-root > *").first().waitFor();
  await page.waitForFunction((lang) => document.documentElement.lang === lang, locale);
  await page.evaluate(() => document.fonts.ready);
  // Let entrance animations (a sheet sliding up, a banner fading in) finish: axe measures contrast as painted.
  // Endless ones (a spinner) never finish and change nothing axe checks.
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
        .map((a) => a.finished),
    ),
  );
  const shown = await page.locator(".sb-show-errordisplay").count();
  if (shown || errors.length) throw new Error(`${story.id} failed to render: ${errors.join("; ")}`);
}
