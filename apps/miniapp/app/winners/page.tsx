import { WithMessages } from "@drop/i18n";
import { WinnersScreen } from "@/features/winners/winners-screen";
import { PAGE_MESSAGES } from "@/lib/page-messages";

export default function Page() {
  return (
    <WithMessages add={PAGE_MESSAGES.winners}>
      <WinnersScreen />
    </WithMessages>
  );
}
