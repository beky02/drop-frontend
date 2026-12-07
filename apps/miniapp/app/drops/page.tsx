import { WithMessages } from "@drop/i18n";
import { Suspense } from "react";
import { DropsLoading, DropsScreen } from "@/features/drops/drops-screen";
import { PAGE_MESSAGES } from "@/lib/page-messages";

export default function Page() {
  return (
    <WithMessages add={PAGE_MESSAGES.drops}>
      {/* The chip is in the URL (`?type=`, read with useSearchParams): the export paints the title and loading first. */}
      <Suspense fallback={<DropsLoading />}>
        <DropsScreen />
      </Suspense>
    </WithMessages>
  );
}
