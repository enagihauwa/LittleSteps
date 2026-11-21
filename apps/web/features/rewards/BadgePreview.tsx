"use client";

import Link from "next/link";

import { BIG_BUTTON_SIZES, BIG_BUTTON_VARIANTS } from "@/components/ui-child/BigButton";
import { rewardsHref } from "@/lib/routes";

import { useActiveChild } from "../children/ActiveChildProvider";
import { BadgeArt } from "./BadgeArt";
import { useRewards } from "./rewardsData";

const SHOWN = 4;

const LINK = [
  "inline-flex cursor-pointer touch-manipulation items-center justify-center gap-3",
  "rounded-control font-heading font-bold shadow-card",
  BIG_BUTTON_VARIANTS.accent,
  BIG_BUTTON_SIZES.md,
].join(" ");

/**
 * A small row of badges on the child's home: the ones found most recently (or soft silhouettes
 * while there are none) and a big link to all of them. It is quiet while loading and if it
 * cannot load: the home must never be held up or spoilt by it.
 */
export function BadgePreview() {
  const child = useActiveChild();
  const rewards = useRewards(child.id);
  if (!rewards.data || rewards.data.length === 0) return null;

  const earned = rewards.data
    .filter((r) => r.earnedAt !== null)
    .sort((a, b) => String(b.earnedAt).localeCompare(String(a.earnedAt)));
  const shown = earned.slice(0, SHOWN);
  const empties = Math.max(0, Math.min(SHOWN, 3) - shown.length);

  return (
    <section
      aria-labelledby="badges-title"
      className="flex flex-col items-center gap-3 text-center"
    >
      <h2 id="badges-title" className="font-heading text-kid-title font-bold">
        My badges
      </h2>
      <div className="flex flex-wrap items-center justify-center gap-3" data-count={earned.length}>
        {shown.map((r) => (
          <span key={r.code} title={r.title}>
            <BadgeArt iconKey={r.iconKey} size={64} glow />
          </span>
        ))}
        {Array.from({ length: empties }, (_, i) => (
          <BadgeArt key={`empty-${i}`} iconKey="star" size={64} locked />
        ))}
      </div>
      <p className="font-heading text-kid-body">
        {earned.length === 0
          ? "Play to find your first badge!"
          : `You found ${earned.length} ${earned.length === 1 ? "badge" : "badges"}!`}
      </p>
      <Link href={rewardsHref(child.id)} className={LINK}>
        See all my badges
      </Link>
    </section>
  );
}
