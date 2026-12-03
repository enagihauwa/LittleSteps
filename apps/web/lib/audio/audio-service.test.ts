import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { FakeClip, FakeSpeech, FakeUtterance, MemoryStorage } from "@/test-utils/audio-fakes";

import {
  AudioService,
  type AudioServiceOptions,
  MUTED_KEY,
  SPEECH_PITCH,
  SPEECH_RATE,
  type StorageLike,
} from "./audio-service";

const MANIFEST = { chime: { src: "/audio/chime.wav" }, pop: { src: "/audio/pop.wav" } };

function setup(overrides: Partial<AudioServiceOptions> = {}) {
  const clips: FakeClip[] = [];
  const speech = new FakeSpeech();
  const storage = new MemoryStorage();
  const createClip = vi.fn((src: string) => {
    const clip = new FakeClip(src);
    clips.push(clip);
    return clip;
  });
  const createUtterance = vi.fn((text: string) => new FakeUtterance(text));
  const service = new AudioService({
    manifest: MANIFEST,
    createClip,
    speech: speech as never,
    createUtterance,
    storage,
    ...overrides,
  });
  return { service, clips, speech, storage, createClip, createUtterance };
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("AudioService: no autoplay", () => {
  it("creates no audio and speaks nothing until play() is called", () => {
    const { createClip, createUtterance, speech } = setup();
    expect(createClip).not.toHaveBeenCalled();
    expect(createUtterance).not.toHaveBeenCalled();
    expect(speech.spoken).toHaveLength(0);
  });

  it("starts the browser call synchronously inside play(), before any await (user gesture)", () => {
    const { service, clips } = setup();
    void service.play({ audioKey: "chime" });
    expect(clips).toHaveLength(1); // created and started before play() returned its promise
  });

  it("speaks synchronously inside play() too", () => {
    const { service, speech } = setup();
    void service.play({ text: "Apple" });
    expect(speech.spoken).toHaveLength(1);
  });
});

describe("AudioService: clips", () => {
  it("plays the clip for a known key and reports 'clip'", async () => {
    const { service, clips } = setup();
    const outcome = await service.play({ audioKey: "chime", text: "ignored" });
    expect(outcome.kind).toBe("clip");
    expect(clips[0]?.src).toBe("/audio/chime.wav");
    expect(service.getSnapshot().playing).toBe(true);
  });

  it("is no longer playing, and 'ended' resolves, when the clip ends", async () => {
    const { service, clips } = setup();
    const outcome = await service.play({ audioKey: "chime" });
    let ended = false;
    void outcome.ended.then(() => {
      ended = true;
    });
    clips[0]?.fire("ended");
    await outcome.ended;
    expect(ended).toBe(true);
    expect(service.getSnapshot().playing).toBe(false);
  });

  it("treats a clip error event as the end of the sound", async () => {
    const { service, clips } = setup();
    const outcome = await service.play({ audioKey: "chime" });
    clips[0]?.fire("error");
    await outcome.ended;
    expect(service.getSnapshot().playing).toBe(false);
  });

  it("falls back to speech when the clip cannot play (autoplay refused or bad file)", async () => {
    const { clips, speech } = setup();
    // The clip refuses to play.
    const createClip = vi.fn((src: string) => {
      const clip = new FakeClip(src);
      clip.playImpl = () => Promise.reject(new Error("NotAllowedError"));
      clips.push(clip);
      return clip;
    });
    const s = new AudioService({
      manifest: MANIFEST,
      createClip,
      speech: speech as never,
      createUtterance: (t) => new FakeUtterance(t),
      storage: new MemoryStorage(),
    });
    const outcome = await s.play({ audioKey: "chime", text: "Chime" });
    expect(outcome.kind).toBe("speech");
    expect(speech.spoken.map((u) => u.text)).toEqual(["Chime"]);
  });

  it("reports 'unavailable' (and does not throw) when the clip fails and there is no text", async () => {
    const { speech } = setup();
    const s = new AudioService({
      manifest: MANIFEST,
      createClip: (src) => {
        const clip = new FakeClip(src);
        clip.playImpl = () => Promise.reject(new Error("NotSupportedError"));
        return clip;
      },
      speech: speech as never,
      createUtterance: (t) => new FakeUtterance(t),
      storage: new MemoryStorage(),
    });
    const outcome = await s.play({ audioKey: "chime" });
    expect(outcome.kind).toBe("unavailable");
    expect(s.getSnapshot().playing).toBe(false);
  });

  it("survives play() throwing synchronously", async () => {
    const { speech } = setup();
    const s = new AudioService({
      manifest: MANIFEST,
      createClip: (src) => {
        const clip = new FakeClip(src);
        clip.playImpl = () => {
          throw new Error("boom");
        };
        return clip;
      },
      speech: speech as never,
      createUtterance: (t) => new FakeUtterance(t),
      storage: new MemoryStorage(),
    });
    const outcome = await s.play({ audioKey: "chime", text: "Chime" });
    expect(outcome.kind).toBe("speech");
  });

  it("uses speech for a key that is not in the manifest", async () => {
    const { service, createClip, speech } = setup();
    const outcome = await service.play({ audioKey: "no-such-clip", text: "Zebra" });
    expect(createClip).not.toHaveBeenCalled();
    expect(outcome.kind).toBe("speech");
    expect(speech.spoken[0]?.text).toBe("Zebra");
  });

  it("reports 'unavailable' when audio is not supported at all", async () => {
    const s = new AudioService({
      manifest: MANIFEST,
      createClip: () => null,
      speech: null,
      createUtterance: () => null,
      storage: null,
    });
    expect((await s.play({ audioKey: "chime", text: "x" })).kind).toBe("unavailable");
  });
});

describe("AudioService: speech", () => {
  it("speaks the text slowly with a slightly higher pitch", async () => {
    const { service, speech } = setup();
    const outcome = await service.play({ text: "  Apple  " });
    expect(outcome.kind).toBe("speech");
    const u = speech.spoken[0];
    expect(u?.text).toBe("Apple");
    expect(u?.rate).toBe(SPEECH_RATE);
    expect(u?.pitch).toBe(SPEECH_PITCH);
    expect(u?.lang).toBe("en");
  });

  it("speaks with the chosen voice and that voice's language", async () => {
    const voice = { lang: "en-GB" };
    const { service, speech } = setup({ chooseVoice: () => voice });
    await service.play({ text: "Apple" });
    expect((speech.spoken[0] as { voice?: unknown } | undefined)?.voice).toBe(voice);
    expect(speech.spoken[0]?.lang).toBe("en-GB");
  });

  it("keeps the browser default voice when none is chosen", async () => {
    const { service, speech } = setup({ chooseVoice: () => null });
    await service.play({ text: "Apple" });
    expect((speech.spoken[0] as { voice?: unknown } | undefined)?.voice).toBeUndefined();
    expect(speech.spoken[0]?.lang).toBe("en");
  });

  it("does not speak blank text", async () => {
    const { service, speech } = setup();
    const outcome = await service.play({ text: "   " });
    expect(outcome.kind).toBe("unavailable");
    expect(speech.spoken).toHaveLength(0);
  });

  it("ends when the utterance ends", async () => {
    const { service, speech } = setup();
    const outcome = await service.play({ text: "Apple" });
    expect(service.getSnapshot().playing).toBe(true);
    speech.spoken[0]?.onend?.();
    await outcome.ended;
    expect(service.getSnapshot().playing).toBe(false);
  });

  it("ends by itself after a timeout if the browser never reports the end", async () => {
    const { service } = setup({ speechTimeoutMs: () => 3000 });
    const outcome = await service.play({ text: "Apple" });
    expect(service.getSnapshot().playing).toBe(true);
    await vi.advanceTimersByTimeAsync(3000);
    await outcome.ended;
    expect(service.getSnapshot().playing).toBe(false);
  });

  it("reports 'unavailable' when speaking throws", async () => {
    const { service, speech } = setup();
    speech.speakImpl = () => {
      throw new Error("synthesis-failed");
    };
    const outcome = await service.play({ text: "Apple" });
    expect(outcome.kind).toBe("unavailable");
    expect(service.getSnapshot().playing).toBe(false);
  });
});

describe("AudioService: one sound at a time", () => {
  it("starting a second clip stops the first", async () => {
    const { service, clips } = setup();
    const first = await service.play({ audioKey: "chime" });
    await service.play({ audioKey: "pop" });
    expect(clips[0]?.paused).toBe(true);
    expect(clips[0]?.currentTime).toBe(0);
    await first.ended; // resolves because it was replaced
    expect(clips[1]?.paused).toBe(false);
  });

  it("speech replaces a clip and a clip replaces speech", async () => {
    const { service, clips, speech } = setup();
    await service.play({ audioKey: "chime" });
    await service.play({ text: "Apple" });
    expect(clips[0]?.paused).toBe(true);
    const cancelsBefore = speech.cancels;
    await service.play({ audioKey: "pop" });
    expect(speech.cancels).toBeGreaterThan(cancelsBefore);
  });

  it("a stale clip whose play() rejects because it was replaced does not start speech", async () => {
    const { speech } = setup();
    let rejectFirst: (e: Error) => void = () => undefined;
    const clips: FakeClip[] = [];
    const s = new AudioService({
      manifest: MANIFEST,
      createClip: (src) => {
        const clip = new FakeClip(src);
        if (clips.length === 0) {
          clip.playImpl = () => new Promise<void>((_, reject) => (rejectFirst = reject));
        }
        clips.push(clip);
        return clip;
      },
      speech: speech as never,
      createUtterance: (t) => new FakeUtterance(t),
      storage: new MemoryStorage(),
    });
    const firstPromise = s.play({ audioKey: "chime", text: "STALE" });
    const second = await s.play({ audioKey: "pop" }); // pauses the first
    rejectFirst(new Error("AbortError")); // the browser rejects a paused play()
    const first = await firstPromise;
    expect(first.kind).toBe("unavailable");
    expect(speech.spoken.map((u) => u.text)).not.toContain("STALE");
    expect(second.kind).toBe("clip");
  });

  it("stop() silences everything and is safe when nothing plays", async () => {
    const { service, clips, speech } = setup();
    expect(() => service.stop()).not.toThrow();
    await service.play({ audioKey: "chime" });
    service.stop();
    expect(clips[0]?.paused).toBe(true);
    expect(service.getSnapshot().playing).toBe(false);
    await service.play({ text: "Apple" });
    const before = speech.cancels;
    service.stop();
    expect(speech.cancels).toBeGreaterThan(before);
    expect(service.getSnapshot().playing).toBe(false);
  });
});

describe("AudioService: mute", () => {
  it("plays nothing while muted and reports 'muted' without error", async () => {
    const { service, createClip, speech } = setup();
    service.setMuted(true);
    const outcome = await service.play({ audioKey: "chime", text: "Chime" });
    expect(outcome.kind).toBe("muted");
    await outcome.ended;
    expect(createClip).not.toHaveBeenCalled();
    expect(speech.spoken).toHaveLength(0);
  });

  it("muting stops what is playing", async () => {
    const { service, clips } = setup();
    await service.play({ audioKey: "chime" });
    service.setMuted(true);
    expect(clips[0]?.paused).toBe(true);
    expect(service.getSnapshot()).toEqual({ muted: true, playing: false });
  });

  it("persists the choice and a new service reads it", () => {
    const { service, storage } = setup();
    service.setMuted(true);
    expect(storage.getItem(MUTED_KEY)).toBe("true");
    const reborn = new AudioService({ manifest: MANIFEST, storage });
    expect(reborn.getSnapshot().muted).toBe(true);
    reborn.setMuted(false);
    expect(new AudioService({ manifest: MANIFEST, storage }).getSnapshot().muted).toBe(false);
  });

  it("still works when storage throws (private mode)", () => {
    const broken: StorageLike = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    const service = new AudioService({ manifest: MANIFEST, storage: broken });
    expect(service.getSnapshot().muted).toBe(false);
    expect(() => service.setMuted(true)).not.toThrow();
    expect(service.getSnapshot().muted).toBe(true);
  });

  it("unmuting allows sound again", async () => {
    const { service } = setup();
    service.setMuted(true);
    service.setMuted(false);
    expect((await service.play({ text: "Apple" })).kind).toBe("speech");
  });
});

describe("AudioService: subscriptions", () => {
  it("notifies subscribers only when the snapshot really changes, and can unsubscribe", async () => {
    const { service } = setup();
    const listener = vi.fn();
    const unsubscribe = service.subscribe(listener);
    service.setMuted(false); // no change
    expect(listener).not.toHaveBeenCalled();
    service.setMuted(true);
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
    service.setMuted(false);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("returns the same snapshot object while nothing changes (required by React)", () => {
    const { service } = setup();
    expect(service.getSnapshot()).toBe(service.getSnapshot());
  });
});

describe("AudioService: sequences", () => {
  it("plays sounds one after another", async () => {
    const { service, clips, speech } = setup();
    const done = service.playSequence([{ audioKey: "chime" }, { text: "Well done" }]);
    await vi.advanceTimersByTimeAsync(0);
    expect(clips).toHaveLength(1);
    expect(speech.spoken).toHaveLength(0); // second one waits for the first
    clips[0]?.fire("ended");
    await vi.advanceTimersByTimeAsync(0);
    expect(speech.spoken.map((u) => u.text)).toEqual(["Well done"]);
    speech.spoken[0]?.onend?.();
    await done;
  });

  it("is cancelled when something else plays", async () => {
    const { service, clips, speech } = setup();
    const done = service.playSequence([{ audioKey: "chime" }, { text: "Second" }]);
    await vi.advanceTimersByTimeAsync(0);
    await service.play({ audioKey: "pop" }); // replaces the first and cancels the sequence
    await done;
    expect(speech.spoken).toHaveLength(0);
    expect(clips.map((c) => c.src)).toEqual(["/audio/chime.wav", "/audio/pop.wav"]);
  });

  it("stops quietly when muted", async () => {
    const { service, createClip } = setup();
    service.setMuted(true);
    await service.playSequence([{ audioKey: "chime" }, { text: "x" }]);
    expect(createClip).not.toHaveBeenCalled();
  });
});
