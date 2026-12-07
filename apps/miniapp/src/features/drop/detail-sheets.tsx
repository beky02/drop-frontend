"use client";

// Detail's bid prices and share sheets with their own lines (F90): loaded as the page renders (detail-sheets-lazy.tsx),
// not in the route's first load, so the MIX page's first screen fits the 290 kB gate. The join sheet stays in the first
// load: its money flow and `?sheet=join` after sign-in never wait on a chunk.
import { WithMessages } from "@drop/i18n";
import { messages as bidPricesSheet } from "@drop/i18n/messages/bidPricesSheet";
import { messages as share } from "@drop/i18n/messages/share";
import { ShareSheet } from "../share/share-sheet";
import { BidPricesSheet } from "./components/bid-prices-sheet";

const PRICES_COPY = { bidPricesSheet };
const SHARE_COPY = { share };

export function PricesSheetPart(props: Parameters<typeof BidPricesSheet>[0]) {
  return (
    <WithMessages add={PRICES_COPY}>
      <BidPricesSheet {...props} />
    </WithMessages>
  );
}

export function ShareSheetPart(props: Parameters<typeof ShareSheet>[0]) {
  return (
    <WithMessages add={SHARE_COPY}>
      <ShareSheet {...props} />
    </WithMessages>
  );
}
