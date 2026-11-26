import { checkScreen } from "./check-screen";
import { screenUse, test } from "./fixtures";
import { HOME_STATES, reachHomeDemo, reachHomeState } from "./home";
import { DEMO_PANEL_STATES } from "./live-room";
import { LOCALES } from "./routes";

// A2 Home and G1–G3 (F04a), and the mock build's demo panel on Home (F06h): every state, in en and am (F20e).
for (const locale of LOCALES) {
  test.describe(`Home in ${locale}`, () => {
    test.use(screenUse(locale));
    for (const state of HOME_STATES) {
      test(`home-${state}-${locale}`, async ({ page }, testInfo) => {
        await reachHomeState(page, locale, state);
        await checkScreen(page, testInfo, { name: `home-${state}`, locale });
      });
    }
    for (const state of DEMO_PANEL_STATES) {
      test(`home-demo-${state}-${locale}`, async ({ page }, testInfo) => {
        await reachHomeDemo(page, locale, state);
        await checkScreen(page, testInfo, { name: `home-demo-${state}`, locale });
      });
    }
  });
}
