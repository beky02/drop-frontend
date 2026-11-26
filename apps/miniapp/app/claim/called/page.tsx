import { WithMessages } from "@drop/i18n";
import { IdRoute } from "@/components/IdRoute";
import { PAGE_MESSAGES } from "@/lib/page-messages";

export default function Page() {
  return (
    <WithMessages add={PAGE_MESSAGES.placeholder}>
      <IdRoute path="/claim/called" />
    </WithMessages>
  );
}
