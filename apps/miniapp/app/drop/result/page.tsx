import { Suspense } from "react";
import { IdPlaceholder } from "@/components/IdPlaceholder";

export default function Page() {
  return (
    <Suspense>
      <IdPlaceholder path="/drop/result" />
    </Suspense>
  );
}
