import { WithMessages } from "@drop/i18n";
import { LimitsScreen } from "@/features/limits/limits-screen";
import { PAGE_MESSAGES } from "@/lib/page-messages";

export default function Page() {
  return (
    <WithMessages add={PAGE_MESSAGES.limits}>
      <LimitsScreen />
    </WithMessages>
  );
}
