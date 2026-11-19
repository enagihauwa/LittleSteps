"use client";

import { motion } from "framer-motion";
import { useEffect, useRef } from "react";

import { LottieAnimation } from "@/components/shared/LottieAnimation";
import { useMotionPreference } from "@/hooks/useMotionPreference";
import { type CelebrationLevel, CELEBRATIONS, particlesFor } from "@/lib/delight";
import type { MotionLevel } from "@/lib/motion-level";

interface Props {
  level: CelebrationLevel;
  /** Replaces the default words. The words are always shown. */
  caption?: string;
  /** Called when the celebration is over, after 0.6 s, 1.2 s or 1.8 s by level. */
  onDone?: () => void;
  /** Width and height of the area the pieces fly out from, in pixels. Pieces may go beyond it. */
  size?: number;
  /** Shows it at a chosen motion level instead of the person's setting. Gallery and tests only. */
  previewLevel?: MotionLevel;
}

/**
 * A short celebration: 1 a small sparkle (a correct answer), 2 a burst (an activity finished),
 * 3 a full celebration (a badge). At the full motion level pieces fly out and Lottie joins in;
 * calm shows a star that fades in and out; off shows the star still. The words are always shown
 * and read out politely, nothing flashes more than 3 times a second, and it never captures a tap
 * (the overlay ignores the pointer). Start the sound with `useCelebration`, from the tap.
 */
export function Celebration({ level, caption, onDone, size = 200, previewLevel }: Props) {
  const { level: preferred } = useMotionPreference();
  const motionLevel = previewLevel ?? preferred;
  const spec = CELEBRATIONS[level];

  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    const timer = setTimeout(() => done.current?.(), spec.ms);
    return () => clearTimeout(timer);
  }, [spec.ms, level]);

  const seconds = spec.ms / 1000;
  const star =
    motionLevel === "full"
      ? { animate: { scale: [0, 1.25, 1], rotate: [-20, 0, 0] }, transition: { duration: 0.5 } }
      : motionLevel === "calm"
        ? { animate: { opacity: [0, 1, 1] }, transition: { duration: Math.min(seconds, 0.6) } }
        : { animate: {}, transition: {} };

  return (
    <div
      role="status"
      data-level={level}
      data-motion={motionLevel}
      className="pointer-events-none relative inline-flex flex-col items-center gap-2"
      style={{ width: size }}
    >
      <div aria-hidden="true" className="relative" style={{ width: size, height: size }}>
        {motionLevel === "full" ? (
          <>
            {spec.lottie.map((key) => (
              <span key={key} className="absolute inset-0 flex items-center justify-center">
                <LottieAnimation animationKey={key} size={size} loopSeconds={seconds} />
              </span>
            ))}
            {particlesFor(level).map((p) => (
              <motion.span
                key={p.id}
                data-particle=""
                className={`absolute top-1/2 left-1/2 -mt-2 -ml-2 size-4 rounded-full ${p.colour}`}
                initial={{ x: 0, y: 0, opacity: 1, scale: 0.4 }}
                animate={{ x: p.x, y: p.y, opacity: [1, 1, 0], scale: [0.4, 1, 0.8] }}
                transition={{ duration: p.duration, delay: p.delay, ease: "easeOut" }}
              />
            ))}
          </>
        ) : null}
        <motion.span
          data-star=""
          className="absolute inset-0 flex items-center justify-center"
          style={{ fontSize: size * 0.4 }}
          initial={motionLevel === "full" ? { scale: 0 } : false}
          {...star}
        >
          ⭐
        </motion.span>
      </div>
      <p className="text-center font-heading text-kid-title font-bold text-fg">
        {caption ?? spec.caption}
      </p>
    </div>
  );
}
