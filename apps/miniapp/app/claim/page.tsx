import { WithMessages } from "@drop/i18n";
import { ConfirmRoute } from "@/features/claim/confirm-screen";
import { PAGE_MESSAGES } from "@/lib/page-messages";

export default function Page() {
  return (
    <WithMessages add={PAGE_MESSAGES.claim}>
      <ConfirmRoute />
    </WithMessages>
  );
}
