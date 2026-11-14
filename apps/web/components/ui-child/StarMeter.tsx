"use client";

import { motion } from "framer-motion";

import { useMotionVariants } from "@/hooks/useMotionVariants";

export const MAX_STARS = 3;

const SIZES = {
  sm: "size-6",
  md: "size-10",
  lg: "size-16",
} as const;

export type StarMeterSize = keyof typeof SIZES;

/** Keeps the value a whole number from 0 to 3, whatever it is given. */
export function clampStars(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(MAX_STARS, Math.max(0, Math.floor(value)));
}

const STAR_PATH = "M12 2.5l2.95 6.2 6.8.9-5 4.7 1.25 6.7L12 17.7l-6 3.3 1.25-6.7-5-4.7 6.8-.9z";

/**
 * Shows earned stars out of three. Earned stars are filled AND outlined darkly; unearned stars
 * are empty outlines, so the difference never depends on colour alone and each shape keeps 3:1
 * contrast against the page. The whole meter is one image with a text alternative.
 * With `animate`, earned stars pop in one after another (calm mode: a soft fade instead).
 */
export function StarMeter({
  value,
  size = "md",
  animate = false,
  className = "",
}: {
  value: number;
  size?: StarMeterSize;
  animate?: boolean;
  className?: string;
}) {
  const earned = clampStars(value);
  const celebrate = useMotionVariants("celebrate");

  return (
    <motion.span
      role="img"
      aria-label={`${earned} of ${MAX_STARS} stars`}
      className={`inline-flex items-center gap-1 ${className}`}
      variants={{ rest: {}, play: { transition: { staggerChildren: 0.18 } } }}
      initial={animate ? "rest" : false}
      animate={animate ? "play" : undefined}
    >
      {Array.from({ length: MAX_STARS }, (_, index) => {
        const filled = index < earned;
        return (
          <motion.svg
            key={index}
            viewBox="0 0 24 24"
            aria-hidden="true"
            data-filled={filled}
            className={`${SIZES[size]} ${filled ? "fill-cat-objects" : "fill-transparent"} stroke-fg stroke-[1.6] [stroke-linejoin:round]`}
            variants={filled && animate ? celebrate : undefined}
          >
            <path d={STAR_PATH} />
          </motion.svg>
        );
      })}
    </motion.span>
  );
}
