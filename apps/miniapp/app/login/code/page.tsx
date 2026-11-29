import { WithMessages } from "@drop/i18n";
import { CodeScreen } from "@/features/auth/code-screen";
import { PAGE_MESSAGES } from "@/lib/page-messages";

export default function Page() {
  return (
    <WithMessages add={PAGE_MESSAGES.auth}>
      <CodeScreen />
    </WithMessages>
  );
}
