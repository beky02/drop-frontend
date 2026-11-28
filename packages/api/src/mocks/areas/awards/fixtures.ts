// D1's prize, which Selam_42 hasn't claimed yet.
import type { components } from "../../../schema";
import { DAY, FIXTURE_IDS, MIN, OWN_PHONE, type Sample } from "../sample";

type S = components["schemas"];

export function createFixtures({ at }: Sample) {
  const claims: Record<string, S["Claim"]> = {
    [FIXTURE_IDS.won]: {
      dropId: FIXTURE_IDS.won,
      status: "UNCLAIMED",
      recipientName: "Selam Tesfaye",
      // 0.13.16 (B23d): the KYC name, read-only; derived again at each answer (handlers.ts `fresh`). A phone account
      // (`me.displayName: null`) has none: `recipientName: null` until the claim's first call names it (F32b).
      nameEditable: false,
      detailsEditable: true,
      confirmedAt: null,
      // B23c: the delivery photo is hidden until the winner opts in (PUT …/photo-consent).
      showDeliveryPhoto: false,
      contactPhone: OWN_PHONE,
      attempts: 0,
      lastAttemptAt: null,
      agreedSlot: null,
      deliveredAt: null,
      claimDeadline: at(-3 * DAY + 52 * MIN + 14 * DAY), // closed_at + 14 days (TDD, award)
      supportNumber: "[SUPPORT NUMBER]",
    },
  };
  return { claims };
}
