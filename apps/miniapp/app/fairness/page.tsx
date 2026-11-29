import { WithMessages } from "@drop/i18n";
import { FairnessScreen } from "@/features/fairness/fairness-screen";
import { PAGE_MESSAGES } from "@/lib/page-messages";

export default function Page() {
  return (
    <WithMessages add={PAGE_MESSAGES.fairness}>
      <FairnessScreen />
    </WithMessages>
  );
}
