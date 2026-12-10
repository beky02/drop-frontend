import { expect, type APIRequestContext, type Page, type TestInfo } from "@playwright/test";
import type {} from "../packages/api/src/mocks/browser";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import { liveStory } from "../packages/live/src/testing/index";
import { fakeLive, scopeFor, useLiveScope } from "./live";
import { MESSAGES, presetLocale, type Locale } from "./routes";
import { holdRequests } from "./welcome";

// G2 My drops in a mock build (F30b): how e2e/my-drops.spec.ts reaches each state for `checkScreen()` — the plan's
// Screens and states table. The mock is set while every request is held, then released.

export const MY_DROPS_STATES = [
  "active",
  "leading",
  "zero-bid",
  "result-coming",
  "moved",
  "finished",
  "finished-more",
  // A cancel that gave back ETB 0 (a free entry, no bids): "Cancelled", never refunded (F66a, F59 M3; review D3).
  "finished-cancel-zero",
  "forfeited",
  "empty-live",
  "empty",
  "loading",
  "error",
  "offline",
] as const;
export type MyDropsState = (typeof MY_DROPS_STATES)[number];
export type Ctx = { request: APIRequestContext; testInfo: TestInfo };

const { galaxy, lgTv, won, cancelled, noWinner } = FIXTURE_IDS;

/**
 * The Galaxy A17 on the fake live server: the room for a player in it, the lobby for one who isn't; `overdue`, a room
 * whose clock has run out with the result not in yet (F30d, 0.13.24).
 */
async function scriptSocket(page: Page, ctx: Ctx, joined: boolean, overdue = false) {
  const scope = scopeFor(ctx.testInfo);
  await useLiveScope(page, scope);
  const live = fakeLive(ctx.request, scope);
  await live.reset();
  const story = liveStory({ dropId: galaxy, startedAtMs: Date.now() - 2_200_000 });
  await live.reply(galaxy, [
    joined
      ? story.snapshot(3411, 2200, overdue ? { deadlineAt: story.at(2199) } : {})
      : story.lobby(3412, 2200),
  ]);
}

/** `saferPlay`: `/config`'s flag on (the desktop page's Daily limit card, F104; phase 1 has it off). */
export async function reachMyDropsState(
  page: Page,
  locale: Locale,
  state: MyDropsState,
  ctx: Ctx,
  { saferPlay = false }: { saferPlay?: boolean } = {},
) {
  const copy = MESSAGES[locale].myDrops;
  const finished =
    state === "finished" ||
    state === "finished-more" ||
    state === "finished-cancel-zero" ||
    state === "forfeited";
  await scriptSocket(page, ctx, !state.startsWith("empty"), state === "result-coming");
  await presetLocale(page, locale);
  if (state === "error" || state === "offline") {
    await page.addInitScript(
      (value) => window.sessionStorage.setItem("drop.mocks", JSON.stringify([value])),
      state === "offline" ? "myDrops:NETWORK" : "myDrops:FORBIDDEN",
    );
  }
  // Every request ("" ends every path) until the mock is set: the empty state's live list reads the registrations too.
  const held = await holdRequests(page, "");
  await page.goto(`/me/drops/?tab=${finished ? "finished" : "active"}`);
  await held.held();
  if (state === "loading") {
    // The visible one: from 1024 px the phone's skeleton is hidden and the desktop's shows (F104).
    await expect(page.locator("[aria-busy=true]:visible").first()).toBeVisible();
    return;
  }
  await page.waitForFunction(() => window.__dropMocks?.ready === true);
  await page.evaluate(
    ({ state, ids, saferPlay }) => {
      const db = window.__dropMocks!.db;
      if (saferPlay) db.config.flags.saferPlay = true;
      const join = (id: string, bidsUsed = 0) => {
        const drop = db.drops[id]!;
        db.myDrops[id] = {
          registeredAt: new Date().toISOString(),
          entryPaidSantim: drop.entryFeeSantim,
          bidsUsed,
          spentSantim: drop.entryFeeSantim,
        };
      };
      if (state === "active" || state === "moved") join(ids.lgTv);
      if (state === "moved") {
        const tv = db.drops[ids.lgTv]!;
        tv.postponedFromStartAt = new Date(Date.parse(tv.startAt) - 86_400_000).toISOString();
      }
      if (state === "leading") db.leaders[ids.galaxy] = db.me.handle;
      // F30d: the live drop's clock ran out, its result not in yet: "result coming", no Bid back.
      if (state === "result-coming") {
        db.drops[ids.galaxy]!.deadlineAt = new Date(Date.now() - 2_000).toISOString();
      }
      if (state === "zero-bid") {
        // In the live drop, no bid yet: "0 of 10 bids used", the entry spent, Enter live drop (review D4).
        const mine = db.myDrops[ids.galaxy]!;
        mine.bidsUsed = 0;
        mine.spentSantim = mine.entryPaidSantim;
      }
      if (state === "finished") join(ids.cancelled, 1);
      if (state === "finished-more") {
        db.claims[ids.won]!.status = "DETAILS_CONFIRMED";
        join(ids.noWinner);
      }
      if (state === "finished-cancel-zero") {
        join(ids.cancelled);
        db.myDrops[ids.cancelled]!.entryPaidSantim = 0;
        db.myDrops[ids.cancelled]!.spentSantim = 0;
        db.results[ids.cancelled]!.refundedSantim = 0;
      }
      if (state === "forfeited") db.drops[ids.won]!.status = "FORFEITED";
      if (state === "empty-live" || state === "empty") {
        for (const id of Object.keys(db.myDrops)) delete db.myDrops[id];
      }
      if (state === "empty") db.drops[ids.galaxy]!.joinOpen = false;
    },
    { state, ids: { galaxy, lgTv, won, cancelled, noWinner }, saferPlay },
  );
  await held.release();
  if (state === "offline") {
    await expect(
      page.getByRole("heading", { name: MESSAGES[locale].states.offTitle }),
    ).toBeVisible();
    return;
  }
  if (state === "error") {
    await expect(
      page.getByRole("heading", { name: MESSAGES[locale].common.errorTitle }),
    ).toBeVisible();
    return;
  }
  if (state.startsWith("empty")) {
    await expect(page.getByRole("heading", { name: copy.emptyTitle })).toBeVisible();
    if (state === "empty-live") {
      await expect(page.getByText(copy.liveNowJoin)).toBeVisible();
      await expectJoinRowFits(page, copy.joinLive.split("{entry}")[0]!);
    }
  } else {
    await expect(page.getByRole("article").first()).toBeVisible();
  }
  if (state === "result-coming") await expect(page.getByText(copy.resultComing)).toBeVisible();
  if (state === "finished-cancel-zero")
    await expect(page.getByText(copy.cancelledPlainChip, { exact: true })).toBeVisible();
  if (
    state === "active" ||
    state === "leading" ||
    state === "zero-bid" ||
    state === "result-coming" ||
    state === "moved" ||
    state === "empty-live"
  ) {
    // The live clock has the server's time, not the placeholder.
    await expect(page.locator("main")).toContainText(/\d:\d\d/, { timeout: 10_000 });
  }
  // Every photo in the viewport has loaded (they come from the mock worker).
  await page.waitForFunction(() =>
    [...document.images]
      .filter((image) => image.getBoundingClientRect().top < window.innerHeight)
      .every((image) => image.complete && image.naturalWidth > 0),
  );
}

