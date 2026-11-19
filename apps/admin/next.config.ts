import type { NextConfig } from "next";

// The back office is a normal Next.js server build behind the VPN; server features are allowed here.
const config: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ["@drop/i18n", "@drop/ui"],
};

export default config;
