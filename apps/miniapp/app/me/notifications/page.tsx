import { WithMessages } from "@drop/i18n";
import { NotificationsRoute } from "@/features/notifications/notifications-screen";
import { PAGE_MESSAGES } from "@/lib/page-messages";

export default function Page() {
  return (
    <WithMessages add={PAGE_MESSAGES.notifications}>
      <NotificationsRoute />
    </WithMessages>
  );
}
