"use client";

import { useQuery } from "@tanstack/react-query";
import { z } from "zod";

import { queryKeys } from "@/lib/query/query-keys";
import { apiClient } from "@/services/apiClient";

const summarySchema = z.object({
  totalStars: z.number(),
  lessons: z.object({ completed: z.number(), total: z.number() }),
  categories: z.array(
    z.object({
      slug: z.string(),
      title: z.string(),
      lessonCount: z.number(),
      completedCount: z.number(),
      stars: z.number(),
      explored: z.boolean(),
    }),
  ),
  categoriesExplored: z.number(),
  rewards: z.object({ earned: z.number(), total: z.number() }),
  lastPlayedAt: z.string().nullable(),
  completedLessons: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      categorySlug: z.string(),
      categoryTitle: z.string(),
      bestStars: z.number(),
      completedAt: z.string(),
    }),
  ),
});
export type DashboardSummary = z.infer<typeof summarySchema>;

/** One child's progress at a glance (GET /children/:id/dashboard/summary). */
export function useDashboardSummary(childId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.children.dashboard.summary(childId ?? ""),
    queryFn: ({ signal }) =>
      apiClient.get(`/children/${encodeURIComponent(childId ?? "")}/dashboard/summary`, {
        signal,
        schema: summarySchema,
      }),
    enabled: !!childId,
  });
}
