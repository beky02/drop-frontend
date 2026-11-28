import { WithMessages } from "@drop/i18n";
import { MyDropsRoute } from "@/features/my-drops/my-drops-screen";
import { PAGE_MESSAGES } from "@/lib/page-messages";

export default function Page() {
  return (
    <WithMessages add={PAGE_MESSAGES.myDrops}>
      <MyDropsRoute />
    </WithMessages>
  );
}
