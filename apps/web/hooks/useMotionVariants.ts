"use client";

import type { Variants } from "framer-motion";

import { type MotionName, motionVariants } from "@/lib/motion-variants";

import { useMotionPreference } from "./useMotionPreference";

/**
 * The variants for a named animation, already switched to the calm form when motion is reduced.
 *
 *   const variants = useMotionVariants("bounce");
 *   <motion.div variants={variants} initial="rest" animate={correct ? "play" : "rest"} />
 */
export function useMotionVariants(name: MotionName): Variants {
  const { reduced } = useMotionPreference();
  return motionVariants(name, reduced);
}
