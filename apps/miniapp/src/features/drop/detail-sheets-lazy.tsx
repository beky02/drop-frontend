"use client";

// Detail's bid prices and share sheets in their own chunk (F90, the 290 kB gate): mounted closed with the page, so the
// chunk comes in right after the first screen and a tap finds it ready; a `?sheet=` link opens it once it is in. A chunk
// that fails renders nothing and the page stays (LazyPart).
import { lazy, type ComponentProps } from "react";
import { LazyPart } from "../home/lazy-part";
import type { PricesSheetPart, ShareSheetPart } from "./detail-sheets";

const Prices = lazy(() =>
  import("./detail-sheets").then((module) => ({ default: module.PricesSheetPart })),
);
const Share = lazy(() =>
  import("./detail-sheets").then((module) => ({ default: module.ShareSheetPart })),
);

export function LazyPricesSheet(props: ComponentProps<typeof PricesSheetPart>) {
  return (
    <LazyPart>
      <Prices {...props} />
    </LazyPart>
  );
}

export function LazyShareSheet(props: ComponentProps<typeof ShareSheetPart>) {
  return (
    <LazyPart>
      <Share {...props} />
    </LazyPart>
  );
}
