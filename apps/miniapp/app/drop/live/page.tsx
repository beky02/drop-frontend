import { WithMessages } from "@drop/i18n";
import { LiveRoute } from "@/features/live/live-room-screen";
import { LiveDemoSlot } from "@/lib/live-demo-slot";
import { PAGE_MESSAGES } from "@/lib/page-messages";

export default function Page() {
  return (
    <WithMessages add={PAGE_MESSAGES.live}>
      <LiveRoute />
      {/* Mock mode only (F06e): the demo panel; nothing in a live build. */}
      <LiveDemoSlot room />
    </WithMessages>
  );
}
