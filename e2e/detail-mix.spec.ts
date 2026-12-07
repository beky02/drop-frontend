import { join } from "node:path";
import { expect, type Page } from "@playwright/test";
import type {} from "../packages/api/src/mocks/browser";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import { checkScreen, screenshotsDir } from "./check-screen";
import { codeOf } from "./codes";
import { screenUse, test } from "./fixtures";
import { LOCALES, MESSAGES, presetLocale, type Locale } from "./routes";
import { bridgeIs } from "./auth";
import { holdRequests } from "./welcome";

// F90: the owner's MIX boards, "Mix · drop, upcoming (signed in)" and "Mix · business kit, upcoming (signed in)", at
// 360×800 in en and am: the first screen (checkScreen), the page's end scrolled into view (checkScreen), and the whole page
// (a full-page picture for the report). Selam_42 with the sample wallet (ETB 85), four photos on the TV, the support
// chat's link from /config, and two more drops coming up. The kit is the TV drop made a kit of 2 + 2 + 4 items worth
// ETB 230,000 (the board's), its rows only as 0.13.44 has them (F90b brings the rest). The guest is the TV drop signed
// out: Log in or sign up on the bar, no balance line (review D2). On the drop, photo 3 tapped (review D3).
const STATES = ["drop", "kit", "guest"] as const;
type MixState = (typeof STATES)[number];
const { lgTv } = FIXTURE_IDS;

async function reachMix(page: Page, locale: Locale, state: MixState) {
  await presetLocale(page, locale);
  if (state === "guest") await bridgeIs(page, "outside"); // signed out, as a phase-1 build starts outside telebirr
  // Everything held until the mock's db is set up, /config included (its chat link).
  const held = await holdRequests(page, "");
  await page.goto(`/drop/?code=${codeOf(lgTv)}`);
  await held.held();
  await page.waitForFunction(() => window.__dropMocks?.ready === true);
  await page.evaluate(
    ({ state, id }) => {
      const db = window.__dropMocks!.db;
      db.config.support = { ...db.config.support, chatUrl: "https://t.me/drop_support" };
      const tv = db.drops[id]!;
      const photo = (name: string) => `https://cdn.drop.test/products/${name}.svg`;
      // Two more drops in the list (Coming up next), a day and two days after this one.
      [
        ["Game zone kit", "GAMING"],
        ["Barber shop kit", "BARBER"],
      ].forEach(([name, category], i) => {
        const other = `00000000-0000-4000-8000-0000000c0de${i + 1}`;
        const slug = name!.toLowerCase().replace(/[^a-z0-9]+/g, "-");
        const startAt = new Date(Date.parse(tv.startAt) + (i + 1) * 86_400_000).toISOString();
        db.drops[other] = {
          ...structuredClone(tv),
          id: other,
          code: `DR-K1T0${i + 1}`,
          startAt,
          registrationClosesAt: startAt,
          product: {
            ...structuredClone(tv.product),
            id: other.replace(/^.{8}/, "c0000000"),
            name: name!,
            category: category as "GAMING",
            referencePriceSantim: i === 0 ? 23_000_000 : 12_000_000,
            image: photo(slug),
            images: [photo(slug)],
            imageSmall: photo(`${slug}-small`),
            imageMedium: photo(`${slug}-medium`),
            kind: "KIT",
            items: [
              { qty: 2, name: "Smart TV" },
              { qty: 1, name: "Sound bar" },
            ],
          },
        };
      });
      if (state !== "kit") {
        tv.product.images = [
          photo("lg-55-tv"),
          photo("lg-55-tv-side"),
          photo("lg-55-tv-back"),
          photo("lg-55-tv-remote"),
        ];
      } else {
        tv.product = {
          ...tv.product,
          name: "Game zone starter kit",
          category: "GAMING",
          kind: "KIT",
          referencePriceSantim: 23_000_000,
          specs: {},
          image: photo("game-zone-starter-kit"),
          images: [photo("game-zone-starter-kit")],
          imageSmall: photo("game-zone-starter-kit-small"),
          imageMedium: photo("game-zone-starter-kit-medium"),
          items: [
            { qty: 2, name: '43" Smart TV' },
            { qty: 2, name: "PS5 console" },
            { qty: 4, name: "Controller" },
          ],
        };
      }
    },
    { state, id: lgTv },
  );
  await held.release();
  const copy = MESSAGES[locale];
  // The first screen, then the lower blocks' chunk (the kit, the next drops, the help card).
  await expect(page.getByTestId("when")).toBeVisible();
  await expect(page.getByTestId("cost")).toBeAttached();
  await expect(page.getByTestId("next")).toBeAttached();
  await expect(page.getByTestId("help-card")).toBeAttached();
  if (state === "kit") await expect(page.getByTestId("kit")).toBeAttached();
  if (state === "guest") {
    await expect(page.getByRole("button", { name: copy.dropDetail.signIn })).toBeVisible();
    await expect(page.getByTestId("covers")).toHaveCount(0);
    return;
  }
  await expect(page.getByTestId("covers")).toContainText("ETB 85");
  await expect(
    page.getByRole("button", { name: copy.dropDetail.join.replace("{entry}", "ETB 10") }),
  ).toBeVisible();
}

/** Every photo has loaded (they come from the mock worker), above the fold or not. */
async function photosLoaded(page: Page) {
  await page.waitForFunction(() =>
    [...document.images].every((image) => image.complete && image.naturalWidth > 0),
  );
}

for (const locale of LOCALES) {
  test.describe(`the MIX drop page in ${locale} (F90)`, () => {
    test.use(screenUse(locale));
    for (const state of STATES) {
      test(`detail-mix-${state}-${locale}`, async ({ page }, testInfo) => {
        await reachMix(page, locale, state);
        await photosLoaded(page);
        await checkScreen(page, testInfo, { name: `detail-mix-${state}`, locale });
        await page.getByTestId("help-card").scrollIntoViewIfNeeded();
        await checkScreen(page, testInfo, { name: `detail-mix-${state}-end`, locale });
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.screenshot({
          path: join(screenshotsDir(testInfo), `detail-mix-${state}-full-${locale}.png`),
          fullPage: true,
          animations: "disabled",
        });
        if (state !== "drop") return;
        const copy = MESSAGES[locale].dropDetail;
        const third = page
          .getByRole("group", { name: copy.photos })
          .getByRole("button", { name: copy.photoN.replace("{n}", "3") });
        await third.click();
        await expect(third).toHaveAttribute("aria-pressed", "true");
        await photosLoaded(page);
        await checkScreen(page, testInfo, { name: "detail-mix-drop-photo3", locale });
      });
    }
  });
}
