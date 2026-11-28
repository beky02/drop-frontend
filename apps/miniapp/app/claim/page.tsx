import { WithMessages } from "@drop/i18n";
import { ClaimPage } from "@/features/claim/claim-route";
import { ConfirmScreen } from "@/features/claim/confirm-screen";
import { PAGE_MESSAGES } from "@/lib/page-messages";

export default function Page() {
  return (
    <WithMessages add={PAGE_MESSAGES.claim}>
      <ClaimPage path={"/claim"} screen={(props) => <ConfirmScreen {...props} />} />
    </WithMessages>
  );
}
