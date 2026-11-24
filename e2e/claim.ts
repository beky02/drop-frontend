import { expect, type Page } from "@playwright/test";
import type { Schemas } from "../packages/api/src";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import { MESSAGES, presetLocale, type Locale } from "./routes";
import { holdRequests } from "./welcome";

// E1–E3 and G7, the claim (F09), in a mock build: how screens (e2e/screens.spec.ts) and axe (e2e/a11y.spec.ts) reach
// each row of the plan's Screens and states. The sample claim is the browser mock's (FIXTURE_IDS.won, UNCLAIMED); a
// status only one state needs is set on the mock's db while the claim's read is held, so the page loads with it.

export const CLAIM_STATES = [
  "confirm",
  "invalid",
  "failed",
  "we-call",
  "edit",
  "calling",
  "agreed",
  "out",
  "delivered",
  "unreachable",
  "forfeited",
  "invalid-state",
  "not-yours",
  "offline",
  "loading",
] as const;
export type ClaimState = (typeof CLAIM_STATES)[number];

type Copy = (typeof MESSAGES)[Locale];
type Change = Partial<Schemas["Claim"]>;
interface Setup {
  id?: (ids: typeof FIXTURE_IDS) => string;
  /** Set on the sample claim before it is answered. */
  claim?: Change;
  /** Mock scenarios set before the page loads. */
  scenarios?: string[];
  /** The screen's h2 once it shows (before `act`). */
  heading: (copy: Copy) => string;
  /** What the user does on it; then the state's h2 (`after`). */
  act?: (page: Page, copy: Copy) => Promise<void>;
  after?: (copy: Copy) => string;
}

const SLOT = { at: "2026-11-26T08:00:00Z", place: "Bole, Addis Ababa" };
const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();

const SETUPS: Record<ClaimState, Setup> = {
  confirm: { heading: (c) => c.claim.confirmTitle },
  invalid: {
    heading: (c) => c.claim.confirmTitle,
    act: async (page, c) => {
      await page.getByRole("textbox", { name: c.claim.phoneLabel }).fill("12345");
      await press(page, c.claim.confirm);
      await expect(page.getByRole("main").getByRole("alert")).toHaveText(c.claim.phoneInvalid);
    },
  },
  failed: {
    scenarios: ["claim:INTERNAL"],
    heading: (c) => c.claim.confirmTitle,
    act: async (page, c) => {
      await press(page, c.claim.confirm);
      await expect(page.getByRole("main").getByRole("alert")).toHaveText(c.claim.saveFailed);
    },
  },
  "we-call": { claim: { status: "DETAILS_CONFIRMED" }, heading: (c) => c.claim.title },
  edit: {
    claim: { status: "DETAILS_CONFIRMED" },
    heading: (c) => c.claim.title,
    act: (page, c) => press(page, c.claim.editPhone),
    after: (c) => c.claim.editPhone,
  },
  calling: { claim: { status: "CALLING", attempts: 1 }, heading: (c) => c.claim.statusTitle },
  agreed: {
    claim: { status: "DELIVERY_AGREED", attempts: 1, agreedSlot: SLOT },
    heading: (c) => c.claim.statusTitle,
  },
  out: {
    claim: { status: "OUT_FOR_DELIVERY", attempts: 1, agreedSlot: SLOT },
    heading: (c) => c.claim.statusTitle,
  },
  delivered: {
    claim: {
      status: "DELIVERED",
      attempts: 1,
      agreedSlot: SLOT,
      deliveredAt: "2026-11-26T08:20:00Z",
    },
    heading: (c) => c.claim.statusTitle,
  },
  unreachable: {
    claim: { status: "UNREACHABLE", attempts: 2, contactPhone: "+251711223389" },
    heading: (c) => c.states.urTitle,
  },
  forfeited: {
    claim: { status: "FORFEITED", contactPhone: null },
    heading: (c) => c.claim.forfeitedTitle,
  },
  // A change refused because the call desk has agreed the delivery meanwhile: E3 with the notice.
  "invalid-state": {
    claim: { status: "DETAILS_CONFIRMED" },
    heading: (c) => c.claim.title,
    act: async (page, c) => {
      await press(page, c.claim.editPhone);
      await page.evaluate(
        ({ id, slot }) => {
          const mocks = window.__dropMocks!;
          mocks.use("claim:INVALID_STATE");
          Object.assign(mocks.db.claims[id]!, { status: "DELIVERY_AGREED", agreedSlot: slot });
        },
        { id: FIXTURE_IDS.won, slot: SLOT },
      );
      await press(page, c.claim.save);
      await expect(page.getByRole("main").getByRole("status")).toHaveText(c.claim.invalidState);
    },
    after: (c) => c.claim.statusTitle,
  },
  "not-yours": { id: (ids) => ids.lost, heading: (c) => c.claim.notYoursTitle },
  offline: { scenarios: ["award:NETWORK"], heading: (c) => c.states.offTitle },
  // G1: the claim's read held for good; the page's h1 over the skeleton.
  loading: { heading: (c) => c.claim.pageTitle },
};

export async function reachClaimState(page: Page, locale: Locale, state: ClaimState) {
  const copy = MESSAGES[locale];
  const setup = SETUPS[state];
  const id = (setup.id ?? ((ids) => ids.won))(FIXTURE_IDS);
  await presetLocale(page, locale);
  if (setup.scenarios) {
    await page.addInitScript(
      (value) => window.sessionStorage.setItem("drop.mocks", JSON.stringify(value)),
      setup.scenarios,
    );
  }
  const held =
    setup.claim || state === "loading" ? await holdRequests(page, `/awards/${id}`) : null;
  await page.goto(`/claim/?id=${id}`);
  const h1 = page.getByRole("heading", { level: 1, name: copy.claim.pageTitle });
  if (state === "loading") {
    await held!.held();
    await expect(h1).toBeVisible();
    return;
  }
  if (held && setup.claim) {
    await held.held();
    await page.waitForFunction(() => window.__dropMocks?.ready === true);
    await page.evaluate(
      ({ id, change }) => Object.assign(window.__dropMocks!.db.claims[id]!, change),
      { id, change: setup.claim },
    );
    await held.release();
  }
  await expect(h1).toBeVisible();
  await expect(page.getByRole("heading", { level: 2 }).first()).toHaveText(setup.heading(copy));
  if (setup.act) await setup.act(page, copy);
  if (setup.after) {
    await expect(page.getByRole("heading", { level: 2 }).first()).toHaveText(setup.after(copy));
  }
}
