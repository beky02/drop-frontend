import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import type { ReactNode } from "react";
import { BackHistoryRecord } from "@/lib/back";
import { Providers } from "./providers";
import "./globals.css";

// Inter (Latin and numbers) is self-hosted at build time. Amharic deliberately has no web font: the
// phone's own Ethiopic font renders it — Noto Sans Ethiopic on Android, the design's font — which keeps
// ~200 kB of font off every first load (ADR-F07, CLAUDE.md rule 10).
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

export const metadata: Metadata = {
  title: "DROP",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // `DEFAULT_LOCALE`, the exported HTML's language: a literal, as @drop/i18n's provider is client-only.
    <html lang="en" className={inter.variable}>
      <body className="font-sans antialiased">
        {/* The in-app history Back reads (F40): installed while the page hydrates. */}
        <BackHistoryRecord />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
