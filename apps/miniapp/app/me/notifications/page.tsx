import { WithMessages } from "@drop/i18n";
import { RoutePlaceholder } from "@/components/RoutePlaceholder";
import { PAGE_MESSAGES } from "@/lib/page-messages";

export default function Page() {
  return (
    <WithMessages add={PAGE_MESSAGES.placeholder}>
      <RoutePlaceholder path="/me/notifications" />
    </WithMessages>
  );
}
