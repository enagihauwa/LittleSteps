"use client";

import { useContext } from "react";

import { type AnnounceFn, AnnouncerContext } from "@/lib/announcer-context";

/**
 * Announces a message to screen-reader users (success, errors, results of an action).
 * Use "polite" (default) for updates and "assertive" only for urgent errors.
 *
 *   const announce = useAnnounce();
 *   announce("Child profile saved");
 */
export function useAnnounce(): AnnounceFn {
  const announce = useContext(AnnouncerContext);
  if (!announce) {
    throw new Error(
      "useAnnounce must be used inside <AnnouncerProvider> (it is in the root layout).",
    );
  }
  return announce;
}
