import { expect, type Page } from "@playwright/test";
import type { Schemas } from "../packages/api/src";
import type {} from "../packages/api/src/mocks/browser";
import { dropCode } from "../packages/api/src/mocks/areas/drops/fixtures";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import { MESSAGES, presetLocale, type Locale } from "./routes";
import { holdRequests } from "./welcome";

// H4–H6, G7 and the claim's other states (F32b), in a mock build: how e2e/claim.spec.ts reaches each row of the plan's
// Screens and states for `checkScreen()`. The sample claim is the browser mock's (FIXTURE_IDS.won, UNCLAIMED), and its
// user a phone account (phase 1, since F30e): no KYC name, so the claim's name is typed. A state's changes are set on
// the mock's db while every request is held, so the page loads with them. A telebirr account (phase 2's login) brings
// telebirr's KYC name, read-only.

export const CLAIM_STATES = [
  "confirm-empty",
  "confirm-filled",
  "confirm-name-error",
  "confirm-kyc",
  "called",
  "status-confirmed",
  "status-calling",
  "status-agreed",
  "status-out",
  "status-delivered",
  "status-photo-on",
  "status-photo-off",
  "status-refused",
  "unreachable",
  "forfeited",
  "not-yours",
  "loading",
  "error",
  "offline",
] as const;
export type ClaimState = (typeof CLAIM_STATES)[number];

type Copy = (typeof MESSAGES)[Locale];
type Path = "/claim" | "/claim/called" | "/claim/status";
interface Setup {
  path: Path;
  /** Set on the sample claim before it is answered. */
  claim?: Partial<Schemas["Claim"]>;
  /** A telebirr account (phase 2): the claim's name is telebirr's KYC name, read-only. */
  kyc?: boolean;
  /** Mock scenarios set before the page loads. */
  scenarios?: string[];
  /** Another drop: not the player's claim. */
  other?: boolean;
  query?: string;
  /** The heading the state shows once loaded. */
  heading: (copy: Copy) => string;
  /** What the user does on it. */
  act?: (page: Page, copy: Copy) => Promise<void>;
}

const CONFIRMED = "2026-11-27T17:15:00.000Z";
const SLOT = { at: "2026-11-29T08:00:00.000Z", place: "Bole, Addis Ababa" };
/** A claim past H4: confirmed under the name she typed. */
const at = (status: Schemas["Claim"]["status"], extra: Partial<Schemas["Claim"]> = {}) => ({
  status,
  confirmedAt: CONFIRMED,
  recipientName: "Selam Tesfaye",
  attempts: status === "DETAILS_CONFIRMED" ? 0 : 1,
  ...extra,
});

