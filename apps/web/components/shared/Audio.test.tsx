import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { useAudio } from "@/hooks/useAudio";
import { AudioService, MUTED_KEY } from "@/lib/audio/audio-service";
import { FakeClip, FakeSpeech, FakeUtterance, MemoryStorage } from "@/test-utils/audio-fakes";

import { AudioButton } from "./AudioButton";
import { AudioProvider } from "./AudioProvider";
import { SoundToggle } from "./SoundToggle";

const MANIFEST = { chime: { src: "/audio/chime.wav" }, pop: { src: "/audio/pop.wav" } };

function makeService(options: { supported?: boolean; clipRejects?: boolean } = {}) {
  const { supported = true, clipRejects = false } = options;
  const clips: FakeClip[] = [];
  const speech = new FakeSpeech();
  const storage = new MemoryStorage();
  const service = new AudioService({
    manifest: MANIFEST,
    storage,
    createClip: supported
      ? (src) => {
          const clip = new FakeClip(src);
          if (clipRejects) clip.playImpl = () => Promise.reject(new Error("NotAllowedError"));
          clips.push(clip);
          return clip;
        }
      : () => null,
    speech: supported ? (speech as never) : null,
    createUtterance: supported ? (text) => new FakeUtterance(text) : () => null,
  });
  return { service, clips, speech, storage };
}

function renderWith(service: AudioService, ui: React.ReactElement) {
  return render(<AudioProvider service={service}>{ui}</AudioProvider>);
}

