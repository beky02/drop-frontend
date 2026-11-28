import { WithMessages } from "@drop/i18n";
import { StatusRoute } from "@/features/claim/status-screen";
import { PAGE_MESSAGES } from "@/lib/page-messages";

export default function Page() {
  return (
    <WithMessages add={PAGE_MESSAGES.claim}>
      <StatusRoute />
    </WithMessages>
  );
}
