import { WithMessages } from "@drop/i18n";
import { WelcomeScreen } from "@/features/welcome/welcome-screen";
import { PAGE_MESSAGES } from "@/lib/page-messages";

export default function Page() {
  return (
    <WithMessages add={PAGE_MESSAGES.welcome}>
      <WelcomeScreen />
    </WithMessages>
  );
}
