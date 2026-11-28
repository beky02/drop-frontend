import { WithMessages } from "@drop/i18n";
import { WalletScreen } from "@/features/wallet/wallet-screen";
import { PAGE_MESSAGES } from "@/lib/page-messages";

export default function Page() {
  return (
    <WithMessages add={PAGE_MESSAGES.wallet}>
      <WalletScreen />
    </WithMessages>
  );
}
