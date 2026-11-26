import { WithMessages } from "@drop/i18n";
import { HomeScreen } from "@/features/home/home-screen";
import { LiveDemoSlot } from "@/lib/live-demo-slot";
import { PAGE_MESSAGES } from "@/lib/page-messages";

export default function Page() {
  return (
    <WithMessages add={PAGE_MESSAGES.home}>
      <HomeScreen />
      {/* Mock mode only (F06h): the demo panel's "Run a drop"; nothing in a live build. */}
      <LiveDemoSlot />
    </WithMessages>
  );
}
