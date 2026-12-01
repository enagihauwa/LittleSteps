import type { Metadata } from "next";

import { LessonPlayer } from "@/features/play/lesson/LessonPlayer";
import { queryKeys } from "@/lib/query/query-keys";
import { safeCategorySlug } from "@/lib/routes";
import { isId, Prefetched, serverGet } from "@/lib/server/prefetch";

export const metadata: Metadata = { title: "Lesson" };

export default async function LessonPage({
  params,
  searchParams,
}: {
  params: Promise<{ lessonId: string }>;
  searchParams: Promise<{ category?: string | string[] }>;
}) {
  const { lessonId } = await params;
  const { category } = await searchParams;
  return (
    <main id="main-content">
      {/* The lesson, and then its first activity: the two the browser would ask for in turn. */}
      <Prefetched
        queries={async (client) => {
          if (!isId(lessonId)) return;
          const key = queryKeys.lessons.detail(lessonId);
          await client.prefetchQuery({
            queryKey: key,
            queryFn: () => serverGet(`/lessons/${lessonId}`),
          });
          const first = client.getQueryData<{ activities?: { id?: string }[] }>(key)
            ?.activities?.[0]?.id;
          if (!first || !isId(first)) return;
          await client.prefetchQuery({
            queryKey: queryKeys.activities.detail(first),
            queryFn: () => serverGet(`/activities/${first}`),
          });
        }}
      >
        <LessonPlayer
          lessonId={lessonId}
          categorySlug={safeCategorySlug(typeof category === "string" ? category : undefined)}
        />
      </Prefetched>
    </main>
  );
}
