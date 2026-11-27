import { WithMessages } from "@drop/i18n";
import { MeScreen } from "@/features/me/me-screen";
import { PAGE_MESSAGES } from "@/lib/page-messages";

export default function Page() {
  return (
    <WithMessages add={PAGE_MESSAGES.me}>
      <MeScreen />
    </WithMessages>
  );
}
