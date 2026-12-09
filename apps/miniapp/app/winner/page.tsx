import { WithMessages } from "@drop/i18n";
import { WinnerRoute } from "@/features/winner/winner-screen";
import { PAGE_MESSAGES } from "@/lib/page-messages";

export default function Page() {
  return (
    <WithMessages add={PAGE_MESSAGES.winner}>
      <WinnerRoute />
    </WithMessages>
  );
}
