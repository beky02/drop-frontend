import { WithMessages } from "@drop/i18n";
import { ResultRoute } from "@/features/result/result-screen";
import { PAGE_MESSAGES } from "@/lib/page-messages";

export default function Page() {
  return (
    <WithMessages add={PAGE_MESSAGES.result}>
      <ResultRoute />
    </WithMessages>
  );
}