describe("AudioButton", () => {
  it("is named by its visible caption and the speaker icon is decorative", () => {
    const { service } = makeService();
    renderWith(service, <AudioButton caption="Apple" />);
    const button = screen.getByRole("button", { name: "Apple" });
    expect(button).toHaveTextContent("Apple");
    expect(button.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(button).toHaveAttribute("type", "button");
  });

  it("plays the clip for its audioKey when tapped, and shows it is playing until it ends", async () => {
    const user = userEvent.setup();
    const { service, clips } = makeService();
    renderWith(service, <AudioButton caption="Well done" audioKey="chime" />);
    const button = screen.getByRole("button", { name: "Well done" });
    expect(button).toHaveAttribute("data-state", "idle");

    await user.click(button);
    expect(clips.map((c) => c.src)).toEqual(["/audio/chime.wav"]);
    expect(button).toHaveAttribute("data-state", "playing");

    await act(async () => {
      clips[0]?.fire("ended");
    });
    expect(button).toHaveAttribute("data-state", "idle");
  });

  it("speaks its caption when there is no clip", async () => {
    const user = userEvent.setup();
    const { service, speech } = makeService();
    renderWith(service, <AudioButton caption="Apple" />);
    await user.click(screen.getByRole("button", { name: "Apple" }));
    expect(speech.spoken.map((u) => u.text)).toEqual(["Apple"]);
  });

  it("speaks custom text instead of the caption when given", async () => {
    const user = userEvent.setup();
    const { service, speech } = makeService();
    renderWith(service, <AudioButton caption="A" text="A is for apple" />);
    await user.click(screen.getByRole("button", { name: "A" }));
    expect(speech.spoken.map((u) => u.text)).toEqual(["A is for apple"]);
  });

  it("falls back to speaking when the clip is refused", async () => {
    const user = userEvent.setup();
    const { service, speech } = makeService({ clipRejects: true });
    renderWith(service, <AudioButton caption="Pop" audioKey="pop" />);
    await user.click(screen.getByRole("button", { name: "Pop" }));
    expect(speech.spoken.map((u) => u.text)).toEqual(["Pop"]);
  });

  it("when sound is muted: still shows its caption, makes no sound and shows no error", async () => {
    const user = userEvent.setup();
    const { service, clips, speech } = makeService();
    service.setMuted(true);
    renderWith(service, <AudioButton caption="Apple" audioKey="chime" />);
    const button = screen.getByRole("button", { name: "Apple" });
    expect(button).toHaveAttribute("data-state", "muted");
    await user.click(button);
    expect(clips).toHaveLength(0);
    expect(speech.spoken).toHaveLength(0);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(button).toHaveTextContent("Apple");
    expect(button).toHaveAttribute("data-state", "muted");
  });

  it("when audio is not supported at all: stays a quiet, working button with no error", async () => {
    const user = userEvent.setup();
    const { service } = makeService({ supported: false });
    renderWith(service, <AudioButton caption="Apple" audioKey="chime" />);
    const button = screen.getByRole("button", { name: "Apple" });
    await user.click(button);
    expect(button).toHaveAttribute("data-state", "idle");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(button).toBeEnabled();
  });

  it("only one button looks active when a second is tapped (no overlapping playback)", async () => {
    const user = userEvent.setup();
    const { service, clips } = makeService();
    renderWith(
      service,
      <>
        <AudioButton caption="First" audioKey="chime" />
        <AudioButton caption="Second" audioKey="pop" />
      </>,
    );
    const first = screen.getByRole("button", { name: "First" });
    const second = screen.getByRole("button", { name: "Second" });
    await user.click(first);
    await user.click(second);
    expect(clips[0]?.paused).toBe(true);
    expect(first).toHaveAttribute("data-state", "idle");
    expect(second).toHaveAttribute("data-state", "playing");
  });

  it("is a large child button (at least 64 px) with keyboard activation", async () => {
    const user = userEvent.setup();
    const { service, speech } = makeService();
    renderWith(service, <AudioButton caption="Apple" />);
    const button = screen.getByRole("button", { name: "Apple" });
    expect(button.className).toContain("min-h-touch-child");
    button.focus();
    await user.keyboard("{Enter}");
    await user.keyboard(" ");
    expect(speech.spoken.length).toBeGreaterThanOrEqual(2);
  });

  it("does not update state after it was removed while playing", async () => {
    const user = userEvent.setup();
    const { service, clips } = makeService();
    const { unmount } = renderWith(service, <AudioButton caption="Apple" audioKey="chime" />);
    await user.click(screen.getByRole("button", { name: "Apple" }));
    unmount(); // the provider stops the sound on unmount
    expect(clips[0]?.paused).toBe(true);
  });
});

describe("SoundToggle", () => {
  it("is a switch named 'Sound', on by default", () => {
    const { service } = makeService();
    renderWith(service, <SoundToggle />);
    const toggle = screen.getByRole("switch", { name: "Sound" });
    expect(toggle).toHaveAttribute("aria-checked", "true");
    expect(toggle).toHaveTextContent("Sound on");
  });

  it("keeps the same name when switched off and reports the state through aria-checked", async () => {
    const user = userEvent.setup();
    const { service } = makeService();
    renderWith(service, <SoundToggle />);
    await user.click(screen.getByRole("switch", { name: "Sound" }));
    const toggle = screen.getByRole("switch", { name: "Sound" });
    expect(toggle).toHaveAttribute("aria-checked", "false");
    expect(toggle).toHaveTextContent("Sound off");
  });

  it("persists the choice and a later page load starts muted", async () => {
    const user = userEvent.setup();
    const { service, storage } = makeService();
    renderWith(service, <SoundToggle />);
    await user.click(screen.getByRole("switch", { name: "Sound" }));
    expect(storage.getItem(MUTED_KEY)).toBe("true");

    const next = new AudioService({ manifest: MANIFEST, storage });
    renderWith(next, <SoundToggle />);
    expect(screen.getAllByRole("switch", { name: "Sound" })[1]).toHaveAttribute(
      "aria-checked",
      "false",
    );
  });

  it("muting stops a sound that is playing and switches the buttons to the muted look", async () => {
    const user = userEvent.setup();
    const { service, clips } = makeService();
    renderWith(
      service,
      <>
        <AudioButton caption="Apple" audioKey="chime" />
        <SoundToggle />
      </>,
    );
    await user.click(screen.getByRole("button", { name: "Apple" }));
    await user.click(screen.getByRole("switch", { name: "Sound" }));
    expect(clips[0]?.paused).toBe(true);
    expect(screen.getByRole("button", { name: "Apple" })).toHaveAttribute("data-state", "muted");
  });
});

describe("AudioProvider and useAudio", () => {
  function Probe() {
    useAudio();
    return null;
  }

  it("useAudio outside the provider explains what to do", () => {
    const errors = console.error;
    console.error = () => undefined; // React logs the thrown error; keep test output clean
    try {
      expect(() => render(<Probe />)).toThrow(/AudioProvider/);
    } finally {
      console.error = errors;
    }
  });

  it("stops sound when the page is hidden", async () => {
    const user = userEvent.setup();
    const { service, clips } = makeService();
    renderWith(service, <AudioButton caption="Apple" audioKey="chime" />);
    await user.click(screen.getByRole("button", { name: "Apple" }));
    expect(clips[0]?.paused).toBe(false);

    Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(clips[0]?.paused).toBe(true);
    Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
  });

  it("does not play anything just by rendering (no autoplay)", () => {
    const { service, clips, speech } = makeService();
    renderWith(
      service,
      <>
        <AudioButton caption="Apple" audioKey="chime" />
        <SoundToggle />
      </>,
    );
    expect(clips).toHaveLength(0);
    expect(speech.spoken).toHaveLength(0);
  });
});
