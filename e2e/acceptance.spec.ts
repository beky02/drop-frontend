// F36 AC 2: the V2 journey by the handoff's own steps (06-acceptance), in en and am at 360×800, a `checkScreen()` at each
// step (axe, targets, the screenshot). Two halves, because "Run a drop" (the sim) resets the mock to its sample data and
// user (F06h D1): a new account can't carry into it. The first half signs a new number up and ends on Home's first
// visit; the second plays a drop on the fake live server as the sample user, from Home to the claim. A third: a
// signed-out visitor on a drop link logs in from Detail's bar and lands back on that drop (the owner, 29 Nov 2026).
import { codeOf } from "./codes";
import { expect, type Page } from "@playwright/test";
import { FIXTURE_IDS, OWN_PHONE } from "../packages/api/src/mocks/fixtures";
import { checkScreen } from "./check-screen";
import { bridgeIs, NEW_NUMBER } from "./auth";
import { screenUse, test } from "./fixtures";
import { fakeLive, scopeFor, useLiveScope } from "./live";
import { LIVE_DROP, demo, demoOn } from "./live-room";
import { LOCALES, MESSAGES, presetLocale } from "./routes";

/** The mock's right code (packages/api/src/mocks/areas/auth: MOCK_OTP_CODE). */
const RIGHT_CODE = "123456";
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const h1 = (page: Page) => page.getByRole("heading", { level: 1 });

