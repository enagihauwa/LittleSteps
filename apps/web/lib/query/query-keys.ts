/**
 * Query key conventions (TanStack Query):
 *
 *  1. A key is an array that goes from general to specific: resource, then ids, then a
 *     sub-resource, then an object of filters last. `["children", childId, "progress"]`.
 *  2. Always build keys with this factory, never by hand, so a typo cannot create a second cache.
 *  3. Anything about a child includes the childId, so switching child never shows another
 *     child's data.
 *  4. Invalidate by prefix: `queryClient.invalidateQueries({ queryKey: queryKeys.children.all() })`
 *     refreshes the list, every child and everything below them.
 *  5. Keys hold only values that identify the data (ids, filters), never tokens or personal text.
 */
export const queryKeys = {
  me: () => ["me"] as const,
  consent: {
    current: () => ["consent", "current"] as const,
  },
  children: {
    all: () => ["children"] as const,
    detail: (childId: string) => ["children", childId] as const,
    categories: (childId: string) => ["children", childId, "categories"] as const,
    lessons: (childId: string, categorySlug: string) =>
      ["children", childId, "categories", categorySlug, "lessons"] as const,
    progress: (childId: string) => ["children", childId, "progress"] as const,
    rewards: (childId: string) => ["children", childId, "rewards"] as const,
    dashboard: {
      summary: (childId: string) => ["children", childId, "dashboard", "summary"] as const,
      history: (childId: string, page: number, pageSize: number) =>
        ["children", childId, "dashboard", "history", page, pageSize] as const,
      practice: (childId: string) => ["children", childId, "dashboard", "practice"] as const,
    },
  },
  lessons: {
    detail: (lessonId: string) => ["lessons", lessonId] as const,
  },
  activities: {
    detail: (activityId: string) => ["activities", activityId] as const,
  },
} as const;
