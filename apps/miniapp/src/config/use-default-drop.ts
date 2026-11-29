"use client";

import { configQuery, type ApiClient, type AppConfig } from "@drop/api";
import { useQuery } from "@tanstack/react-query";
import { api as appApi } from "../lib/api";

export type DefaultDrop = AppConfig["defaultDrop"];

/**
 * `/config`'s `defaultDrop`, read only where a page explains drops in general with real numbers: I1 How it works (F34b
 * plan D2) and I5's first common question (F34c plan D2, the owner's approved line). The usual terms a drop starts from;
 * `useConfig()` keeps it out of every other screen (F25 review M1: a drop's own terms always win where one drop is
 * shown), and there is no bundled fallback: no answer, no numbers.
 */
export function useDefaultDrop(api: ApiClient = appApi) {
  return useQuery({ ...configQuery(api), select: (config): DefaultDrop => config.defaultDrop });
}
