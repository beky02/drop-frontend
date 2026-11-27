"use client";

import { configQuery, type ApiClient, type AppConfig } from "@drop/api";
import { useQuery } from "@tanstack/react-query";
import { api as appApi } from "../lib/api";
import { FALLBACK_CONFIG } from "./fallback";

/**
 * The app's remote config (F25): `GET /config` through TanStack Query (a minute fresh), else the bundled phase-1
 * copy while it loads or when it fails. Server state, never in zustand (ADR-F11). `fromServer` says which.
 */
export function useConfig(api: ApiClient = appApi): AppConfig & { fromServer: boolean } {
  const { data } = useQuery(configQuery(api));
  return data ? { ...data, fromServer: true } : { ...FALLBACK_CONFIG, fromServer: false };
}
