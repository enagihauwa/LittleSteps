"use client";

import { RevealGroup, RevealItem } from "@/components/delight";
import { QueryBoundary } from "@/components/shared/QueryBoundary";
import { VisuallyHidden } from "@/components/shared/VisuallyHidden";
import { useAudio } from "@/hooks/useAudio";

import { useActiveChild } from "../children/ActiveChildProvider";
import { BadgeArt } from "./BadgeArt";
import { type ShelfReward, useRewards } from "./rewardsData";

/** What a badge that is still to be found says: gentle, never a failure. */
export const LOCKED_HINT = "Keep playing to find this one!";

function BadgeCard({ reward }: { reward: ShelfReward }) {
  const { play } = useAudio();
  const earned = reward.earnedAt !== null;
  const words = earned ? `${reward.title}. ${reward.description}` : LOCKED_HINT;
  return (
    <button
      type="button"
      data-earned={earned ? "true" : "false"}
      onClick={() => void play({ text: words })}
      className="flex w-full cursor-pointer touch-manipulation flex-col items-center gap-2 rounded-card bg-surface p-4 text-center shadow-card"
    >
      <BadgeArt iconKey={reward.iconKey} size={104} locked={!earned} glow={earned} />
      <span className="font-heading text-kid-body font-bold text-fg">
        {earned ? reward.title : "A badge to find"}
      </span>{" "}
      <span className="font-heading text-kid-body text-fg-muted">
        {earned ? reward.description : LOCKED_HINT}
      </span>
      {earned ? <VisuallyHidden> Earned</VisuallyHidden> : null}
    </button>
  );
}

/**
 * The child's badges: the ones found, in colour with their words, and the ones still to find as
 * soft silhouettes with a gentle hint. Tapping a badge says its words. Nothing here counts
 * anything against the child: a locked badge is simply not found yet.
 */
export function RewardsShelf() {
  const child = useActiveChild();
  const rewards = useRewards(child.id);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 p-4 md:p-6">
      <QueryBoundary
        query={rewards}
        variant="child"
        isEmpty={(list) => list.length === 0}
        empty={
          <p className="text-center font-heading text-kid-title font-bold">
            There are no badges yet. Keep playing!
          </p>
        }
      >
        {(list) => {
          const found = list.filter((r) => r.earnedAt !== null).length;
          return (
            <>
              <header className="flex flex-col items-center gap-2 text-center">
                <h1 className="font-heading text-kid-heading font-bold">My badges</h1>
                <p role="status" className="font-heading text-kid-title">
                  {found === 0
                    ? "Your first badge is waiting for you!"
                    : `You found ${found} of ${list.length} badges!`}
                </p>
              </header>
              <RevealGroup className="grid w-full grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
                {list.map((reward) => (
                  <RevealItem key={reward.code}>
                    <BadgeCard reward={reward} />
                  </RevealItem>
                ))}
              </RevealGroup>
            </>
          );
        }}
      </QueryBoundary>
    </div>
  );
}
