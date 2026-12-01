"use client";

import { useEffect, useRef, useState } from "react";

import { BigButton, type BigButtonSize, type BigButtonVariant } from "@/components/ui-child";
import { useAudio } from "@/hooks/useAudio";
import { useHydrated } from "@/hooks/useHydrated";

import { SpeakerIcon, SpeakerOffIcon, SpeakerWavesIcon } from "./audio-icons";

/**
 * A button that plays a sound, always with a visible caption so the content never depends on
 * hearing it (PRD FR-L4). Tapping plays the clip for `audioKey`, or speaks `text` (default: the
 * caption) when there is no clip or it will not play. When sound is muted or unavailable the
 * button still works as a plain labelled button: nothing breaks and no error is shown; only the
 * icon changes to show the speaker is off.
 *
 * The accessible name is the caption, so what is seen is what is announced.
 */
export function AudioButton({
  caption,
  audioKey,
  text,
  variant = "accent",
  size = "md",
  className,
}: {
  /** Visible words, also the accessible name. */
  caption: string;
  audioKey?: string;
  /** What to speak instead of a clip. Defaults to the caption. */
  text?: string;
  variant?: BigButtonVariant;
  size?: BigButtonSize;
  className?: string;
}) {
  const { play, muted } = useAudio();
  // In the server's HTML a tap would be lost, so the button waits until it can answer.
  const hydrated = useHydrated();
  const [active, setActive] = useState(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  async function onClick() {
    const outcome = await play({ audioKey, text: text ?? caption });
    if (outcome.kind !== "clip" && outcome.kind !== "speech") return;
    if (mounted.current) setActive(true);
    await outcome.ended;
    if (mounted.current) setActive(false);
  }

  const icon = muted ? <SpeakerOffIcon /> : active ? <SpeakerWavesIcon /> : <SpeakerIcon />;

  return (
    <BigButton
      variant={variant}
      size={size}
      icon={icon}
      disabled={!hydrated}
      className={className}
      data-state={muted ? "muted" : active ? "playing" : "idle"}
      onClick={() => void onClick()}
    >
      {caption}
    </BigButton>
  );
}
