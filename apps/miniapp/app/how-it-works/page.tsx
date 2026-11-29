import { WithMessages } from "@drop/i18n";
import { HowScreen } from "@/features/how/how-screen";
import { PAGE_MESSAGES } from "@/lib/page-messages";

export default function Page() {
  return (
    <WithMessages add={PAGE_MESSAGES.howItWorks}>
      <HowScreen />
    </WithMessages>
  );
}
