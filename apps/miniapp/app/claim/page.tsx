import { WithMessages } from "@drop/i18n";
import { ClaimRoute } from "@/features/claim/claim-screen";
import { PAGE_MESSAGES } from "@/lib/page-messages";

export default function Page() {
  return (
    <WithMessages add={PAGE_MESSAGES.claim}>
      <ClaimRoute />
    </WithMessages>
  );
}
