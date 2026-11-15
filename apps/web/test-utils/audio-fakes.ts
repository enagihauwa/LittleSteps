import type { ClipPlayer, StorageLike, UtteranceLike } from "@/lib/audio/audio-service";

/** Test doubles for the browser audio APIs (no real sound is made in tests). */
export class FakeClip implements ClipPlayer {
  currentTime = 5;
  paused = false;
  private listeners = new Map<string, Set<() => void>>();
  /** What play() does: resolve (default), or reject to mimic an autoplay refusal. */
  playImpl: () => Promise<void> | void = () => Promise.resolve();
  constructor(readonly src: string) {}
  play() {
    return this.playImpl();
  }
  pause() {
    this.paused = true;
  }
  addEventListener(type: "ended" | "error", listener: () => void) {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set());
    this.listeners.get(type)?.add(listener);
  }
  removeEventListener(type: "ended" | "error", listener: () => void) {
    this.listeners.get(type)?.delete(listener);
  }
  fire(type: "ended" | "error") {
    for (const l of [...(this.listeners.get(type) ?? [])]) l();
  }
}

export class FakeUtterance implements UtteranceLike {
  lang = "";
  rate = 1;
  pitch = 1;
  onend: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(readonly text: string) {}
}

export class FakeSpeech {
  spoken: FakeUtterance[] = [];
  cancels = 0;
  speakImpl: (u: FakeUtterance) => void = () => undefined;
  speak(u: FakeUtterance) {
    this.spoken.push(u);
    this.speakImpl(u);
  }
  cancel() {
    this.cancels += 1;
  }
}

export class MemoryStorage implements StorageLike {
  data = new Map<string, string>();
  getItem(k: string) {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.data.set(k, v);
  }
}
