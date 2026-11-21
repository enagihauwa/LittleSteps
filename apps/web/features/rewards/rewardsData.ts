"use client";

import { useQuery } from "@tanstack/react-query";
import { z } from "zod";

import { queryKeys } from "@/lib/query/query-keys";
import { apiClient } from "@/services/apiClient";

export const rewardSchema = z.object({
  code: z.string(),
  title: z.string(),
  description: z.string(),
  type: z.enum(["BADGE", "MILESTONE"]),
  iconKey: z.string(),
});
export type Reward = z.infer<typeof rewardSchema>;

const shelfSchema = z.array(rewardSchema.extend({ earnedAt: z.string().nullable() }));
export type ShelfReward = z.infer<typeof shelfSchema>[number];

/** The child's reward shelf: every badge, with when it was earned (null while still to be found). */
export function useRewards(childId: string) {
  return useQuery({
    queryKey: queryKeys.children.rewards(childId),
    queryFn: ({ signal }) =>
      apiClient.get(`/children/${encodeURIComponent(childId)}/rewards`, {
        signal,
        schema: shelfSchema,
      }),
  });
}
