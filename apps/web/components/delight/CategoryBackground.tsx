"use client";

import { motion } from "framer-motion";
import type { ReactNode } from "react";

import { LottieAnimation } from "@/components/shared/LottieAnimation";
import { useMotionPreference } from "@/hooks/useMotionPreference";
import { CATEGORY_BACKGROUND, type CategoryKey, DRIFT } from "@/lib/delight";
import type { MotionLevel } from "@/lib/motion-level";

interface Props {
  category: CategoryKey;
  children: ReactNode;
  /**
   * Put the content on a solid white panel (default). Text always needs a solid, contrast-checked
   * surface: the colours and gradients behind are decoration only.
   */
  panel?: boolean;
  /** Shows it at a chosen motion level instead of the person's setting. Gallery and tests only. */
  previewLevel?: MotionLevel;
}

/**
 * A lively backdrop for a category: a soft gradient, two shapes that drift at different speeds
 * (parallax) for a few seconds and then rest, and drifting clouds. All of it is decoration:
 * hidden from assistive technology, ignoring the pointer, and behind the content. At calm and
 * off levels the shapes and clouds sit still. The content is on a solid panel so its contrast is
 * the normal text-on-surface pair (AA), whatever the background does.
 */
export function CategoryBackground({ category, children, panel = true, previewLevel }: Props) {
  const { level: preferred } = useMotionPreference();
  const level = previewLevel ?? preferred;
  const drifting = level === "full";

  const drift = (distance: number) => ({
    animate: { x: drifting ? distance : 0 },
    transition: { duration: DRIFT.seconds, ease: "easeInOut" as const },
  });

  return (
    <div
      data-category={category}
      data-motion={level}
      className={`relative overflow-hidden rounded-card ${CATEGORY_BACKGROUND[category]}`}
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <motion.span
          data-depth="far"
          className="absolute top-6 -right-10 size-32 rounded-full bg-rainbow-yellow opacity-30"
          {...drift(DRIFT.far)}
        />
        <motion.span
          data-depth="near"
          className="absolute -bottom-8 -left-6 size-24 rounded-full bg-rainbow-blue opacity-30"
          {...drift(DRIFT.near)}
        />
        <span className="absolute top-2 left-4 inline-block">
          <LottieAnimation animationKey="clouds" size={140} previewLevel={previewLevel} />
        </span>
      </div>
      <div className="relative z-10 p-4">
        {panel ? <div className="rounded-card bg-surface p-4 text-fg">{children}</div> : children}
      </div>
    </div>
  );
}
