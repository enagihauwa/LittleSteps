import { describe, expect, it } from "vitest";

import { pickFriendlyVoice, type VoiceLike } from "./voices";

const v = (name: string, lang = "en-US", localService = true): VoiceLike => ({
  name,
  lang,
  localService,
});

describe("pickFriendlyVoice", () => {
  it("prefers the friendliest female voice on the device", () => {
    const voices = [v("Microsoft Zira - English (United States)"), v("Samantha"), v("Alex")];
    expect(pickFriendlyVoice(voices)?.name).toBe("Samantha");
  });

  it("never uses an online voice, because the text would leave the device", () => {
    const voices = [
      v("Microsoft Aria Online (Natural) - English (United States)", "en-US", false),
      v("Google UK English Female", "en-GB", false),
    ];
    expect(pickFriendlyVoice(voices)).toBeNull();
  });

  it("never chooses a male voice, even as a fallback", () => {
    expect(
      pickFriendlyVoice([v("Microsoft David - English (United States)"), v("Alex")]),
    ).toBeNull();
  });

  it("ignores voices in other languages", () => {
    expect(pickFriendlyVoice([v("Amelie", "fr-FR"), v("Samantha", "es-ES")])).toBeNull();
  });

  it("falls back to any other English female-sounding voice on the device", () => {
    expect(pickFriendlyVoice([v("Veena", "en-IN"), v("Fred")])?.name).toBe("Veena");
  });

  it("returns null with no voices (the browser default is then used)", () => {
    expect(pickFriendlyVoice([])).toBeNull();
  });
});
