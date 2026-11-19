import { I18nProvider } from "@drop/i18n";
import type { Metadata } from "next";
import { Inter } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

export const metadata: Metadata = {
  title: "DROP admin",
};

// Internal tool: English for now; F11 decides whether the back office is bilingual.
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="font-sans antialiased">
        <I18nProvider locale="en">{children}</I18nProvider>
      </body>
    </html>
  );
}
