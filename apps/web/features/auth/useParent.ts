"use client";

import { useQuery } from "@tanstack/react-query";
import { z } from "zod";

import { queryKeys } from "@/lib/query/query-keys";
import { apiClient } from "@/services/apiClient";

const parentSchema = z.object({
  id: z.string(),
  email: z.string(),
  displayName: z.string(),
  breakReminderMinutes: z.number().nullable(),
  createdAt: z.string(),
});
export type Parent = z.infer<typeof parentSchema>;

/**
 * The signed-in parent (GET /me), cached. The API client already tries one silent refresh on a
 * 401, so an error with status 401 here means the session really is over.
 */
export function useParent() {
  return useQuery({
    queryKey: queryKeys.me(),
    queryFn: ({ signal }) => apiClient.get("/me", { signal, schema: parentSchema }),
  });
}
