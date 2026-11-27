import { WithMessages } from "@drop/i18n";
import { DropDetailRoute } from "@/features/drop/drop-detail";
import { PAGE_MESSAGES } from "@/lib/page-messages";

export default function Page() {
  return (
    <WithMessages add={PAGE_MESSAGES.drop}>
      <DropDetailRoute />
    </WithMessages>
  );
}
