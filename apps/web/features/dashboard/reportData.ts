"use client";

import { useQuery } from "@tanstack/react-query";
import { z } from "zod";

import { queryKeys } from "@/lib/query/query-keys";
import { apiClient } from "@/services/apiClient";

const progressSchema = z.array(
  z.object({
    slug: z.string(),
    title: z.string(),
    lessonCount: z.number(),
    completedCount: z.number(),
    stars: z.number(),
    lessons: z.array(
      z.object({
        id: z.string(),
        slug: z.string(),
        title: z.string(),
        status: z.enum(["NOT_STARTED", "IN_PROGRESS", "COMPLETED"]),
        bestStars: z.number(),
        completedAt: z.string().nullable(),
        lastPlayedAt: z.string().nullable(),
      }),
    ),
  }),
);
export type ProgressCategory = z.infer<typeof progressSchema>[number];

/** Progress per category and lesson (GET /children/:id/progress). */
export function useProgress(childId: string) {
  return useQuery({
    queryKey: queryKeys.children.progress(childId),
    queryFn: ({ signal }) =>
      apiClient.get(`/children/${encodeURIComponent(childId)}/progress`, {
        signal,
        schema: progressSchema,
      }),
  });
}
