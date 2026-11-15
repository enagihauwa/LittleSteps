"use client";

import { BigButton } from "@/components/ui-child";
import { useAudio } from "@/hooks/useAudio";

import { SpeakerIcon, SpeakerOffIcon } from "./audio-icons";

/**
 * Sound on/off switch. The preference is stored on this device and muting stops any sound that
 * is playing. The name stays "Sound" and the state is carried by role="switch" + aria-checked
 * (a name that also changed would be announced twice); "On"/"Off" is shown for sighted users.
 */
export function SoundToggle() {
  const { muted, setMuted } = useAudio();
  return (
    <BigButton
      variant="quiet"
      role="switch"
      aria-checked={!muted}
      icon={muted ? <SpeakerOffIcon /> : <SpeakerIcon />}
      onClick={() => setMuted(!muted)}
    >
      Sound <span aria-hidden="true">{muted ? "off" : "on"}</span>
    </BigButton>
  );
}
