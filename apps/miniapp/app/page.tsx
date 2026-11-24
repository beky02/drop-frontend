import { HomeScreen } from "@/features/home/home-screen";
import { LiveDemoSlot } from "@/lib/live-demo-slot";

export default function Page() {
  return (
    <>
      <HomeScreen />
      {/* Mock mode only (F06h): the demo panel's "Run a drop"; nothing in a live build. */}
      <LiveDemoSlot />
    </>
  );
}
