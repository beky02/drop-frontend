import { WithMessages } from "@drop/i18n";
import { PracticeRoom } from "@/features/practice/practice-room";
import { PAGE_MESSAGES } from "@/lib/page-messages";

export default function Page() {
  return (
    <WithMessages add={PAGE_MESSAGES.practiceLive}>
      <PracticeRoom />
    </WithMessages>
  );
}
