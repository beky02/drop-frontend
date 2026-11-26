import { WithMessages } from "@drop/i18n";
import { WaitRoute } from "@/features/wait/wait-screen";
import { PAGE_MESSAGES } from "@/lib/page-messages";

export default function Page() {
  return (
    <WithMessages add={PAGE_MESSAGES.wait}>
      <WaitRoute />
    </WithMessages>
  );
}
