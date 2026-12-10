import type { Locator, Page } from "@playwright/test";
// Types only: `window.__dropMocks` (MockControls).
import type {} from "../packages/api/src/mocks/browser";
import { SHEET_ON_HOME, openSheet } from "./auth";
import { checkScreen } from "./check-screen";
import { expect, screenUse, test } from "./fixtures";
import {
  FIRST_TIME_USER,
  LOCALES,
  MESSAGES,
  SIGNED_OUT,
  presetLocale,
  type Locale,
} from "./routes";

// F61: the Terms and Privacy pages at the URLs `/config` serves (`/legal/<page>?lang=en|am`), in a mock build. Each
// opens signed out, signed in and owing consent, shows the owner's English draft under its own "DRAFT for legal
// review" banner, never its source comments (not even in the page source), and is reached from the links on Welcome,
// log in and Me. Sign up shows log in's linked line under its checkbox since F70 (signup-screen.test.tsx). AC 2 (the
// text word for word) is features/legal/legal-screen.test.tsx's.
// F111 (the owner's final boards, phone row 13): the bar "Terms & privacy", the Terms | Privacy switch (it replaces the
// entry: Back still goes where the user came from), the text's title, the numbered sections in one card and the
// Telegram card (the mock's t.me link). The desktop pages are e2e/desktop-legal.spec.ts's.

const DOCS = [
  { doc: "terms", heading: "DROP Terms of Use" },
  { doc: "privacy", heading: "DROP Privacy Notice" },
] as const;
type Doc = (typeof DOCS)[number]["doc"];

const BANNER = /^DRAFT for legal review, 3 Dec 2026\. Not legal advice\./;
const urlOf = (doc: Doc, lang: Locale) => `/legal/${doc}?lang=${lang}`;

/** The page shows `doc`'s draft, at its own URL (no redirect), its bar and switch in `locale`. */
async function showsDraft(page: Page, doc: Doc, locale: Locale) {
  const { heading } = DOCS.find((one) => one.doc === doc)!;
  const copy = MESSAGES[locale].auth;
  await expect(page).toHaveURL(new RegExp(`/legal/${doc}/?\\?lang=${locale}$`));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(copy.legalPage.title);
  const current = page
    .getByRole("navigation", { name: copy.legalPage.title })
    .locator('[aria-current="page"]');
  await expect(current).toHaveText(copy[doc]);
  const article = page.locator("article");
  await expect(article).toHaveAttribute("lang", "en"); // the English draft in both languages, for now
  // The text's own title heads the page (h2: the bar holds the h1), its banner under it.
  await expect(article.getByRole("heading", { level: 2 })).toHaveText(heading);
  await expect(article.getByRole("note").first()).toHaveText(BANNER);
  await expect(article.locator("[data-legal-card] h3").first()).toHaveText(/^1\. /);
  await expect(article).not.toContainText("src:");
}

for (const locale of LOCALES) {
  test.describe(`the legal pages in ${locale}`, () => {
    test.use(screenUse(locale));

    for (const { doc } of DOCS) {
      test(`legal-${doc}-${locale}: signed out, the draft at /config's URL`, async ({
        page,
      }, testInfo) => {
        await presetLocale(page, locale, SIGNED_OUT);
        await page.goto(urlOf(doc, locale));
        await showsDraft(page, doc, locale);
        await page.waitForFunction(() => window.__dropMocks?.ready === true);
        // `/config` has answered: its Telegram chat (the mock's t.me link), in a new tab.
        const telegram = page.locator("[data-telegram]");
        await expect(telegram).toHaveAttribute("href", "https://t.me/drop_support_placeholder");
        await expect(telegram).toHaveAttribute("target", "_blank");
        // The whole page, so the Telegram card under the sections is in the PNG too (design review D2).
        await checkScreen(page, testInfo, { name: `legal-${doc}`, locale, fullPage: true });
      });

      for (const [who, user] of [
        ["signed in", {}],
        ["signed in owing consent (the consent view links here)", FIRST_TIME_USER],
      ] as const) {
        test(`${doc}, ${who}, stays on the page`, async ({ page }) => {
          await presetLocale(page, locale, user);
          await page.goto(urlOf(doc, locale));
          // The session has signed in and read `/me`: a redirect to the consent view would come after this.
          await page.waitForFunction(() =>
            window.__dropMocks?.log.some((entry) => entry.op === "GET /me" && entry.status === 200),
          );
          await showsDraft(page, doc, locale);
          // "Stays" is a claim over time (review Q5): the gate's redirect would land just after `/me`'s answer is read.
          await page.waitForTimeout(1_000);
          await showsDraft(page, doc, locale);
        });
      }
    }
  });
}

