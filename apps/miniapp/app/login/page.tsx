import { WithMessages } from "@drop/i18n";
import { LoginScreen } from "@/features/auth/login-screen";
import { PAGE_MESSAGES } from "@/lib/page-messages";

export default function Page() {
  return (
    <WithMessages add={PAGE_MESSAGES.auth}>
      <LoginScreen />
    </WithMessages>
  );
}
