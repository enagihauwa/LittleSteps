"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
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

const historySchema = z.object({
  items: z.array(
    z.object({
      attemptId: z.string(),
      completedAt: z.string(),
      stars: z.number(),
      hintsUsed: z.number(),
      retries: z.number(),
      activity: z.object({ id: z.string(), title: z.string(), type: z.string() }),
      lessonTitle: z.string(),
      categorySlug: z.string(),
      categoryTitle: z.string(),
    }),
  ),
  page: z.number(),
  pageSize: z.number(),
  total: z.number(),
});
export type HistoryPage = z.infer<typeof historySchema>;
export type HistoryItem = HistoryPage["items"][number];

/** One page of a child's finished activities, newest first (GET .../dashboard/history). */
export function useHistory(childId: string, page: number, pageSize: number) {
  return useQuery({
    queryKey: queryKeys.children.dashboard.history(childId, page, pageSize),
    queryFn: ({ signal }) =>
      apiClient.get(`/children/${encodeURIComponent(childId)}/dashboard/history`, {
        signal,
        query: { page, pageSize },
        schema: historySchema,
      }),
    placeholderData: keepPreviousData,
  });
}

const practiceSchema = z.object({
  disclaimer: z.string(),
  suggestions: z.array(
    z.object({
      kind: z.enum(["PLAY_AGAIN", "FINISH_LESSON", "TRY_CATEGORY"]),
      categorySlug: z.string(),
      categoryTitle: z.string(),
      lessonId: z.string().nullable(),
      lessonTitle: z.string().nullable(),
      reason: z.string(),
    }),
  ),
});
export type PracticeIdeas = z.infer<typeof practiceSchema>;

/** Gentle ideas for more practice (GET .../dashboard/practice). */
export function usePractice(childId: string) {
  return useQuery({
    queryKey: queryKeys.children.dashboard.practice(childId),
    queryFn: ({ signal }) =>
      apiClient.get(`/children/${encodeURIComponent(childId)}/dashboard/practice`, {
        signal,
        schema: practiceSchema,
      }),
  });
}
