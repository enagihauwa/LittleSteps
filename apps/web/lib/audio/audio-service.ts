/**
 * AudioService: plays a recorded clip by key, or speaks text with the browser's own speech
 * synthesis. Framework-free; React reaches it through AudioProvider and useAudio.
 *
 * Rules it enforces (docs/DESIGN_SYSTEM.md section 15):
 *  - It never plays anything by itself. Nothing is created or spoken until play() is called, and
 *    play() must be called from a tap or key press (browsers, iOS Safari especially, refuse
 *    audio that does not start from a user gesture). The browser call is made synchronously
 *    inside play(), before any await, so the gesture still counts.
 *  - Only one sound at a time: starting a sound stops the previous one.
 *  - It never throws. A clip that will not load or play falls back to speech when there is text,
 *    and otherwise reports "unavailable"; the caller keeps showing the visible caption.
 *  - A mute preference is stored on this device, and muting also stops whatever is playing.
 *  - No audio data and no text leaves the device (ADR-005): clips are our own files and speech
 *    uses the browser's engine.
 */

import { pickFriendlyVoice } from "./voices";

export type AudioOutcomeKind = "clip" | "speech" | "muted" | "unavailable";

export interface AudioRequest {
  /** Key of a bundled clip (see manifest.ts). Unknown keys are treated as "no clip". */
  audioKey?: string;
  /** Text to speak when there is no clip, or the clip fails. */
  text?: string;
}

export interface AudioOutcome {
  kind: AudioOutcomeKind;
  /** Resolves when this sound has finished, was stopped, or was replaced. Never rejects. */
  ended: Promise<void>;
}

export interface AudioSnapshot {
  muted: boolean;
  playing: boolean;
}

/** The small part of HTMLAudioElement the service uses. */
export interface ClipPlayer {
  currentTime: number;
  play(): Promise<void> | void;
  pause(): void;
  addEventListener(type: "ended" | "error", listener: () => void): void;
  removeEventListener(type: "ended" | "error", listener: () => void): void;
}

/** The small part of SpeechSynthesisUtterance the service uses. */
export interface UtteranceLike {
  lang: string;
  voice?: unknown;
  rate: number;
  pitch: number;
  onend: ((event: never) => void) | null;
  onerror: ((event: never) => void) | null;
}

/** The small part of window.speechSynthesis the service uses. */
export interface SpeechLike {
  speak(utterance: never): void;
  cancel(): void;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface AudioServiceOptions {
  manifest: Readonly<Record<string, { src: string }>>;
  /** Makes a player for a file; returns null when audio playback is not supported. */
  createClip?: (src: string) => ClipPlayer | null;
  speech?: SpeechLike | null;
  createUtterance?: (text: string) => UtteranceLike | null;
  storage?: StorageLike | null;
  /** Chooses the voice for speech (on-device, friendly); null keeps the browser's default. */
  chooseVoice?: () => { lang: string } | null;
  /** Safety net: some browsers never report the end of speech. */
  speechTimeoutMs?: (text: string) => number;
}

export const MUTED_KEY = "ls.soundMuted";

/** Unhurried but lively, and bright and bouncy rather than flat: warm and easy for small children to follow. */
export const SPEECH_RATE = 0.9;
export const SPEECH_PITCH = 1.3;

const defaultSpeechTimeout = (text: string) => Math.max(2000, text.length * 120 + 1500);

interface Current {
  stop(): void;
}

export class AudioService {
  private readonly options: AudioServiceOptions;
  private readonly listeners = new Set<() => void>();
  private snapshot: AudioSnapshot;
  private current: Current | null = null;
  /** Bumped by every play() and stop() so a running playSequence() knows it was replaced. */
  private generation = 0;

  constructor(options: AudioServiceOptions) {
    this.options = options;
    this.snapshot = { muted: this.readMuted(), playing: false };
  }

  // ---- state for UI (useSyncExternalStore) ------------------------------------------------

  getSnapshot = (): AudioSnapshot => this.snapshot;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private update(patch: Partial<AudioSnapshot>): void {
    const next = { ...this.snapshot, ...patch };
    if (next.muted === this.snapshot.muted && next.playing === this.snapshot.playing) return;
    this.snapshot = next;
    for (const listener of [...this.listeners]) listener();
  }

  // ---- mute --------------------------------------------------------------------------------

  private readMuted(): boolean {
    try {
      return this.options.storage?.getItem(MUTED_KEY) === "true";
    } catch {
      return false; // blocked storage: start with sound on
    }
  }

  setMuted(muted: boolean): void {
    try {
      this.options.storage?.setItem(MUTED_KEY, String(muted));
    } catch {
      // The choice still applies until the page closes; it just will not persist.
    }
    if (muted) this.stop();
    this.update({ muted });
  }

  // ---- playing -----------------------------------------------------------------------------

  /** Stops whatever is playing. Safe to call at any time. */
  stop(): void {
    this.generation += 1;
    this.stopCurrent();
  }

  private stopCurrent(): void {
    const current = this.current;
    this.current = null;
    current?.stop();
    this.update({ playing: false });
  }

  /**
   * Plays one sound. Call it directly from a tap or key handler. Resolves as soon as the sound
   * has started (or it is known that it cannot), never throws.
   */
  async play(request: AudioRequest): Promise<AudioOutcome> {
    this.generation += 1;
    return this.start(request);
  }