/**
 * The empty state's live row (review D1): the product name isn't cut, and the priced join button overlaps neither the
 * name nor the clock line, in either language.
 */
async function expectJoinRowFits(page: Page, joinPrefix: string) {
  const join = page.getByRole("link", { name: new RegExp(`^${joinPrefix.trim()}`) });
  const name = page.getByText("Galaxy A17", { exact: true }).last();
  const meta = name.locator("xpath=following-sibling::*[1]");
  await expect(join).toBeVisible();
  const [joinBox, nameBox, metaBox] = await Promise.all(
    [join, name, meta].map((l) => l.boundingBox()),
  );
  const overlaps = (a: typeof joinBox, b: typeof joinBox) =>
    a !== null &&
    b !== null &&
    a.x < b.x + b.width &&
    b.x < a.x + a.width &&
    a.y < b.y + b.height &&
    b.y < a.y + a.height;
  expect(overlaps(joinBox, nameBox), "the join button covers the name").toBe(false);
  expect(overlaps(joinBox, metaBox), "the join button covers the clock line").toBe(false);
  const cut = await name.evaluate((node) => node.scrollWidth > node.clientWidth);
  expect(cut, "the product name is cut short").toBe(false);
}

/**
 * Every link on My drops goes where the spec's Decided list says (F104 AC6), in either layout under `root`: the live
 * card's Bid back to the live room, an upcoming row to the waiting room ("active"); Claim to the claim flow, See the
 * result to the Winner page, a cancelled drop to its transactions ("finished"). Claim is the dark ink button (AC4).
 */
export async function expectMyDropsLinks(
  page: Page,
  locale: Locale,
  state: "active" | "finished",
  root = page.locator("main").first(),
) {
  const copy = MESSAGES[locale].myDrops;
  if (state === "active") {
    const bid = root.locator("[data-live-card]").getByRole("link", {
      name: new RegExp(`^${copy.bidBack.split(" · ")[0]}`),
    });
    await expect(bid).toHaveAttribute("href", /^\/drop\/live\/\?/);
    await expect(root.locator("[data-upcoming]").first()).toHaveAttribute(
      "href",
      /^\/drop\/wait\/\?/,
    );
    return;
  }
  const claim = root.getByRole("link", { name: copy.claim });
  await expect(claim).toHaveAttribute("href", /^\/claim\/\?/);
  // Dark ink with white text: never the mint of a bid (one strong button per screen).
  const [r, g, b] = (
    await claim.evaluate((el) => getComputedStyle(el).backgroundColor.match(/\d+/g)!.map(Number))
  ).slice(0, 3) as [number, number, number];
  expect(r + g + b).toBeLessThan(200);
  await expect(claim).toHaveCSS("color", "rgb(255, 255, 255)");
  await expect(root.getByRole("link", { name: copy.seeResult }).first()).toHaveAttribute(
    "href",
    /^\/winner\/\?code=/,
  );
  await expect(root.getByRole("link", { name: copy.seeTx }).first()).toHaveAttribute(
    "href",
    /^\/me\/transactions\/\?q=/,
  );
}
