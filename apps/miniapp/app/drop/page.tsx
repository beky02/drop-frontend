import { WithMessages } from "@drop/i18n";
import { DetailRoute } from "@/features/drop/detail-screen";
import { PAGE_MESSAGES } from "@/lib/page-messages";

export default function Page() {
  return (
    <WithMessages add={PAGE_MESSAGES.drop}>
      <DetailRoute />
    </WithMessages>
  );
}
