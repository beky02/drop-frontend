// D1's prize, which Selam_42 hasn't claimed yet.
import type { components } from "../../../schema";
import { DAY, FIXTURE_IDS, MIN, OWN_PHONE, type Sample } from "../sample";

type S = components["schemas"];

export function createFixtures({ at }: Sample) {
  const claims: Record<string, S["Claim"]> = {
    [FIXTURE_IDS.won]: {
      dropId: FIXTURE_IDS.won,
      status: "UNCLAIMED",
      // A phone account (`me.displayName: null`, the sample since F30e) has no KYC name: `recipientName: null` until the
      // claim's first call names it, and the name is typed (F32b). With telebirr's KYC name (phase 2) it is that name,
      // read-only; both derived again at each answer (handlers.ts `fresh`, 0.13.16 B23d).
      recipientName: null,
      nameEditable: true,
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
