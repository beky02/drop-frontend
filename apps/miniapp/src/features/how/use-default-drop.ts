"use client";

import { configQuery, type ApiClient, type AppConfig } from "@drop/api";
import { useQuery } from "@tanstack/react-query";
import { api as appApi } from "../../lib/api";

export type DefaultDrop = AppConfig["defaultDrop"];

/**
 * `/config`'s `defaultDrop` for I1 How it works only (F34b plan D2): the usual terms a drop starts from, so the page
 * explains with real numbers. `useConfig()` keeps it out of every other screen (F25 review M1: a drop's own terms always
 * win), and there is no bundled fallback: no answer, no numbers.
 */
export function useDefaultDrop(api: ApiClient = appApi) {
  return useQuery({ ...configQuery(api), select: (config): DefaultDrop => config.defaultDrop });
}
