import { expect, type APIRequestContext, type Page, type TestInfo } from "@playwright/test";
import type {} from "../packages/api/src/mocks/browser";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import { MESSAGES, type Locale } from "./routes";
import { openWait } from "./wait-room";

// B2–B4 and G4, the top-up sheet (F07b), opened from the waiting room's Get ready (C5, F29b; phase 2's `flags.topup` on)
// in a mock build: how e2e/topup.spec.ts reaches
// each state for `checkScreen()` — the plan's Screens and states table. Selam_42 waits in the LG 55" TV with ETB 75
// (the card: "You need ETB 83 more"), a ETB 1,000 cap.

export const TOPUP_STATES = [
  "pick",
  "custom",
  "custom-over",
  "capped",
  "full",
  "busy",
  "pending",
  "cap",
  "final",
  "error",
  "large-font",
  "done",
  "failed",
] as const;
export type TopupState = (typeof TOPUP_STATES)[number];

/** An order the mock keeps PENDING, also kept in this tab for Selam_42 (F04d D1). */
const KEPT_ORDER = "f0000000-0000-4000-8000-0000000000b7";
/** The sheet's primary button ignores a second tap for 500 ms after the one that opened it (the tap latch). */
const LATCH_MS = 600;

export async function reachTopupState(
  page: Page,
  request: APIRequestContext,
  testInfo: TestInfo,
  locale: Locale,
  state: TopupState,
) {
  const copy = MESSAGES[locale];
  if (state === "pending") {
    await page.addInitScript(
      ({ user, orderId }) =>
        window.sessionStorage.setItem(
          `drop.topup.pending.${user}`,
          JSON.stringify({ orderId, amountSantim: 20000 }),
        ),
      { user: FIXTURE_IDS.user, orderId: KEPT_ORDER },
    );
  }
  await openWait(page, request, testInfo, locale, {
    topups: true,
    // Room ETB 250 (capped, custom over it) or none (full): payments waiting for room, the balance unchanged.
    waitingTopupSantim:
      state === "capped" || state === "custom-over" ? 67500 : state === "full" ? 92500 : 0,
    scenarios:
      state === "final"
        ? ["topup:TOPUP_CLOSED_FINAL_PHASE"]
        : state === "error"
          ? ["topup:NETWORK"]
          : [],
  });
  const card = page.locator("[data-get-ready]");
  const open = card.getByRole("button", { name: copy.waitingRoom.topup });
  await expect(open).toBeVisible();
  await page.evaluate(
    ({ state, orderId }) => {
      const db = window.__dropMocks!.db;
      if (state === "failed") {
        db.topupOutcome = "FAILED";
        db.topupPendingPolls = 0;
      }
      if (state === "pending") {
        db.topupPendingPolls = 1000;
        db.topups[orderId] = {
          order: {
            id: orderId,
            amountSantim: 20000,
            status: "PENDING",
            payableUntil: new Date(Date.now() + 15 * 60_000).toISOString(),
            telebirrPayload: null,
            balanceAfterSantim: null,
            notCreditedReason: null,
          },
          polls: 0,
        };
      }
      // A phone set to a larger font (F03a design D5): the four chips sit 2 × 2.
      if (state === "large-font") document.documentElement.style.fontSize = "130%";
    },
    { state, orderId: KEPT_ORDER },
  );
  await open.click();
  const sheet = page.getByRole("dialog", { name: copy.topup.title });
  await expect(sheet).toBeVisible();
  await expect(sheet.getByText(copy.topup.balance, { exact: true })).toBeVisible();
  const status = sheet.getByRole("status");
  await page.evaluate((state) => {
    // B3: telebirr's own sheet stays open (the order exists, the payment isn't answered).
    if (state === "busy") {
      const bridge = (window as unknown as { __dropTelebirr: { pay: () => Promise<never> } })
        .__dropTelebirr;
      bridge.pay = () => new Promise<never>(() => {});
    }
  }, state);
  const pay = (etb: string) =>
    sheet.getByRole("button", { name: copy.topup.pay.replace("{amount}", etb) });
  switch (state) {
    case "pick":
    case "large-font":
      await expect(pay("ETB 100")).toBeVisible();
      return;
    case "capped":
      await expect(sheet.getByRole("button", { name: "ETB 500" })).toHaveCount(0);
      await expect(pay("ETB 100")).toBeVisible();
      return;
    case "full":
      await expect(sheet.getByText(copy.topup.full).first()).toBeVisible();
      return;
    case "custom":
    case "custom-over":
      await sheet.getByLabel(copy.topup.custom).fill(state === "custom" ? "150" : "300");
      if (state === "custom") await expect(pay("ETB 150")).toBeVisible();
      else await expect(sheet.getByRole("alert")).not.toBeEmpty();
      return;
    case "pending":
      await page.waitForTimeout(LATCH_MS);
      await sheet.getByRole("button", { name: copy.join.topupCheck }).click();
      await expect(status).toHaveText(copy.join.topupPending);
      return;
    default:
      break;
  }
  await page.waitForTimeout(LATCH_MS);
  if (state === "cap") {
    // The room shrinks under the open sheet (payments waiting for room) in the same step as the tap, so no re-read
    // of /wallet lands between them: the server refuses ETB 100 for itself.
    const label = copy.topup.pay.replace("{amount}", "ETB 100");
    await page.evaluate((label) => {
      window.__dropMocks!.db.wallet.waitingTopupSantim = 84000;
      const buttons = [...document.querySelectorAll<HTMLButtonElement>("dialog[open] button")];
      buttons
        .find((button) => button.textContent?.replaceAll("\u00a0", " ").trim() === label)
        ?.click();
    }, label);
  } else {
    await pay("ETB 100").click();
  }
  switch (state) {
    case "busy":
      await expect(status).toHaveText(copy.topup.waiting);
      return;
    case "cap":
      await expect(status).toContainText(copy.topup.cap.split("{amount}")[0]!);
      return;
    case "final":
      await expect(status).toHaveText(copy.live.finalTopupPaused);
      return;
    case "error":
      await expect(status).toHaveText(copy.join.topupError);
      return;
    case "done":
      await expect(page.getByRole("dialog", { name: copy.topup.doneTitle })).toBeVisible();
      return;
    case "failed":
      await expect(page.getByRole("dialog", { name: copy.states.pfTitle })).toBeVisible();
      return;
  }
}
