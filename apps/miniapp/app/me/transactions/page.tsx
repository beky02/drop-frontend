import { WithMessages } from "@drop/i18n";
import { TransactionsRoute } from "@/features/transactions/transactions-screen";
import { PAGE_MESSAGES } from "@/lib/page-messages";

export default function Page() {
  return (
    <WithMessages add={PAGE_MESSAGES.transactions}>
      <TransactionsRoute />
    </WithMessages>
  );
}
