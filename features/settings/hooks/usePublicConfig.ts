"use client";

import { useQuery } from "@tanstack/react-query";
import { PublicConfig, DEFAULT_PUBLIC_CONFIG } from "../types/config.types";

export function usePublicConfigQuery(initialData?: PublicConfig) {
  return useQuery<PublicConfig>({
    queryKey: ["public", "config"],
    queryFn: async () => {
      const res = await fetch("/api/v1/config", { cache: "no-store" });
      if (!res.ok) {
        throw new Error("Failed to fetch public configuration");
      }
      const json = await res.json();
      return json.data ?? DEFAULT_PUBLIC_CONFIG;
    },
    initialData,
    staleTime: 30 * 1000,
    refetchOnWindowFocus: true,
    placeholderData: initialData ?? DEFAULT_PUBLIC_CONFIG,
  });
}
