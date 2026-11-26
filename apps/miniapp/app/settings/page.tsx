import { WithMessages } from "@drop/i18n";
import { SettingsScreen } from "@/features/settings/settings-screen";
import { PAGE_MESSAGES } from "@/lib/page-messages";

export default function Page() {
  return (
    <WithMessages add={PAGE_MESSAGES.settings}>
      <SettingsScreen />
    </WithMessages>
  );
}