const SETUPS: Record<ClaimState, Setup> = {
  "confirm-empty": { path: "/claim", heading: (c) => c.claimConfirm.heading },
  "confirm-filled": {
    path: "/claim",
    heading: (c) => c.claimConfirm.heading,
    act: (page, c) =>
      page.getByRole("textbox", { name: c.claimConfirm.nameLabel }).fill("Selam Bekele"),
  },
  "confirm-name-error": {
    path: "/claim",
    heading: (c) => c.claimConfirm.heading,
    act: async (page, c) => {
      await page.getByRole("button", { name: c.claimConfirm.cta }).click();
      await expect(page.getByText(c.claimConfirm.nameRequired)).toBeVisible();
    },
  },
  "confirm-kyc": { path: "/claim", kyc: true, heading: (c) => c.claimConfirm.heading },
  called: {
    path: "/claim/called",
    claim: at("DETAILS_CONFIRMED"),
    heading: (c) => c.claimCallBack.title,
  },
  "status-confirmed": {
    path: "/claim/status",
    claim: at("DETAILS_CONFIRMED"),
    heading: (c) => c.claimStatus.c1,
  },
  "status-calling": {
    path: "/claim/status",
    claim: at("CALLING"),
    heading: (c) => c.claimStatus.c1,
  },
  "status-agreed": {
    path: "/claim/status",
    claim: at("DELIVERY_AGREED", { agreedSlot: SLOT }),
    heading: (c) => c.claimStatus.c1,
  },
  "status-out": {
    path: "/claim/status",
    claim: at("OUT_FOR_DELIVERY", { agreedSlot: SLOT }),
    heading: (c) => c.claimStatus.c1,
  },
  "status-delivered": {
    path: "/claim/status",
    claim: at("DELIVERED", { agreedSlot: SLOT, deliveredAt: "2026-11-29T08:20:00.000Z" }),
    heading: (c) => c.claimStatus.c1,
  },
  "status-photo-on": {
    path: "/claim/status",
    claim: at("DELIVERED", {
      agreedSlot: SLOT,
      deliveredAt: "2026-11-29T08:20:00.000Z",
      showDeliveryPhoto: true,
    }),
    heading: (c) => c.claimStatus.c1,
  },
  "status-photo-off": {
    path: "/claim/status",
    claim: at("DELIVERED", {
      agreedSlot: SLOT,
      deliveredAt: "2026-11-29T08:20:00.000Z",
      showDeliveryPhoto: false,
    }),
    heading: (c) => c.claimStatus.c1,
  },
  "status-refused": {
    path: "/claim/status",
    query: "&refused=1",
    claim: at("DELIVERY_AGREED", { agreedSlot: SLOT }),
    heading: (c) => c.claimStatus.c1,
  },
  unreachable: {
    path: "/claim/status",
    claim: at("UNREACHABLE", { attempts: 2, contactPhone: "+251711223389" }),
    heading: (c) => c.states.urTitle,
  },
  forfeited: {
    path: "/claim/status",
    claim: { status: "FORFEITED", contactPhone: null },
    heading: (c) => c.claimStatus.forfeitedTitle,
  },
  "not-yours": { path: "/claim", other: true, heading: (c) => c.claimStatus.notYoursTitle },
  loading: { path: "/claim", heading: (c) => c.claimConfirm.title },
  // The drop's read refused (its product can't be shown): the generic error with Try again.
  error: {
    path: "/claim",
    scenarios: ["dropByCode:FORBIDDEN"],
    heading: (c) => c.common.errorTitle,
  },
  offline: { path: "/claim", scenarios: ["award:NETWORK"], heading: (c) => c.states.offTitle },
};

/** The states that are H4 or H5, the only screens allowed to show the user's own full number (rule 9; review S3). */
export const SHOWS_OWN_NUMBER = (state: ClaimState) =>
  state.startsWith("confirm-") || state === "called";

export async function reachClaimState(page: Page, locale: Locale, state: ClaimState) {
  const copy = MESSAGES[locale];
  const setup = SETUPS[state];
  const id = setup.other ? FIXTURE_IDS.lost : FIXTURE_IDS.won;
  await presetLocale(page, locale);
  if (setup.scenarios) {
    await page.addInitScript(
      (value) => window.sessionStorage.setItem("drop.mocks", JSON.stringify(value)),
      setup.scenarios,
    );
  }
  const held = await holdRequests(page, "");
  await page.goto(`${setup.path}/?code=${dropCode(id)}${setup.query ?? ""}`);
  await held.held();
  if (state === "loading") {
    await expect(page.locator("[aria-busy=true]").first()).toBeVisible();
    return;
  }
  await page.waitForFunction(() => window.__dropMocks?.ready === true);
  await page.evaluate(
    ({ id, change, kyc }) => {
      const db = window.__dropMocks!.db;
      if (kyc) {
        db.me.displayName = "Selam Tesfaye";
        db.me.verification = "TELEBIRR_KYC";
        db.claims[id]!.recipientName = "Selam Tesfaye";
      }
      if (change) Object.assign(db.claims[id]!, change);
    },
    { id: FIXTURE_IDS.won, change: setup.claim ?? null, kyc: setup.kyc ?? false },
  );
  await held.release();
  // The offline state's heading comes after the read's retries (~3.3 s of TanStack's backoff), so a loaded Mac's slower
  // start can pass the default 5 s (F66b triage): the same heading, waited for longer.
  await expect(
    page
      .getByRole("heading", { name: setup.heading(copy) })
      .or(page.getByText(setup.heading(copy), { exact: true }))
      .first(),
  ).toBeVisible({ timeout: 15_000 });
  await expect(page).toHaveURL(new RegExp(`${setup.path.replaceAll("/", "\\/")}\\/\\?`));
  if (setup.act) await setup.act(page, copy);
  // Every photo in the viewport has loaded (they come from the mock worker).
  await page.waitForFunction(() =>
    [...document.images]
      .filter((image) => image.getBoundingClientRect().top < window.innerHeight)
      .every((image) => image.complete && image.naturalWidth > 0),
  );
}
