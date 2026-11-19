"use client";

import { useCallback, useEffect, useState } from "react";

import { preloadAnimations } from "@/lib/animation/preload";
import { type CelebrationLevel, CELEBRATIONS } from "@/lib/delight";

import { useAudio } from "./useAudio";
import { useMotionPreference } from "./useMotionPreference";

/**
 * Starts a celebration from a tap: plays its sound (right now, inside the tap, which browsers
 * require) and says which level to show.
 *
 *   const { celebration, celebrate, clear } = useCelebration();
 *   <button onClick={() => { check(); celebrate(1); }}>
 *   {celebration ? <Celebration key={celebration.id} level={celebration.level} onDone={clear} /> : null}
 *
 * With the sound muted nothing is lost: the visual and its words are shown the same.
 */
export function useCelebration() {
  const { play } = useAudio();
  const { level } = useMotionPreference();
  // Get the burst and sparkle animations ready now, so they are there when the child taps.
  useEffect(() => {
    if (level === "full") preloadAnimations(["star-burst", "sparkles"]);
  }, [level]);
  const [celebration, setCelebration] = useState<{ id: number; level: CelebrationLevel } | null>(
    null,
  );
  const celebrate = useCallback(
    (level: CelebrationLevel) => {
      void play({ audioKey: CELEBRATIONS[level].sound, text: CELEBRATIONS[level].caption });
      setCelebration((current) => ({ id: (current?.id ?? 0) + 1, level }));
    },
    [play],
  );
  const clear = useCallback(() => setCelebration(null), []);
  return { celebration, celebrate, clear };
}
