"use client";

import { ACTIVITY_TYPES, AGE_GROUPS } from "@littlesteps/shared";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";

import { queryKeys } from "@/lib/query/query-keys";
import { isApiError } from "@/services/api-error";
import { apiClient } from "@/services/apiClient";

const lessonSchema = z.object({
  id: z.string(),
  slug: z.string(),
  title: z.string(),
  iconKey: z.string().nullable(),
  minAgeGroup: z.enum(AGE_GROUPS),
  activities: z.array(
    z.object({ id: z.string(), type: z.enum(ACTIVITY_TYPES), title: z.string() }),
  ),
});
export type LessonData = z.infer<typeof lessonSchema>;

const optionSchema = z.object({
  id: z.string(),
  label: z.string().nullable(),
  mediaKey: z.string().nullable(),
  audioKey: z.string().nullable(),
  isCorrect: z.boolean(),
  matchGroup: z.string().nullable(),
});

const activitySchema = z.object({
  id: z.string(),
  lessonId: z.string(),
  type: z.enum(ACTIVITY_TYPES),
  title: z.string(),
  instruction: z.string().nullable(),
  audioKey: z.string().nullable(),
  config: z.record(z.string(), z.unknown()),
  questions: z.array(
    z.object({
      id: z.string(),
      prompt: z.string().nullable(),
      audioKey: z.string().nullable(),
      mediaKey: z.string().nullable(),
      options: z.array(optionSchema),
    }),
  ),
});

const notFoundIsFinal = (count: number, error: unknown) =>
  !(isApiError(error) && error.status === 404) && count < 2;

/** A lesson with its activities (titles and types), in order. */
export function useLesson(lessonId: string) {
  return useQuery({
    queryKey: queryKeys.lessons.detail(lessonId),
    queryFn: ({ signal }) =>
      apiClient.get(`/lessons/${encodeURIComponent(lessonId)}`, { signal, schema: lessonSchema }),
    retry: notFoundIsFinal,
  });
}

/** One full activity: questions, options and settings. */
export function useActivity(activityId: string) {
  return useQuery({
    queryKey: queryKeys.activities.detail(activityId),
    queryFn: ({ signal }) =>
      apiClient.get(`/activities/${encodeURIComponent(activityId)}`, {
        signal,
        schema: activitySchema,
      }),
    retry: notFoundIsFinal,
  });
}