  /** Plays sounds one after another. Stops early if anything else plays or stop() is called. */
  async playSequence(requests: readonly AudioRequest[]): Promise<void> {
    this.generation += 1;
    const mine = this.generation;
    for (const request of requests) {
      if (this.generation !== mine) return;
      const outcome = await this.start(request);
      if (outcome.kind === "muted") return;
      await outcome.ended;
    }
  }

  private async start(request: AudioRequest): Promise<AudioOutcome> {
    if (this.snapshot.muted) {
      this.stopCurrent();
      return { kind: "muted", ended: Promise.resolve() };
    }
    this.stopCurrent();
    const generation = this.generation;

    const text = request.text?.trim();
    const entry = request.audioKey ? this.options.manifest[request.audioKey] : undefined;

    if (entry) {
      const played = await this.startClip(entry.src);
      if (played) return played;
      // Pausing a clip rejects its pending play(); if something newer started meanwhile, this
      // request is stale and must not fall back to speech.
      if (this.generation !== generation) return { kind: "unavailable", ended: Promise.resolve() };
      // Otherwise the clip would not play; fall through to speech when there is text.
    }
    if (text) {
      const spoken = this.startSpeech(text);
      if (spoken) return spoken;
    }
    return { kind: "unavailable", ended: Promise.resolve() };
  }

  /** Returns null when the clip could not be started. The browser call happens before any await. */
  private async startClip(src: string): Promise<AudioOutcome | null> {
    let clip: ClipPlayer | null;
    let started: Promise<void> | void;
    try {
      clip = this.options.createClip?.(src) ?? null;
      if (!clip) return null;
      started = clip.play();
    } catch {
      return null;
    }

    let finish: () => void = () => undefined;
    const ended = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const player = clip;
    const onDone = () => this.finishCurrent(handle);
    const handle: Current = {
      stop: () => {
        player.removeEventListener("ended", onDone);
        player.removeEventListener("error", onDone);
        try {
          player.pause();
          player.currentTime = 0;
        } catch {
          // ignore: the sound is being dropped anyway
        }
        finish();
      },
    };
    player.addEventListener("ended", onDone);
    player.addEventListener("error", onDone);
    this.current = handle;

    try {
      await started;
    } catch {
      // Autoplay refusal, missing or undecodable file.
      if (this.current === handle) this.stopCurrent();
      else handle.stop();
      return null;
    }
    if (this.current !== handle) return { kind: "clip", ended }; // replaced while starting
    this.update({ playing: true });
    return { kind: "clip", ended };
  }

  private startSpeech(text: string): AudioOutcome | null {
    const { speech, createUtterance } = this.options;
    if (!speech || !createUtterance) return null;

    let utterance: UtteranceLike | null;
    try {
      utterance = createUtterance(text);
      if (!utterance) return null;
      utterance.lang = "en";
      const voice = this.options.chooseVoice?.() ?? null;
      if (voice) {
        utterance.voice = voice;
        utterance.lang = voice.lang;
      }
      utterance.rate = SPEECH_RATE;
      utterance.pitch = SPEECH_PITCH;
    } catch {
      return null;
    }

    let finish: () => void = () => undefined;
    const ended = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const onDone = () => this.finishCurrent(handle);
    const timeout = (this.options.speechTimeoutMs ?? defaultSpeechTimeout)(text);
    const timer = setTimeout(onDone, timeout);
    const handle: Current = {
      stop: () => {
        clearTimeout(timer);
        utterance.onend = null;
        utterance.onerror = null;
        try {
          speech.cancel();
        } catch {
          // ignore
        }
        finish();
      },
    };
    utterance.onend = onDone;
    utterance.onerror = onDone;

    this.current = handle;
    try {
      speech.cancel(); // clears a stuck queue, which some browsers need
      speech.speak(utterance as never);
    } catch {
      this.stopCurrent();
      return null;
    }
    this.update({ playing: true });
    return { kind: "speech", ended };
  }

  /** A sound ended by itself. Ignored if it was already replaced. */
  private finishCurrent(handle: Current): void {
    if (this.current !== handle) return;
    this.stopCurrent();
  }
}

/** Builds the service for the real browser. Touches no browser API until play() is called. */
export function createBrowserAudioService(manifest: AudioServiceOptions["manifest"]): AudioService {
  const inBrowser = typeof window !== "undefined";
  let storage: StorageLike | null = null;
  if (inBrowser) {
    try {
      storage = window.localStorage;
    } catch {
      storage = null; // blocked
    }
  }
  return new AudioService({
    manifest,
    storage,
    createClip: (src) => (inBrowser && typeof Audio === "function" ? new Audio(src) : null),
    speech: inBrowser && "speechSynthesis" in window ? window.speechSynthesis : null,
    chooseVoice: () => {
      try {
        return inBrowser && "speechSynthesis" in window
          ? pickFriendlyVoice(window.speechSynthesis.getVoices())
          : null;
      } catch {
        return null;
      }
    },
    createUtterance: (text) =>
      inBrowser && typeof SpeechSynthesisUtterance === "function"
        ? new SpeechSynthesisUtterance(text)
        : null,
  });
}
