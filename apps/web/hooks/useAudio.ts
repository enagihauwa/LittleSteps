"use client";

import { useContext, useSyncExternalStore } from "react";

import { AudioContext } from "@/lib/audio/audio-context";
import type { AudioRequest, AudioService, AudioSnapshot } from "@/lib/audio/audio-service";

const SERVER_SNAPSHOT: AudioSnapshot = { muted: false, playing: false };

export interface UseAudio extends AudioSnapshot {
  /** Call from a tap or key handler only. Never throws; resolves when the sound has started. */
  play: AudioService["play"];
  playSequence: AudioService["playSequence"];
  stop: () => void;
  setMuted: (muted: boolean) => void;
}

/**
 * Audio for components:
 *
 *   const { play, muted } = useAudio();
 *   <button onClick={() => void play({ audioKey: "chime", text: "Well done" })}>
 *
 * Always show a visible caption as well; audio is never the only channel.
 */
export function useAudio(): UseAudio {
  const service = useContext(AudioContext);
  if (!service) {
    throw new Error("useAudio must be used inside <AudioProvider> (it is in the root layout).");
  }
  const snapshot = useSyncExternalStore(
    service.subscribe,
    service.getSnapshot,
    () => SERVER_SNAPSHOT,
  );
  return {
    ...snapshot,
    play: (request: AudioRequest) => service.play(request),
    playSequence: (requests) => service.playSequence(requests),
    stop: () => service.stop(),
    setMuted: (muted) => service.setMuted(muted),
  };
}
