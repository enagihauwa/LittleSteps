"use client";

import { useEffect } from "react";

import { IdleMascot, RevealGroup, RevealItem } from "@/components/delight";
import { AudioButton } from "@/components/shared/AudioButton";
import { QueryBoundary } from "@/components/shared/QueryBoundary";
import { SoundToggle } from "@/components/shared/SoundToggle";
import { TileCard } from "@/components/ui-child";
import { useBreakReminder } from "@/features/break/BreakReminder";
import { BadgePreview } from "@/features/rewards/BadgePreview";
import { categoryHref } from "@/lib/routes";

import { useActiveChild } from "../children/ActiveChildProvider";
import { Avatar } from "../children/Avatar";
import { categoryIcon, categoryTone, progressStars, useCategories } from "./playData";

/**
 * The child's home: a welcome with their avatar and a spoken hello, then one big tile for each
 * category they can play, each showing how far they have got in stars. Minimal words, large
 * targets, and the tiles appear one after another (calm mode fades them in, off shows them at
 * once). Everything is a real link, so touch, mouse and keyboard all work, and nothing leaves
 * the app. A small row of badges leads to the shelf of all of them (TKT-063).
 */
export function ChildHome() {
  const child = useActiveChild();
  const categories = useCategories(child.id);
  const { atBoundary } = useBreakReminder();

  // Opening this screen is a natural stopping point for the parent's break reminder.
  useEffect(() => {
    atBoundary();
  }, [atBoundary]);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col items-center gap-6 p-4 md:p-6">
      <header className="flex w-full max-w-2xl flex-wrap items-center justify-center gap-4 rounded-xl border-4 border-rainbow-yellow bg-surface p-4 text-center text-fg shadow-card">
        <Avatar avatarKey={child.avatarKey} size={96} />
        <div className="flex min-w-0 max-w-full flex-col items-center gap-2">
          <h1 className="max-w-full font-heading text-kid-heading font-bold wrap-anywhere">
            Hi, {child.nickname}!
          </h1>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <AudioButton
              caption="Say hello"
              text={`Hello ${child.nickname}! What shall we play?`}
            />
            <SoundToggle />
          </div>
        </div>
        <IdleMascot size="sm" />
      </header>

      <QueryBoundary
        query={categories}
        variant="child"
        isEmpty={(list) => list.length === 0}
        empty={
          <p className="text-center font-heading text-kid-title font-bold">
            Nothing to play yet. Ask a grown-up to help!
          </p>
        }
      >
        {(list) => (
          <RevealGroup className="grid w-full gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((category) => (
              <RevealItem key={category.id}>
                <TileCard
                  href={categoryHref(child.id, category.slug)}
                  title={category.title}
                  tone={categoryTone(category.colorToken)}
                  stars={progressStars(category.completedCount, category.lessonCount)}
                  icon={<span className="text-7xl">{categoryIcon(category.iconKey)}</span>}
                />
              </RevealItem>
            ))}
          </RevealGroup>
        )}
      </QueryBoundary>

      <BadgePreview />
    </div>
  );
}
