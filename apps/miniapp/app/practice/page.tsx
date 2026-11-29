import { WithMessages } from "@drop/i18n";
import { PracticeTour } from "@/features/practice/tour-screen";
import { PAGE_MESSAGES } from "@/lib/page-messages";

export default function Page() {
  return (
    <WithMessages add={PAGE_MESSAGES.practice}>
      <PracticeTour step="watch" />
    </WithMessages>
  );
}
