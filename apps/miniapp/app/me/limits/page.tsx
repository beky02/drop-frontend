import { WithMessages } from "@drop/i18n";
import { LimitsRoute } from "@/features/limits/limits-route";
import { PAGE_MESSAGES } from "@/lib/page-messages";

export default function Page() {
  return (
    <WithMessages add={PAGE_MESSAGES.limits}>
      <LimitsRoute />
    </WithMessages>
  );
}
