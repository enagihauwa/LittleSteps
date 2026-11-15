"use client";

import { type ReactNode, useEffect, useState } from "react";

import { AudioContext } from "@/lib/audio/audio-context";
import { AudioService, createBrowserAudioService } from "@/lib/audio/audio-service";
import { AUDIO_MANIFEST } from "@/lib/audio/manifest";

/**
 * Makes one AudioService available to the whole app (it is in the root layout). Sound stops when
 * the page is hidden (tab switch, screen lock) and when the provider unmounts, so audio never
 * carries on in the background. Pass `service` only in tests.
 */
export function AudioProvider({
  children,
  service: injected,
}: {
  children: ReactNode;
  service?: AudioService;
}) {
  const [service] = useState(() => injected ?? createBrowserAudioService(AUDIO_MANIFEST));

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === "hidden") service.stop();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      service.stop();
    };
  }, [service]);

  return <AudioContext.Provider value={service}>{children}</AudioContext.Provider>;
}
