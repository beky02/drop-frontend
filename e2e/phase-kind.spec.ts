// F46 (0.13.28): the room names a phase by its `kind` only. A 6–8-phase drop's phases come with `kind: null`, and during
// a deploy a phase may come without one: either way no phase word and no red, the reset clause alone (no new copy).
import { SAMPLE_PHASES_UNNAMED } from "../packages/live/src/testing/index";
import { checkScreen } from "./check-screen";
import { codeOf } from "./codes";
import { expect, screenUse, test } from "./fixtures";
import { AT, LEADING_YOU, LIVE_DROP, openRoom } from "./live-room";
import { MESSAGES, type Locale } from "./routes";
import { holdRequests } from "./welcome";

for (const locale of ["en", "am"] as Locale[]) {
  test.describe(`the phase word in ${locale} (F46)`, () => {
    test.use(screenUse(locale));

    test(`a six-phase drop (kind null on the socket, one phase missing kind in REST): no phase word, the reset clause alone (${locale})`, async ({
      page,
      request,
    }, testInfo) => {
      const copy = MESSAGES[locale];
      // The same drop over REST (the room's fallback for a phase's kind): six phases, all null, and the current one
      // without its `kind`, as a deploy might send it. Set before the room reads it.
      const held = await holdRequests(page, `/drops/by-code/${codeOf(LIVE_DROP)}`);
      await openRoom(page, request, testInfo, locale, {
        messages: (s) => [
          s.snapshot(3412, AT, { phases: [...SAMPLE_PHASES_UNNAMED], phaseIndex: 2, resetS: 60 }),
          s.you(3412, AT, LEADING_YOU),
        ],
      });
      await held.held();
      await page.waitForFunction(() => window.__dropMocks?.ready === true);
      const productName = await page.evaluate(
        ({ drop, phases }) => {
          const unnamed: { fromS: number; resetS: number; kind?: null }[] = phases.map((p) => ({
            ...p,
          }));
          delete unnamed[2]!.kind;
          const rest = window.__dropMocks!.db.drops[drop]!;
          rest.phases = unnamed as never;
          return rest.product.name;
        },
        { drop: LIVE_DROP, phases: [...SAMPLE_PHASES_UNNAMED] },
      );
      await held.release();
      await expect(page.locator('button[data-state="leading"]')).toBeVisible();
      // REST has landed (the room's product comes from it alone), so its phases are read before the checks below.
      await expect(page.getByText(productName, { exact: false }).first()).toBeVisible();
      const line = page.getByText(copy.liveRoom.resets.replace("{time}", "1:00"), { exact: true });
      await expect(line).toBeVisible();
      await expect(page.locator("[data-phase]")).toHaveCount(0);
      for (const word of [
        copy.common.phaseWarmup,
        copy.common.phaseHeating,
        copy.common.phaseHot,
      ]) {
        await expect(page.getByText(word, { exact: false })).toHaveCount(0);
      }
      await expect(page.locator('[data-panel="final"]')).toHaveCount(0);
      await checkScreen(page, testInfo, { name: "phase-kind-unnamed", locale });
    });
  });
}
