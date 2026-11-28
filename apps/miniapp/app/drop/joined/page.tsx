import { WithMessages } from "@drop/i18n";
import { JoinedRoute } from "@/features/join/joined-screen";
import { PAGE_MESSAGES } from "@/lib/page-messages";

export default function Page() {
  return (
    <WithMessages add={PAGE_MESSAGES.joined}>
      <JoinedRoute />
    </WithMessages>
  );
}
