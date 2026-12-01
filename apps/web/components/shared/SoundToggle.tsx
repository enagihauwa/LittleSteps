"use client";

import { BigButton } from "@/components/ui-child";
import { useAudio } from "@/hooks/useAudio";
import { useHydrated } from "@/hooks/useHydrated";

import { SpeakerIcon, SpeakerOffIcon } from "./audio-icons";

/**
 * Sound on/off switch. The preference is stored on this device and muting stops any sound that
 * is playing. The name stays "Sound" and the state is carried by role="switch" + aria-checked
 * (a name that also changed would be announced twice); "On"/"Off" is shown for sighted users.
 */
export function SoundToggle() {
  const { muted, setMuted } = useAudio();
  // The server does not know this device's choice and could not answer a tap.
  const hydrated = useHydrated();
  return (
    <BigButton
      variant="quiet"
      role="switch"
      disabled={!hydrated}
      aria-checked={!muted}
      icon={muted ? <SpeakerOffIcon /> : <SpeakerIcon />}
      onClick={() => setMuted(!muted)}
    >
      Sound <span aria-hidden="true">{muted ? "off" : "on"}</span>
    </BigButton>
  );
}
