import { WithMessages } from "@drop/i18n";
import { SignupScreen } from "@/features/auth/signup-screen";
import { PAGE_MESSAGES } from "@/lib/page-messages";

export default function Page() {
  return (
    <WithMessages add={PAGE_MESSAGES.auth}>
      <SignupScreen />
    </WithMessages>
  );
}
