"use client";

import { notFound } from "next/navigation";
import { useEffect } from "react";

import { CategoryBackground, RevealGroup, RevealItem } from "@/components/delight";
import { QueryBoundary } from "@/components/shared/QueryBoundary";
import { TileCard } from "@/components/ui-child";
import { useBreakReminder } from "@/features/break/BreakReminder";
import type { CategoryKey } from "@/lib/delight";
import { lessonHref } from "@/lib/routes";
import { isApiError } from "@/services/api-error";

import { useActiveChild } from "../children/ActiveChildProvider";
import { categoryIcon, categoryTone, lessonIcon, useCategories, useLessons } from "./playData";

const KNOWN: CategoryKey[] = ["alphabet", "numbers", "colours-shapes", "animals", "objects"];

/**
 * The lessons of one category: a big tile for each, showing the stars earned so far, and a tick
 * in place of the picture once it is finished. An unknown category shows the child-friendly
 * "nothing here" page. The lessons sit on a solid panel over the category's lively background.
 */
export function CategoryScreen({ slug }: { slug: string }) {
  const child = useActiveChild();
  const lessons = useLessons(child.id, slug);
  const categories = useCategories(child.id);
  const { atBoundary } = useBreakReminder();

  // Opening this screen is a natural stopping point for the parent's break reminder.
  useEffect(() => {
    atBoundary();
  }, [atBoundary]);

  if (lessons.isError && isApiError(lessons.error) && lessons.error.status === 404) notFound();

  const category = categories.data?.find((c) => c.slug === slug);
  const key = (KNOWN as string[]).includes(slug) ? (slug as CategoryKey) : "numbers";

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 p-4 md:p-6">
      <CategoryBackground category={key}>
        <h1 className="mb-4 font-heading text-kid-heading font-bold">
          {category ? (
            <>
              <span aria-hidden="true">{categoryIcon(category.iconKey)} </span>
              {category.title}
            </>
          ) : (
            "Lessons"
          )}
        </h1>
        <QueryBoundary
          query={lessons}
          variant="child"
          isEmpty={(list) => list.length === 0}
          empty={
            <p className="text-center font-heading text-kid-title font-bold">
              No lessons here yet. Ask a grown-up to help!
            </p>
          }
        >
          {(list) => (
            <RevealGroup className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {list.map((lesson) => (
                <RevealItem key={lesson.id}>
                  <TileCard
                    href={lessonHref(child.id, lesson.id, slug)}
                    title={lesson.title}
                    tone={categoryTone(category?.colorToken ?? key)}
                    stars={lesson.bestStars}
                    icon={
                      <span className="text-6xl">
                        {lesson.status === "COMPLETED"
                          ? "✅"
                          : lessonIcon(lesson.slug, categoryIcon(category?.iconKey ?? key))}
                      </span>
                    }
                  />
                </RevealItem>
              ))}
            </RevealGroup>
          )}
        </QueryBoundary>
      </CategoryBackground>
    </div>
  );
}
