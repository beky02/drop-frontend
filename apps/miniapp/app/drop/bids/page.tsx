import { WithMessages } from "@drop/i18n";
import { BidLogRoute } from "@/features/bid-log/bid-log-screen";
import { PAGE_MESSAGES } from "@/lib/page-messages";

export default function Page() {
  return (
    <WithMessages add={PAGE_MESSAGES.bids}>
      <BidLogRoute />
    </WithMessages>
  );
}
