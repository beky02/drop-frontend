import { LiveRoute } from "@/features/live/live-room-screen";
import { LiveDemoSlot } from "@/lib/live-demo-slot";

export default function Page() {
  return (
    <>
      <LiveRoute />
      {/* Mock mode only (F06e): the demo panel; nothing in a live build. */}
      <LiveDemoSlot room />
    </>
  );
}
