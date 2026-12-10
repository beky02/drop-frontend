"use client";

// The wallet's width switch (F105 plan D8; F100's and F103's way), for both routes: from 1024 px `/me/wallet` and
// `/me/transactions` draw the one desktop Wallet page (its own lazy chunk; the phone page in its place if it can't load,
// and the chrome off for the visit); below, each route's phone page. The exported HTML and the first render are the
// phone's, hidden from 1024 px where the desktop skeleton shows by CSS (F98: desktop-shaped from the first paint).
import type { ApiClient } from "@drop/api";
import type { ReactNode } from "react";
import { LazyBoundary } from "../../components/lazy-boundary";
import type { Session } from "../../lib/session";
import { reportDesktopFailure, useDesktopFailed } from "../../shell/desktop-pages";
import { useDesktopLayout, useDesktopLoading } from "../../shell/use-desktop";
import { LazyDesktopWallet } from "./desktop/desktop-wallet-lazy";
import { WalletSkeleton } from "./desktop/wallet-skeleton";

/** The desktop skeleton beside a phone page while the width isn't known (CSS shows it from 1024 px), or on desktop. */
export function DesktopFirstPaint() {
  const desktopLoading = useDesktopLoading();
  return desktopLoading ? (
    <div className="hidden lg:block">
      <WalletSkeleton />
    </div>
  ) : null;
}

export function WalletLayout({
  api,
  session,
  transactions = false,
  phone,
}: {
  api: ApiClient;
  session: Session;
  /** The route is `/me/transactions`: the desktop page opens with its search focused. */
  transactions?: boolean;
  /** The route's phone page; `hidden`: hidden from 1024 px (not after a desktop chunk failed). */
  phone: (hidden: boolean) => ReactNode;
}) {
  const failed = useDesktopFailed();
  const desktop = useDesktopLayout();
  if (desktop) {
    return (
      <LazyBoundary
        fallback={phone(false)}
        holding={<WalletSkeleton />}
        onFail={reportDesktopFailure}
      >
        <LazyDesktopWallet api={api} session={session} focusSearch={transactions} />
      </LazyBoundary>
    );
  }
  return (
    <>
      {phone(!failed)}
      <DesktopFirstPaint />
    </>
  );
}
