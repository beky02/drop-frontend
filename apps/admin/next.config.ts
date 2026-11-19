import type { NextConfig } from "next";

// The back office is a normal Next.js server build behind the VPN; server features are allowed here.
const config: NextConfig = {
  reactStrictMode: true,
  // Don't advertise the framework (X-Powered-By). Security headers and a CSP land before F11's login.
  poweredByHeader: false,
  transpilePackages: ["@drop/i18n", "@drop/ui"],
};

export default config;
