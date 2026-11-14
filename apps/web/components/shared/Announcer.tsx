"use client";

import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";

import { type AnnounceFn, AnnouncerContext, type Politeness } from "@/lib/announcer-context";

/** Pause between clearing and setting a message, so an identical repeat is announced again. */
const REANNOUNCE_DELAY_MS = 50;
/** Messages are removed from the page after a while so they cannot be read out of context. */
const CLEAR_AFTER_MS = 6000;

/**
 * Provides `useAnnounce()` and renders the two live regions screen readers listen to.
 * The regions are visually hidden (sr-only) but never `display: none`, which would silence them.
 */
export function AnnouncerProvider({ children }: { children: ReactNode }) {
  const [polite, setPolite] = useState("");
  const [assertive, setAssertive] = useState("");
  const timers = useRef<Record<Politeness, ReturnType<typeof setTimeout>[]>>({
    polite: [],
    assertive: [],
  });

  const announce = useCallback<AnnounceFn>((message, politeness = "polite") => {
    const setMessage = politeness === "assertive" ? setAssertive : setPolite;
    for (const timer of timers.current[politeness]) clearTimeout(timer);

    setMessage("");
    timers.current[politeness] = [
      setTimeout(() => setMessage(message), REANNOUNCE_DELAY_MS),
      setTimeout(() => setMessage(""), CLEAR_AFTER_MS),
    ];
  }, []);

  useEffect(() => {
    const pending = timers.current;
    return () => {
      for (const timer of [...pending.polite, ...pending.assertive]) clearTimeout(timer);
    };
  }, []);

  const value = useMemo(() => announce, [announce]);

  return (
    <AnnouncerContext.Provider value={value}>
      {children}
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {polite}
      </div>
      <div role="alert" aria-live="assertive" aria-atomic="true" className="sr-only">
        {assertive}
      </div>
    </AnnouncerContext.Provider>
  );
}