for (const locale of LOCALES) {
  test.describe(`the V2 journey in ${locale} (F36)`, () => {
    test.use(screenUse(locale));

    test(`acceptance-signup-${locale}: Welcome → phone → code → new account → Home's first visit`, async ({
      page,
    }, testInfo) => {
      const copy = MESSAGES[locale];
      await presetLocale(page, locale);
      await bridgeIs(page, "outside"); // signed out, as a phase-1 build starts outside telebirr
      await page.goto("/welcome/");
      await expect(h1(page)).toHaveText(copy.auth.title);
      await checkScreen(page, testInfo, { name: "acceptance-welcome", locale });

      await page.getByRole("link", { name: copy.auth.phone }).click();
      await expect(h1(page)).toHaveText(copy.auth.phone);
      await page.getByRole("textbox", { name: copy.auth.phLabel }).fill(NEW_NUMBER);
      await checkScreen(page, testInfo, { name: "acceptance-phone", locale });

      await page.getByRole("button", { name: copy.auth.send }).click();
      await expect(h1(page)).toHaveText(copy.auth.cdTitle);
      await checkScreen(page, testInfo, { name: "acceptance-code", locale });

      await page.getByRole("textbox").fill(RIGHT_CODE); // submits on the 6th digit
      await expect(h1(page)).toHaveText(copy.auth.pfTitle);
      await page.getByRole("textbox", { name: copy.auth.nickL }).fill("Abebe_7");
      await expect(page.getByText(copy.auth.nickFree).first()).toBeVisible();
      await page.getByText(copy.auth.ageText).click();
      await checkScreen(page, testInfo, { name: "acceptance-profile", locale });

      await page.getByRole("button", { name: copy.auth.create }).click();
      await expect(page).toHaveURL(/:\d+\/$/);
      // Home's first visit: Get started (the checklist), the new account's own.
      await expect(page.getByRole("heading", { name: copy.home.gsTitle })).toBeVisible();
      await checkScreen(page, testInfo, { name: "acceptance-home-first", locale });
    });

    test(`acceptance-drop-${locale}: Home → Detail → Join → Waiting → Live → Result → Claim`, async ({
      page,
      request,
    }, testInfo) => {
      test.setTimeout(240_000);
      const copy = MESSAGES[locale];
      // The bots' randomness fixed (as the demo journey): they give up at their first answer in the last phase. The
      // short drop (F66b item 8): every phase 10 s apart after a 30 s lead, so a loaded Mac's real time isn't the limit.
      await page.addInitScript(() => {
        window.sessionStorage.setItem("drop.mocks.sim.random", "0.1");
        window.sessionStorage.setItem("drop.mocks.sim.short", "on");
      });
      await presetLocale(page, locale);
      await demoOn(page);
      const scope = scopeFor(testInfo);
      await useLiveScope(page, scope);
      await fakeLive(request, scope).reset();
      await page.goto("/");
      await expect(h1(page)).toHaveText(copy.common.navHome);
      await demo(page, "Fast drop (~2 min)"); // the dev panel is English only
      // Phase 1 signs in by phone: no telebirr KYC name, so the claim asks the winner to type theirs (design-spec §2.15).
      await page.evaluate(() => {
        window.__dropMocks!.db.me.displayName = null;
      });

      // Home: the drop under Starting soon.
      const card = page
        .getByRole("region", { name: new RegExp(`^${escape(copy.home.soon)}`) })
        .getByRole("article", { name: /Galaxy A17/ });
      await expect(card).toBeVisible();
      await checkScreen(page, testInfo, { name: "acceptance-home", locale });

      // Detail with the join sheet (its price on the button).
      const etb = (whole: number) => new RegExp(`ETB\\s${whole.toLocaleString("en")}(?![\\d,])`);
      await card
        .getByRole("link")
        .filter({ hasText: etb(10) })
        .click();
      const sheet = page.getByRole("dialog");
      await expect(sheet).toBeVisible();
      await expect(sheet).toContainText(etb(168)); // the most it can cost, before paying (rule 7)
      await checkScreen(page, testInfo, { name: "acceptance-join", locale });

      // Pay → You're in.
      await sheet
        .getByRole("button")
        .filter({ hasText: etb(10) })
        .click();
      await expect(h1(page)).toHaveText(copy.join.joined.title);
      await checkScreen(page, testInfo, { name: "acceptance-joined", locale });

      // The waiting room counts down, then moves into the room by itself.
      await page.getByRole("link", { name: copy.join.joined.toWaiting }).click();
      await expect(h1(page)).toHaveText(copy.waitingRoom.title);
      await expect(page.locator("main")).toContainText(etb(168)); // and again before the first bid
      await checkScreen(page, testInfo, { name: "acceptance-waiting", locale });
      await page.waitForURL(/\/drop\/live\/\?code=DR-[0-9A-Z]{5}$/, { timeout: 60_000 });

      // The live room: the first bid on its tap (no sheet in the room, O38), then bid back in the last phase until no
      // bot answers.
      const bid = page.locator("button[data-state]");
      await expect(page.locator('[data-tone="joined"]')).toBeVisible();
      await checkScreen(page, testInfo, { name: "acceptance-live", locale });
      // Each tap waits for the server's answer (the button leaves sending/checking) before the next look.
      const settled = () =>
        expect(bid).not.toHaveAttribute("data-state", /^(sending|checking)$/, { timeout: 15_000 });
      await bid.click();
      await settled();
      await expect(page.locator('[data-phase="LAST"]')).toBeVisible({ timeout: 90_000 });
      // Bid back while outbid until no bot answers (the bots give up at their first answer here): the result comes at 0:00.
      for (let i = 0; i < 12 && !page.url().includes("/drop/result/"); i += 1) {
        const back = page.locator('button[data-state="back"]');
        if (await back.isVisible()) {
          await back.click();
          await settled().catch(() => undefined); // the drop may end and leave the room meanwhile
        }
        await page.waitForTimeout(3_000); // longer than a bot's answer in LAST (27 % of 10 s)
      }

      // At 0:00 the room goes to the result: the user won; the claim opens H4.
      await page.waitForURL(/\/drop\/result\//, { timeout: 30_000 });
      const won = copy.resultStates.wonTitle.replace("{product}", "Galaxy A17");
      await expect(page.getByRole("heading", { name: won })).toBeVisible();
      await checkScreen(page, testInfo, { name: "acceptance-result", locale });
      await page.getByRole("link", { name: copy.resultStates.claim }).click();
      await expect(page).toHaveURL(new RegExp(`/claim/\\?code=${codeOf(LIVE_DROP)}`));
      await expect(page.getByRole("heading", { name: copy.claimConfirm.heading })).toBeVisible();
      await checkScreen(page, testInfo, { name: "acceptance-claim", locale });
    });

    test(`acceptance-visitor-${locale}: a drop link signed out → Log in or sign up → signed in, back on the drop`, async ({
      page,
    }, testInfo) => {
      const copy = MESSAGES[locale];
      const drop = `/drop/?code=${codeOf(FIXTURE_IDS.lgTv)}`;
      await presetLocale(page, locale);
      await bridgeIs(page, "outside");
      await page.goto(drop);
      const signIn = page.getByRole("link", { name: copy.dropDetail.signIn });
      await expect(signIn).toBeVisible();
      await checkScreen(page, testInfo, { name: "acceptance-visitor-detail", locale });

      await signIn.click();
      // The way back is this drop's own link (its share code when it has one, as Detail's other links).
      await expect(page).toHaveURL(/\/welcome\/\?next=%2Fdrop%2F%3F/);
      const back = new URL(page.url()).searchParams.get("next")!;
      await page.getByRole("link", { name: copy.auth.phone }).click();
      await page.getByRole("textbox", { name: copy.auth.phLabel }).fill(OWN_PHONE.slice(4));
      await page.getByRole("button", { name: copy.auth.send }).click();
      await expect(h1(page)).toHaveText(copy.auth.cdTitle);
      await page.getByRole("textbox").fill(RIGHT_CODE); // the sample user's number: signed in
      await expect(page).toHaveURL(new RegExp(`${escape(back)}$`));
      await expect(h1(page)).toHaveText('LG 55" TV');
      await expect(page.getByRole("link", { name: copy.dropDetail.signIn })).toHaveCount(0);
    });
  });
}
