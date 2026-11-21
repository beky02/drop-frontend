import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { LOCALES, MESSAGES, WCAG } from "./routes";
import { designSystemStories, openStory, type StoryEntry } from "./stories";

/** The story with this id, when the story projects run (none otherwise, so no test is registered). */
const story = (id: string): StoryEntry[] => designSystemStories().filter((s) => s.id === id);

// F03: every design-system story, in Amharic and English, in Chromium on the built Storybook:
// axe (F03 #2), every touch target ≥ 48 × 48 px and Amharic text ≥ 13 px at line-height ≥ 1.5 (F03 #3).
// `pnpm verify` builds Storybook and runs this project (E2E_STORIES=1).

/** Everything a finger can hit. */
const TARGETS =
  "button, a[href], input, select, textarea, summary, [role=button], [role=switch], [role=tab], [role=radio], [role=checkbox]";

for (const story of designSystemStories()) {
  for (const locale of LOCALES) {
    test(`${story.title} › ${story.name} in ${locale}`, async ({ page }) => {
      await openStory(page, story, locale);

      await test.step("no axe violations", async () => {
        const { violations } = await new AxeBuilder({ page })
          .include("#storybook-root")
          .withTags(WCAG)
          .analyze();
        expect(violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`)).toEqual([]);
      });

      await test.step("touch targets are at least 48 × 48 px", async () => {
        const small = await page.evaluate((selector) => {
          const visible = (el: Element) => {
            const box = el.getBoundingClientRect();
            return box.width > 0 && box.height > 0 && getComputedStyle(el).visibility !== "hidden";
          };
          return [...document.querySelectorAll(selector)]
            .filter(visible)
            .map((el) => ({ el, box: el.getBoundingClientRect() }))
            .filter(({ box }) => box.width < 47.5 || box.height < 47.5)
            .map(({ el, box }) => `${el.outerHTML.slice(0, 80)} is ${box.width}×${box.height}`);
        }, TARGETS);
        expect(small).toEqual([]);
      });

      await test.step("nothing is wider than the 360 px screen", async () => {
        const wide = await page.evaluate(() =>
          [...document.querySelectorAll("#storybook-root *, dialog *")]
            .filter((el) => el.getBoundingClientRect().right > window.innerWidth + 0.5)
            .map((el) => el.outerHTML.slice(0, 80)),
        );
        expect(wide).toEqual([]);
      });

      if (locale === "am") {
        await test.step("Amharic text is at least 13 px, line-height at least 1.5 up to 16 px", async () => {
          const bad = await page.evaluate(() => {
            const ethiopic = /[ሀ-፿]/;
            const out: string[] = [];
            for (const el of document.querySelectorAll("#storybook-root *, dialog *")) {
              const own = [...el.childNodes]
                .filter((n) => n.nodeType === Node.TEXT_NODE)
                .map((n) => n.textContent ?? "")
                .join("");
              if (!ethiopic.test(own)) continue;
              const style = getComputedStyle(el);
              if (style.display === "none") continue;
              const size = parseFloat(style.fontSize);
              const line = parseFloat(style.lineHeight);
              if (size < 13) out.push(`"${own.trim()}" is ${size}px`);
              else if (size <= 16 && !(line >= size * 1.5 - 0.01)) {
                out.push(`"${own.trim()}" is ${size}px/${style.lineHeight}`);
              }
            }
            return out;
          });
          expect(bad).toEqual([]);
        });
      }
    });
  }
}

// The sheet's focus trap and Escape are the browser's (<dialog> + showModal); jsdom can't show them.
for (const sheet of story("designsystem-sheet--summary")) {
  for (const locale of LOCALES) {
    test(`Sheet keeps focus off the page, closes on Escape and returns focus to its opener in ${locale}`, async ({
      page,
    }) => {
      await openStory(page, sheet, locale);
      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();

      // The page behind a modal dialog is inert: Tab moves through the sheet (and out to the browser's own UI,
      // which leaves `document.body` active), never to the page's buttons.
      let visitedSheet = 0;
      for (let i = 0; i < 6; i++) {
        await page.keyboard.press("Tab");
        const where = await dialog.evaluate((d) =>
          d.contains(document.activeElement)
            ? "sheet"
            : document.activeElement === document.body
              ? "browser"
              : "page",
        );
        expect(where).not.toBe("page");
        if (where === "sheet") visitedSheet++;
      }
      expect(visitedSheet).toBeGreaterThan(0);

      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();

      const opener = page.getByTestId("sheet-opener");
      await opener.click();
      await expect(dialog).toBeVisible();
      await page.getByRole("button", { name: MESSAGES[locale].common.notNow }).click();
      await expect(dialog).toBeHidden();
      await expect(opener).toBeFocused();
    });
  }
}

// Four amounts share a 360 px row (B2, C9a): each must stay on one line, not wrap to two.
for (const amounts of story("designsystem-chip--amounts")) {
  for (const locale of LOCALES) {
    test(`Amount chips keep each amount on one line at 360 px in ${locale}`, async ({ page }) => {
      await openStory(page, amounts, locale);
      const chips = page.getByRole("group").getByRole("button");
      await expect(chips).toHaveCount(4);
      for (const chip of await chips.all()) {
        const lines = await chip.evaluate((el) => {
          const range = document.createRange();
          range.selectNodeContents(el);
          return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size;
        });
        expect(lines).toBe(1);
      }
    });
  }
}

// Reduced motion (design-spec §3): the phase banner slides down, except when the phone asks for less motion.
for (const phase of story("designsystem-banner--phase")) {
  for (const reducedMotion of ["no-preference", "reduce"] as const) {
    test(`Phase banner animation with prefers-reduced-motion: ${reducedMotion}`, async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion });
      await openStory(page, phase, "en");
      const name = await page
        .getByRole("alert")
        .evaluate((el) => getComputedStyle(el).animationName);
      expect(name).toBe(reducedMotion === "reduce" ? "none" : "banner-in");
    });
  }
}

// F03c: G1's skeleton shimmers, except when the phone asks for less motion (design-spec §3).
for (const loading of story("designsystem-states--g-1-loading")) {
  for (const reducedMotion of ["no-preference", "reduce"] as const) {
    test(`G1 skeleton shimmer with prefers-reduced-motion: ${reducedMotion}`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion });
      await openStory(page, loading, "en");
      const names = await page
        .locator("[data-skeleton] > div")
        .evaluateAll((blocks) => blocks.map((el) => getComputedStyle(el).animationName));
      expect(names.length).toBeGreaterThan(0);
      expect(new Set(names)).toEqual(new Set([reducedMotion === "reduce" ? "none" : "pulse"]));
    });
  }
}

// F03b: the final clock's digits pulse each second, except when the phone asks for less motion (design-spec §3).
for (const final of story("designsystem-clockcapsule--final")) {
  for (const reducedMotion of ["no-preference", "reduce"] as const) {
    test(`Clock pulse with prefers-reduced-motion: ${reducedMotion}`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion });
      await openStory(page, final, "en");
      const digits = page.locator('[data-look="final"] [data-digits]');
      await expect(digits).toBeVisible();
      const name = await digits.evaluate((el) => getComputedStyle(el).animationName);
      expect(name).toBe(reducedMotion === "reduce" ? "none" : "clock-pulse");
    });
  }
}

// The tabs pattern in a real browser: Tab reaches the selected tab only; the arrows and End move and select.
for (const tabs of story("designsystem-tabs--live")) {
  for (const locale of LOCALES) {
    test(`Tabs follow the arrow keys in ${locale}`, async ({ page }) => {
      await openStory(page, tabs, locale);
      const all = page.getByRole("tab");
      await expect(all).toHaveCount(3);
      await page.keyboard.press("Tab");
      await expect(all.nth(0)).toBeFocused();
      await page.keyboard.press("ArrowRight");
      await expect(all.nth(1)).toBeFocused();
      await expect(all.nth(1)).toHaveAttribute("aria-selected", "true");
      await expect(page.getByRole("tabpanel")).toHaveAccessibleName(
        (await all.nth(1).textContent()) ?? "",
      );
      await page.keyboard.press("End");
      await expect(all.nth(2)).toHaveAttribute("aria-selected", "true");
      await page.keyboard.press("ArrowRight");
      await expect(all.nth(0)).toBeFocused(); // wraps
      await page.keyboard.press("Tab");
      await expect(all.nth(1)).not.toBeFocused(); // one Tab stop for the whole list
    });
  }
}

// The nav floats over the page: all of it on the 360 × 800 screen, above the bottom edge; each link centred in one of
// three equal slots, so an icon stays put whichever page is current (design-match D1).
const navStories = ["drops", "wallet", "settings"].flatMap((item) =>
  story(`designsystem-bottomnav--${item}`),
);
for (const nav of navStories) {
  for (const locale of LOCALES) {
    test(`BottomNav › ${nav.name} floats fully on screen in fixed slots in ${locale}`, async ({
      page,
    }) => {
      await openStory(page, nav, locale);
      const viewport = page.viewportSize()!;
      for (const link of await page.getByRole("link").all()) {
        const box = (await link.boundingBox())!;
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
        expect(box.y + box.height).toBeLessThan(viewport.height);
      }
      const slots = await page.getByRole("listitem").evaluateAll((items) =>
        items.map((li) => {
          const slot = li.getBoundingClientRect();
          const link = li.querySelector("a")!.getBoundingClientRect();
          return {
            width: slot.width,
            offCentre: link.x + link.width / 2 - (slot.x + slot.width / 2),
          };
        }),
      );
      expect(slots).toHaveLength(3);
      for (const { width, offCentre } of slots) {
        expect(Math.abs(width - slots[0]!.width)).toBeLessThan(1);
        expect(Math.abs(offCentre)).toBeLessThan(1);
      }
      const current =
        MESSAGES[locale].common.nav[nav.name.toLowerCase() as "drops" | "wallet" | "settings"];
      await expect(page.getByRole("link", { name: current })).toHaveAttribute(
        "aria-current",
        "page",
      );
    });
  }
}
