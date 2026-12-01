"use client";

import { motion } from "framer-motion";
import { createContext, type ReactNode, useContext } from "react";

import { useHydrated } from "@/hooks/useHydrated";
import { useMotionPreference } from "@/hooks/useMotionPreference";
import type { MotionLevel } from "@/lib/motion-level";
import { motionVariants } from "@/lib/motion-variants";

const LevelContext = createContext<MotionLevel | null>(null);

function useLevel(previewLevel?: MotionLevel): MotionLevel {
  const inherited = useContext(LevelContext);
  const { level } = useMotionPreference();
  return previewLevel ?? inherited ?? level;
}

/**
 * Wraps a screen so it slides and fades in when `transitionKey` changes (a new page or
 * activity). Calm fades only; off shows it at once. The animation is 0.25 s, the content is
 * in the page from the first moment (it is only drawn fading in), and nothing waits for it.
 */
export function PageTransition({
  children,
  transitionKey,
  previewLevel,
}: {
  children: ReactNode;
  transitionKey: string | number;
  previewLevel?: MotionLevel;
}) {
  const level = useLevel(previewLevel);
  // What arrived with the page shows at once; screens opened later animate in (TKT-102).
  const hydrated = useHydrated();
  if (level === "off") return <div data-motion={level}>{children}</div>;
  return (
    <motion.div
      key={transitionKey}
      data-motion={level}
      variants={motionVariants("enter", level !== "full")}
      initial={hydrated ? "rest" : false}
      animate="play"
    >
      {children}
    </motion.div>
  );
}

/** A group of tiles that appear one after another (a short stagger). Use `RevealItem` inside. */
export function RevealGroup({
  children,
  className = "",
  previewLevel,
}: {
  children: ReactNode;
  className?: string;
  previewLevel?: MotionLevel;
}) {
  const level = useLevel(previewLevel);
  const hydrated = useHydrated();
  return (
    <LevelContext.Provider value={level}>
      {level === "off" ? (
        <div data-motion={level} className={className}>
          {children}
        </div>
      ) : (
        <motion.div
          data-motion={level}
          className={className}
          variants={{ rest: {}, play: { transition: { staggerChildren: 0.06 } } }}
          initial={hydrated ? "rest" : false}
          animate="play"
        >
          {children}
        </motion.div>
      )}
    </LevelContext.Provider>
  );
}

export function RevealItem({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  const level = useLevel();
  if (level === "off") return <div className={className}>{children}</div>;
  return (
    <motion.div className={className} variants={motionVariants("enter", level !== "full")}>
      {children}
    </motion.div>
  );
}
