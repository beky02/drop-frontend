import { WithMessages } from "@drop/i18n";
import { WelcomeRoute } from "@/features/auth/welcome-route";
import { PAGE_MESSAGES } from "@/lib/page-messages";

export default function Page() {
  return (
    <WithMessages add={PAGE_MESSAGES.welcome}>
      <WelcomeRoute />
    </WithMessages>
  );
}
