"use client";

import { MotionConfig } from "framer-motion";
import { type ReactNode, useEffect } from "react";

import { useMotionPreference } from "@/hooks/useMotionPreference";

/**
 * Applies the motion preference app-wide:
 *  - Framer Motion: honours the system setting ("user"), or always reduces in calm mode;
 *    reduced mode drops transform and layout animation and keeps opacity changes.
 *  - CSS: sets data-motion on <html> so plain CSS transitions follow calm mode too
 *    (the system setting is handled in CSS by a prefers-reduced-motion media query).
 */
export function MotionProvider({ children }: { children: ReactNode }) {
  const { reduced, calmMode } = useMotionPreference();

  useEffect(() => {
    document.documentElement.dataset["motion"] = reduced ? "reduced" : "full";
  }, [reduced]);

  return <MotionConfig reducedMotion={calmMode ? "always" : "user"}>{children}</MotionConfig>;
}
