"use client";

import { useCallback, useSyncExternalStore } from "react";

import { type MotionLevel, motionLevel } from "@/lib/motion-level";
import {
  getCalmMode,
  getSystemReducedMotion,
  setCalmMode as storeCalmMode,
  subscribeCalmMode,
  subscribeSystemReducedMotion,
} from "@/lib/motion-preference";

export interface MotionPreference {
  /** True when motion should be reduced for ANY reason. Use this to pick animations. */
  reduced: boolean;
  /** The device/browser "reduce motion" setting. */
  systemReduced: boolean;
  /** full, calm or off: how much movement to play (lib/motion-level.ts). */
  level: MotionLevel;
  /** The in-app calm mode a parent can switch on. */
  calmMode: boolean;
  setCalmMode: (value: boolean) => void;
}

/**
 * Current motion preference, shared by every component and kept in sync across tabs.
 * Server render assumes full motion; the client corrects it right after hydration.
 */
export function useMotionPreference(): MotionPreference {
  const systemReduced = useSyncExternalStore(
    subscribeSystemReducedMotion,
    getSystemReducedMotion,
    () => false,
  );
  const calmMode = useSyncExternalStore(subscribeCalmMode, getCalmMode, () => false);
  const setCalmMode = useCallback((value: boolean) => storeCalmMode(value), []);

  return {
    reduced: systemReduced || calmMode,
    level: motionLevel({ systemReduced, calmMode }),
    systemReduced,
    calmMode,
    setCalmMode,
  };
}
