"use client";

import { AGE_GROUPS, PROGRESS_STATUSES } from "@littlesteps/shared";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";

import { TILE_TONES, type TileTone } from "@/components/ui-child/TileCard";
import { queryKeys } from "@/lib/query/query-keys";
import { isApiError } from "@/services/api-error";
import { apiClient } from "@/services/apiClient";

const categorySchema = z.object({
  id: z.string(),
  slug: z.string(),
  title: z.string(),
  description: z.string().nullable(),
  iconKey: z.string(),
  colorToken: z.string(),
  lessonCount: z.number(),
  completedCount: z.number(),
});
export type Category = z.infer<typeof categorySchema>;

const lessonSchema = z.object({
  id: z.string(),
  slug: z.string(),
  title: z.string(),
  iconKey: z.string().nullable(),
  minAgeGroup: z.enum(AGE_GROUPS),
  status: z.enum(PROGRESS_STATUSES),
  bestStars: z.number(),
});
export type Lesson = z.infer<typeof lessonSchema>;

/** The categories this child can play, with how many lessons they have finished. */
export function useCategories(childId: string) {
  return useQuery({
    queryKey: queryKeys.children.categories(childId),
    queryFn: ({ signal }) =>
      apiClient.get(`/children/${encodeURIComponent(childId)}/categories`, {
        signal,
        schema: z.array(categorySchema),
      }),
  });
}

/** The lessons of one category for this child, with status and best stars. */
export function useLessons(childId: string, slug: string) {
  return useQuery({
    queryKey: queryKeys.children.lessons(childId, slug),
    queryFn: ({ signal }) =>
      apiClient.get(
        `/children/${encodeURIComponent(childId)}/categories/${encodeURIComponent(slug)}/lessons`,
        { signal, schema: z.array(lessonSchema) },
      ),
    // A category that does not exist is a plain 404: do not retry it.
    retry: (count, error) => !(isApiError(error) && error.status === 404) && count < 2,
  });
}

/** A big picture for each category, until illustrated artwork replaces these. */
const CATEGORY_ICONS: Record<string, string> = {
  alphabet: "🔤",
  numbers: "🔢",
  "colours-shapes": "🎨",
  animals: "🐾",
  objects: "🧸",
};

export function categoryIcon(iconKey: string): string {
  return CATEGORY_ICONS[iconKey] ?? "⭐";
}

/** Lessons whose subject is not what the category picture shows get a picture of their own. */
const LESSON_ICONS: Record<string, string> = {
  "basic-shapes": "🔷",
  sorting: "🧩",
  "fruits-vegetables": "🍎",
  "around-the-house": "🏠",
  "my-body": "🖐️",
  "getting-around": "🚗",
};

/** The picture for one lesson: its own if it has one, otherwise its category's. */
export function lessonIcon(lessonSlug: string, fallbackCategoryIcon: string): string {
  return LESSON_ICONS[lessonSlug] ?? fallbackCategoryIcon;
}

/** The tile colour for a category (its own colour token, or the plain tile for an unknown one). */
export function categoryTone(colorToken: string): TileTone {
  return colorToken in TILE_TONES ? (colorToken as TileTone) : "neutral";
}

/** Progress shown as 0 to 3 stars: none until a lesson is finished, 3 only when all are. */
export function progressStars(completed: number, total: number): number {
  if (total <= 0 || completed <= 0) return 0;
  if (completed >= total) return 3;
  return Math.min(2, Math.max(1, Math.floor((3 * completed) / total)));
}
