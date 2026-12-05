"use client";

import { configQuery, type ApiClient, type AppConfig } from "@drop/api";
import { useQuery } from "@tanstack/react-query";
import { api as appApi } from "../lib/api";
import { FALLBACK_CONFIG } from "./fallback";

/**
 * `/config` as the mini-app reads it: everything but `defaultDrop`, the admin console's starting point for a new drop.
 * A drop's own terms always win (contract), so the app never sees a default fee, ladder or max spend to show by mistake.
 */
export type AppSettings = Omit<AppConfig, "defaultDrop">;

function settingsOf(config: AppConfig): AppSettings {
  const settings: Partial<AppConfig> = { ...config };
  delete settings.defaultDrop;
  return settings as AppSettings;
}

/**
 * The app's remote config (F25): `GET /config` through TanStack Query (a minute fresh), else the bundled phase-1
 * copy while it loads or when it fails. Server state, never in zustand (ADR-F11). `fromServer` says which.
 */
export function useConfig(
  api: ApiClient = appApi,
  {
    readOnMount = true,
  }: {
    /**
     * `false`: a reader at a moment every player shares (the live room's start, the result after a close) takes the
     * cached copy and reads only without one (F75 D5); its lifetime still applies to every other reader.
     */
    readOnMount?: boolean;
  } = {},
): AppSettings & { fromServer: boolean } {
  const { data } = useQuery({
    ...configQuery(api),
    select: settingsOf,
    ...(readOnMount ? {} : { refetchOnMount: false }),
  });
  return data ? { ...data, fromServer: true } : { ...FALLBACK_CONFIG, fromServer: false };
}