test("the page source carries no source comment, and Back goes to the sign-in sheet", async ({
  page,
}) => {
  for (const { doc } of DOCS) {
    const html = await (await page.request.get(urlOf(doc, "en"))).text();
    expect(html).toContain("DRAFT for legal review");
    // React's own `<!--$-->` and `<!-- -->` markers stay; the drafts' `<!-- src: … -->` never reach the page.
    expect(html).not.toContain("src: ");
  }
  await presetLocale(page, "en", SIGNED_OUT);
  await page.goto(urlOf("terms", "en"));
  await page.getByRole("link", { name: MESSAGES.en.common.back }).click();
  // Its fallback, the old A1, opens the sign-in sheet over Home (F79).
  await expect(page).toHaveURL(SHEET_ON_HOME);
});

test("?lang picks the text while the bar keeps the app's language", async ({ page }) => {
  await presetLocale(page, "en", SIGNED_OUT);
  await page.goto(urlOf("privacy", "am"));
  await expect(page).toHaveURL(/\/legal\/privacy\/?\?lang=am$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    MESSAGES.en.auth.legalPage.title,
  );
  await expect(page.locator("article").getByRole("heading", { level: 2 })).toHaveText(
    "DROP Privacy Notice",
  );
});

test("the switch moves between the pages, keeping ?lang, and Back still leaves them (F111 AC 2)", async ({
  page,
}) => {
  await presetLocale(page, "en", SIGNED_OUT);
  await page.goto(urlOf("terms", "en"));
  await showsDraft(page, "terms", "en");
  const nav = page.getByRole("navigation", { name: MESSAGES.en.auth.legalPage.title });
  await nav.getByRole("link", { name: MESSAGES.en.auth.privacy }).click();
  await showsDraft(page, "privacy", "en");
  await nav.getByRole("link", { name: MESSAGES.en.auth.terms }).click();
  await showsDraft(page, "terms", "en");
  // The switch replaced the entry each time: Back goes to the page's fallback (the visit started here), not to Privacy.
  await page.getByRole("link", { name: MESSAGES.en.common.back }).click();
  await expect(page).toHaveURL(SHEET_ON_HOME);
});

/** The Terms and Privacy links on a screen point at the pages, in its language, and each one opens. */
async function linksReachThePages(
  page: Page,
  locale: Locale,
  labels: { terms: string; privacy: string },
  // Where the links are: the sheet's own over the guest Home, whose footer has Terms and Privacy too (F77).
  within: Page | Locator = page,
) {
  const hrefs: Record<Doc, string> = { terms: "", privacy: "" };
  for (const { doc } of DOCS) {
    const link = within.getByRole("link", { name: labels[doc], exact: true });
    await expect(link).toHaveAttribute("target", "_blank");
    // `/config`'s link, once it has answered (until then the app holds its fallback's).
    await expect(link).toHaveAttribute("href", `https://drop.test${urlOf(doc, locale)}`);
    hrefs[doc] = (await link.getAttribute("href"))!;
  }
  // The links open a new tab; here the same tab opens each page (the mock's host is the app's own in a real build).
  for (const { doc } of DOCS) {
    const url = new URL(hrefs[doc]);
    await page.goto(`${url.pathname}${url.search}`);
    await showsDraft(page, doc, locale);
  }
}

for (const locale of LOCALES) {
  test.describe(`the links to the legal pages in ${locale}`, () => {
    test("on the sign-in sheet (F79: Terms in its legal line, Privacy in its trust line)", async ({
      page,
    }) => {
      await openSheet(page, locale);
      await linksReachThePages(
        page,
        locale,
        MESSAGES[locale].auth.signIn,
        page.getByRole("dialog"),
      );
    });

    test("on Me", async ({ page }) => {
      await presetLocale(page, locale);
      await page.goto("/me/");
      await linksReachThePages(page, locale, MESSAGES[locale].me);
    });
  });
}
