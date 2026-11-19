import type { Metadata } from "next";

import { LessonPlayer } from "@/features/play/lesson/LessonPlayer";
import { safeCategorySlug } from "@/lib/routes";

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
      <LessonPlayer
        lessonId={lessonId}
        categorySlug={safeCategorySlug(typeof category === "string" ? category : undefined)}
      />
    </main>
  );
}
