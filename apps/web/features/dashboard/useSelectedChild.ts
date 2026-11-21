"use client";

import { useCallback, useState } from "react";

const KEY = "littlesteps.dashboard.child";

/** Reads the remembered child, quietly ignoring a browser that blocks or lacks storage. */
function readStored(): string | null {
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

function writeStored(childId: string): void {
  try {
    window.localStorage.setItem(KEY, childId);
  } catch {
    // Remembering the choice is a convenience: the dashboard works without it.
  }
}

/**
 * Which child the dashboard shows. The choice is remembered in this browser only (it is just an
 * id, never sent anywhere); a remembered child that no longer exists is ignored, and the first
 * child is used. Works when storage is unavailable.
 */
export function useSelectedChild(childIds: readonly string[]) {
  const [stored, setStored] = useState<string | null>(() => readStored());
  const selected = stored && childIds.includes(stored) ? stored : (childIds[0] ?? null);
  const select = useCallback((childId: string) => {
    setStored(childId);
    writeStored(childId);
  }, []);
  return { selected, select };
}
