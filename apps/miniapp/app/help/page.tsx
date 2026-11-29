import { WithMessages } from "@drop/i18n";
import { HelpRoute } from "@/features/help/help-screen";
import { PAGE_MESSAGES } from "@/lib/page-messages";

export default function Page() {
  return (
    <WithMessages add={PAGE_MESSAGES.help}>
      <HelpRoute />
    </WithMessages>
  );
}
